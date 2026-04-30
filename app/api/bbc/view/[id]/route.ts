// app/api/bbc/view/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const paymentId = parseInt(id);

    if (isNaN(paymentId)) {
      return NextResponse.json(
        { success: false, error: 'Invalid payment ID' },
        { status: 400 }
      );
    }

    // Fetch BBC payment details with related information
    const paymentResult = await pool.query(
      `SELECT 
        bbc.*,
        inv.invoice_num,
        inv.invoice_date,
        inv.invoice_due_date,
        inv.invoice_grand_total,
        inv.invoice_status,
        inv.invoice_notes,
        inv.customerorder_id,
        c.customer_name,
        c.customer_short_name,
        c.customer_contact_person,
        c.customer_mail_id,
        c.customer_contact_number,
        c.customer_gst_num,
        org.organization_company_name as organization_name,
        e.employee_first_name || ' ' || e.employee_last_name as created_by_name,
        co.customerorder_num,
        co.customerorder_date,
        (SELECT COALESCE(SUM(bbc2.bbc_payment_amount), 0) 
         FROM crm_bbc bbc2 
         WHERE bbc2.invoice_id = bbc.invoice_id) as total_paid_amount
      FROM crm_bbc bbc
      LEFT JOIN crm_invoice inv ON bbc.invoice_id = inv.invoice_id
      LEFT JOIN crm_customer c ON bbc.customer_id = c.customer_id
      LEFT JOIN crm_organization_info org ON inv.organization_id = org.organization_id
      LEFT JOIN crm_employee e ON bbc.bbc_payment_created_by = e.employee_id
      LEFT JOIN crm_customerorder co ON inv.customerorder_id = co.customerorder_id
      WHERE bbc.bbc_payment_id = $1`,
      [paymentId]
    );

    if (paymentResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'BBC payment not found' },
        { status: 404 }
      );
    }

    const payment = paymentResult.rows[0];

    return NextResponse.json({
      success: true,
      payment
    });
  } catch (error: any) {
    console.error('Error fetching BBC payment:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
