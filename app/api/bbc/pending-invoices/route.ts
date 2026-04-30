// app/api/bbc/pending-invoices/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const customerId = searchParams.get('customer_id');

    if (!customerId) {
      return NextResponse.json(
        { success: false, error: 'Customer ID is required' },
        { status: 400 }
      );
    }

    // Fetch pending invoices for the customer
    // Pending invoices are those with status 'sent' or 'overdue' (not 'paid' or 'cancelled')
    // Note: This assumes crm_bbc table exists. Run crm_bbc_payment_table.sql first.
    // Calculation: Pending Amount = Total Amount - Already Paid Amount
    const query = `
      SELECT 
        inv.invoice_id,
        inv.invoice_num,
        inv.invoice_date,
        inv.invoice_due_date,
        inv.invoice_grand_total,
        inv.invoice_status,
        -- Calculate already paid amount: sum of all payments for this invoice
        COALESCE(
          (SELECT SUM(bbc_payment_amount) 
           FROM crm_bbc 
           WHERE invoice_id = inv.invoice_id), 
          0
        ) as paid_amount,
        -- Calculate pending amount: Total Amount - Already Paid Amount
        (inv.invoice_grand_total - COALESCE(
          (SELECT SUM(bbc_payment_amount) 
           FROM crm_bbc 
           WHERE invoice_id = inv.invoice_id), 
          0
        )) as pending_amount
      FROM crm_invoice inv
      WHERE inv.customer_id = $1
        AND inv.invoice_status IN ('sent', 'overdue', 'pending')
        -- Only show invoices with pending amount > 0
        AND (inv.invoice_grand_total - COALESCE(
          (SELECT SUM(bbc_payment_amount) 
           FROM crm_bbc 
           WHERE invoice_id = inv.invoice_id), 
          0
        )) > 0
      ORDER BY inv.invoice_due_date ASC, inv.invoice_date DESC
    `;

    const result = await pool.query(query, [customerId]);

    return NextResponse.json({
      success: true,
      data: result.rows
    });
  } catch (error: any) {
    console.error('Error fetching pending invoices:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

