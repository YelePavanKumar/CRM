// app/api/bbc/payment/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import pool from '../../../lib/db';

export async function POST(req: NextRequest) {
  let client;
  try {
    const cookieStore = await cookies();
    const loggedIn = cookieStore.get('loggedIn')?.value;
    const employeeId = cookieStore.get('employee_id')?.value;

    if (loggedIn !== 'true' || !employeeId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Please log in to continue.' },
        { status: 401 }
      );
    }

    const body = await req.json();
    const { 
      invoice_id, 
      payment_amount, 
      payment_date, 
      payment_method,
      payment_notes,
      transaction_id,
      reference_number,
      cheque_number,
      cheque_date,
      dd_number,
      dd_date,
      bank_name
    } = body;

    if (!invoice_id || !payment_amount) {
      return NextResponse.json(
        { success: false, error: 'Invoice ID and payment amount are required' },
        { status: 400 }
      );
    }

    const paymentAmount = parseFloat(payment_amount);
    if (isNaN(paymentAmount) || paymentAmount <= 0) {
      return NextResponse.json(
        { success: false, error: 'Invalid payment amount' },
        { status: 400 }
      );
    }

    // Get client for transaction
    client = await pool.connect();
    await client.query('BEGIN');

    // Get invoice details
    const invoiceResult = await client.query(
      `SELECT 
        invoice_id,
        invoice_num,
        invoice_grand_total,
        customer_id
       FROM crm_invoice 
       WHERE invoice_id = $1`,
      [invoice_id]
    );

    if (invoiceResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { success: false, error: 'Invoice not found' },
        { status: 404 }
      );
    }

    const invoice = invoiceResult.rows[0];
    const invoiceTotal = parseFloat(invoice.invoice_grand_total);

    // Get total paid amount (sum of all payments for this invoice)
    const paidResult = await client.query(
      `SELECT COALESCE(SUM(bbc_payment_amount), 0) as total_paid
       FROM crm_bbc 
       WHERE invoice_id = $1`,
      [invoice_id]
    );

    const totalPaid = parseFloat(paidResult.rows[0].total_paid);
    // Calculate pending amount: Total Amount - Already Paid Amount
    const remainingAmount = invoiceTotal - totalPaid;

    if (paymentAmount > remainingAmount) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { success: false, error: `Payment amount (${paymentAmount}) exceeds remaining amount (${remainingAmount})` },
        { status: 400 }
      );
    }

    // Insert payment record with invoice amount tracking fields
    const paymentDate = payment_date || new Date().toISOString().split('T')[0];
    const newTotalPaid = totalPaid + paymentAmount;
    const newPendingAmount = invoiceTotal - newTotalPaid;
    
    const insertQuery = `
      INSERT INTO crm_bbc (
        invoice_id,
        customer_id,
        bbc_payment_amount,
        bbc_payment_date,
        bbc_payment_method,
        bbc_payment_notes,
        bbc_transaction_id,
        bbc_reference_number,
        bbc_cheque_number,
        bbc_cheque_date,
        bbc_dd_number,
        bbc_dd_date,
        bbc_bank_name,
        bbc_total_amount,
        bbc_already_paid_amount,
        bbc_pending_amount,
        bbc_payment_created_by,
        bbc_payment_created_on
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, CURRENT_TIMESTAMP)
      RETURNING bbc_payment_id
    `;

    const insertResult = await client.query(insertQuery, [
      invoice_id,
      invoice.customer_id,
      paymentAmount,
      paymentDate,
      payment_method || null,
      payment_notes || null,
      transaction_id || null,
      reference_number || null,
      cheque_number || null,
      cheque_date || null,
      dd_number || null,
      dd_date || null,
      bank_name || null,
      invoiceTotal, // bbc_total_amount
      newTotalPaid, // bbc_already_paid_amount (total paid including this payment)
      newPendingAmount, // bbc_pending_amount (remaining after this payment)
      parseInt(employeeId)
    ]);

    // Update invoice status if fully paid
    if (newTotalPaid >= invoiceTotal) {
      await client.query(
        `UPDATE crm_invoice 
         SET invoice_status = 'paid',
             invoice_modified_on = CURRENT_TIMESTAMP,
             invoice_modified_by = $1
         WHERE invoice_id = $2`,
        [parseInt(employeeId), invoice_id]
      );
    } else if (invoice.invoice_status === 'pending') {
      // If partially paid and was draft, change to sent
      await client.query(
        `UPDATE crm_invoice 
         SET invoice_status = 'sent',
             invoice_modified_on = CURRENT_TIMESTAMP,
             invoice_modified_by = $1
         WHERE invoice_id = $2`,
        [parseInt(employeeId), invoice_id]
      );
    }

    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      message: 'Payment recorded successfully',
      data: {
        payment_id: insertResult.rows[0].bbc_payment_id,
        invoice_id,
        payment_amount: paymentAmount,
        total_paid: newTotalPaid,
        remaining_amount: invoiceTotal - newTotalPaid,
        is_fully_paid: newTotalPaid >= invoiceTotal
      }
    });
  } catch (error: any) {
    if (client) {
      await client.query('ROLLBACK');
    }
    console.error('Error processing BBC payment:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  } finally {
    if (client) {
      client.release();
    }
  }
}

