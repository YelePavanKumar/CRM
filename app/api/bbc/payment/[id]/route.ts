// app/api/bbc/payment/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import pool from '../../../../lib/db';

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;
    const paymentId = parseInt(id);

    if (!paymentId || isNaN(paymentId)) {
      return NextResponse.json(
        { success: false, error: 'Invalid payment ID' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const { 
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

    if (!payment_amount) {
      return NextResponse.json(
        { success: false, error: 'Payment amount is required' },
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

    // Get existing payment details
    const existingPaymentResult = await client.query(
      `SELECT 
        invoice_id,
        bbc_payment_amount
       FROM crm_bbc 
       WHERE bbc_payment_id = $1`,
      [paymentId]
    );

    if (existingPaymentResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { success: false, error: 'Payment not found' },
        { status: 404 }
      );
    }

    const existingPayment = existingPaymentResult.rows[0];
    const invoiceId = existingPayment.invoice_id;
    const oldPaymentAmount = parseFloat(existingPayment.bbc_payment_amount);

    // Get invoice details
    const invoiceResult = await client.query(
      `SELECT 
        invoice_id,
        invoice_grand_total,
        customer_id
       FROM crm_invoice 
       WHERE invoice_id = $1`,
      [invoiceId]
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

    // Get total paid amount (sum of all payments for this invoice, excluding the current payment being edited)
    const paidResult = await client.query(
      `SELECT COALESCE(SUM(bbc_payment_amount), 0) as total_paid
       FROM crm_bbc 
       WHERE invoice_id = $1 AND bbc_payment_id != $2`,
      [invoiceId, paymentId]
    );

    const otherPaymentsTotal = parseFloat(paidResult.rows[0].total_paid);
    const newTotalPaid = otherPaymentsTotal + paymentAmount;
    const newPendingAmount = invoiceTotal - newTotalPaid;

    // Validate new payment amount doesn't exceed invoice total
    if (newTotalPaid > invoiceTotal) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { success: false, error: `Total payments (${newTotalPaid}) cannot exceed invoice total (${invoiceTotal})` },
        { status: 400 }
      );
    }

    // Update payment record
    const paymentDate = payment_date || new Date().toISOString().split('T')[0];
    
    const updateQuery = `
      UPDATE crm_bbc SET
        bbc_payment_amount = $1,
        bbc_payment_date = $2,
        bbc_payment_method = $3,
        bbc_payment_notes = $4,
        bbc_transaction_id = $5,
        bbc_reference_number = $6,
        bbc_cheque_number = $7,
        bbc_cheque_date = $8,
        bbc_dd_number = $9,
        bbc_dd_date = $10,
        bbc_bank_name = $11,
        bbc_total_amount = $12,
        bbc_already_paid_amount = $13,
        bbc_pending_amount = $14,
        bbc_payment_modified_by = $15,
        bbc_payment_modified_on = CURRENT_TIMESTAMP
      WHERE bbc_payment_id = $16
      RETURNING bbc_payment_id
    `;

    await client.query(updateQuery, [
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
      newTotalPaid, // bbc_already_paid_amount
      newPendingAmount, // bbc_pending_amount
      parseInt(employeeId),
      paymentId
    ]);

    // Update all payments for this invoice to recalculate their tracking fields
    const allPaymentsResult = await client.query(
      `SELECT bbc_payment_id, bbc_payment_amount
       FROM crm_bbc 
       WHERE invoice_id = $1
       ORDER BY bbc_payment_created_on`,
      [invoiceId]
    );

    let runningTotal = 0;
    for (const payment of allPaymentsResult.rows) {
      runningTotal += parseFloat(payment.bbc_payment_amount);
      await client.query(
        `UPDATE crm_bbc SET
          bbc_total_amount = $1,
          bbc_already_paid_amount = $2,
          bbc_pending_amount = $3
         WHERE bbc_payment_id = $4`,
        [invoiceTotal, runningTotal, invoiceTotal - runningTotal, payment.bbc_payment_id]
      );
    }

    // Update invoice status based on payment
    let newStatus = 'sent';
    if (newTotalPaid >= invoiceTotal) {
      newStatus = 'paid';
    }

    await client.query(
      `UPDATE crm_invoice 
       SET invoice_status = $1,
           invoice_modified_on = CURRENT_TIMESTAMP,
           invoice_modified_by = $2
       WHERE invoice_id = $3`,
      [newStatus, parseInt(employeeId), invoiceId]
    );

    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      message: 'Payment updated successfully',
      data: {
        payment_id: paymentId,
        invoice_id: invoiceId,
        payment_amount: paymentAmount,
        total_paid: newTotalPaid,
        remaining_amount: newPendingAmount,
        is_fully_paid: newTotalPaid >= invoiceTotal
      }
    });
  } catch (error: any) {
    if (client) {
      await client.query('ROLLBACK');
    }
    console.error('Error updating BBC payment:', error);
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

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;
    const paymentId = parseInt(id);

    if (!paymentId || isNaN(paymentId)) {
      return NextResponse.json(
        { success: false, error: 'Invalid payment ID' },
        { status: 400 }
      );
    }

    // Get client for transaction
    client = await pool.connect();
    await client.query('BEGIN');

    // Get payment details to update invoice amounts
    const paymentResult = await client.query(
      `SELECT 
        invoice_id,
        bbc_payment_amount
       FROM crm_bbc 
       WHERE bbc_payment_id = $1`,
      [paymentId]
    );

    if (paymentResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { success: false, error: 'Payment not found' },
        { status: 404 }
      );
    }

    const payment = paymentResult.rows[0];
    const invoiceId = payment.invoice_id;

    // Delete the payment
    await client.query(
      `DELETE FROM crm_bbc WHERE bbc_payment_id = $1`,
      [paymentId]
    );

    // Get updated total paid amount for the invoice
    const paidResult = await client.query(
      `SELECT COALESCE(SUM(bbc_payment_amount), 0) as total_paid
       FROM crm_bbc 
       WHERE invoice_id = $1`,
      [invoiceId]
    );

    const totalPaid = parseFloat(paidResult.rows[0].total_paid);

    // Get invoice total
    const invoiceResult = await client.query(
      `SELECT invoice_grand_total, invoice_status
       FROM crm_invoice 
       WHERE invoice_id = $1`,
      [invoiceId]
    );

    if (invoiceResult.rows.length > 0) {
      const invoice = invoiceResult.rows[0];
      const invoiceTotal = parseFloat(invoice.invoice_grand_total);
      const pendingAmount = invoiceTotal - totalPaid;

      // Update invoice status based on payment
      let newStatus = invoice.invoice_status;
      if (totalPaid >= invoiceTotal) {
        newStatus = 'paid';
      } else if (totalPaid > 0 && invoice.invoice_status === 'paid') {
        newStatus = 'sent';
      }

      await client.query(
        `UPDATE crm_invoice 
         SET invoice_status = $1,
             invoice_modified_on = CURRENT_TIMESTAMP,
             invoice_modified_by = $2
         WHERE invoice_id = $3`,
        [newStatus, parseInt(employeeId), invoiceId]
      );
    }

    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      message: 'Payment deleted successfully'
    });
  } catch (error: any) {
    if (client) {
      await client.query('ROLLBACK');
    }
    console.error('Error deleting BBC payment:', error);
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
