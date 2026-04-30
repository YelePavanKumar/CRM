// app/api/invoice/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import pool from '../../../lib/db';

// GET - Fetch invoice by ID
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const invoiceId = parseInt(id);

    if (isNaN(invoiceId)) {
      return NextResponse.json(
        { success: false, message: 'Invalid invoice ID' },
        { status: 400 }
      );
    }

    // Fetch invoice details
    const invoiceQuery = `
      SELECT 
        inv.*,
        co.customerorder_num,
        co.customerorder_date,
        c.customer_name,
        c.customer_short_name,
        c.customer_contact_person,
        c.customer_mail_id,
        c.customer_contact_number,
        c.customer_gst_num,
        o.organization_company_name as organization_name,
        b.branch_short_name as branch_name,
        co.customerorder_billing_address_line1,
        co.customerorder_billing_address_line2,
        co.customerorder_billing_city,
        co.customerorder_billing_state,
        co.customerorder_billing_postal_code,
        co.customerorder_billing_country,
        co.customerorder_shipping_address_line1,
        co.customerorder_shipping_address_line2,
        co.customerorder_shipping_city,
        co.customerorder_shipping_state,
        co.customerorder_shipping_postal_code,
        co.customerorder_shipping_country,
        co.customerorder_payment_terms as order_payment_terms
      FROM public."crm_invoice" inv
      LEFT JOIN crm_customerorder co ON inv.customerorder_id = co.customerorder_id
      LEFT JOIN crm_customer c ON inv.customer_id = c.customer_id
      LEFT JOIN crm_organization_info o ON inv.organization_id = o.organization_id
      LEFT JOIN crm_branch b ON inv.branch_id = b.branch_id
      WHERE inv.invoice_id = $1
    `;

    const invoiceResult = await pool.query(invoiceQuery, [invoiceId]);

    if (invoiceResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Invoice not found' },
        { status: 404 }
      );
    }

    const invoice = invoiceResult.rows[0];

    // Fetch invoice products
    const productsQuery = `
      SELECT 
        ip.*,
        p.product_name,
        p.product_code,
        p.product_code as product_hsn_code,
        p.product_uom
      FROM public."crm_invoice_products" ip
      LEFT JOIN crm_product p ON ip.product_id = p.product_id
      WHERE ip.invoice_id = $1
      ORDER BY ip.invoice_product_id
    `;

    const productsResult = await pool.query(productsQuery, [invoiceId]);

    // Fetch delivery schedules (with error handling in case table doesn't exist)
    let deliverySchedules = [];
    try {
      const schedulesQuery = `
        SELECT 
          delivery_schedule_id,
          schedule_amount,
          due_date,
          schedule_created_on,
          schedule_modified_on
        FROM crm_invoice_delivery_schedules
        WHERE invoice_id = $1
        ORDER BY due_date ASC
      `;
      const schedulesResult = await pool.query(schedulesQuery, [invoiceId]);
      deliverySchedules = schedulesResult.rows.map((s: any) => ({
        ...s,
        due_date: s.due_date ? new Date(s.due_date).toISOString().split('T')[0] : null,
      }));
    } catch (scheduleError: any) {
      // If table doesn't exist or there's an error, just return empty array
      console.warn('Error fetching delivery schedules (table may not exist):', scheduleError.message);
      deliverySchedules = [];
    }

    return NextResponse.json({
      success: true,
      invoice: {
        ...invoice,
        invoice_date: invoice.invoice_date ? new Date(invoice.invoice_date).toISOString().split('T')[0] : null,
        invoice_due_date: invoice.invoice_due_date ? new Date(invoice.invoice_due_date).toISOString().split('T')[0] : null,
      },
      products: productsResult.rows,
      delivery_schedules: deliverySchedules,
    });
  } catch (error: any) {
    console.error('Error fetching invoice:', error);
    console.error('Error details:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      hint: error.hint,
      stack: error.stack
    });
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to fetch invoice' },
      { status: 500 }
    );
  }
}

// PUT - Update invoice
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let client;
  
  try {
    const { id } = await params;
    const invoiceId = parseInt(id);

    if (isNaN(invoiceId)) {
      return NextResponse.json(
        { success: false, message: 'Invalid invoice ID' },
        { status: 400 }
      );
    }

    const body = await request.json();
    
    const {
      invoice_date,
      invoice_due_date,
      invoice_status,
      invoice_notes,
      products,
      delivery_schedules,
      payment_mode,
      payment_terms,
      customer_pan,
      kind_attention,
      gst_certificate_text,
      terms_and_conditions,
    } = body;

    if (!invoice_date || !invoice_due_date) {
      return NextResponse.json(
        { success: false, message: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Get employee_id from session cookies
    const cookieStore = await cookies();
    const employeeIdStr = cookieStore.get('employee_id')?.value;
    const employeeId = employeeIdStr ? parseInt(employeeIdStr, 10) : null;

    // Get client for transaction
    client = await pool.connect();
    await client.query('BEGIN');

    // Calculate totals from products if provided
    const safeProducts = Array.isArray(products) ? products : [];
    let subtotal = 0;
    let totalGst = 0;
    let grandTotal = 0;

    if (safeProducts.length > 0) {
      subtotal = safeProducts.reduce((sum: number, p: any) => sum + (parseFloat(p.subtotal) || 0), 0);
      totalGst = safeProducts.reduce((sum: number, p: any) => sum + (parseFloat(p.gst_amount) || 0), 0);
      grandTotal = safeProducts.reduce((sum: number, p: any) => sum + (parseFloat(p.total_price) || 0), 0);
    }

    // Update invoice (preserve invoice_status when not provided)
    const updateInvoiceQuery = invoice_status !== undefined && invoice_status !== null
      ? `
      UPDATE public."crm_invoice" SET
        invoice_date = $1,
        invoice_due_date = $2,
        invoice_subtotal = $3,
        invoice_total_gst = $4,
        invoice_grand_total = $5,
        invoice_status = $6,
        invoice_notes = $7,
        invoice_payment_mode = $8,
        invoice_payment_terms = $9,
        invoice_customer_pan = $10,
        invoice_kind_attention = $11,
        invoice_gst_certificate_text = $12,
        invoice_terms_and_conditions = $13,
        invoice_modified_by = $14,
        invoice_modified_on = CURRENT_TIMESTAMP
      WHERE invoice_id = $15
      RETURNING invoice_id
    `
      : `
      UPDATE public."crm_invoice" SET
        invoice_date = $1,
        invoice_due_date = $2,
        invoice_subtotal = $3,
        invoice_total_gst = $4,
        invoice_grand_total = $5,
        invoice_notes = $6,
        invoice_payment_mode = $7,
        invoice_payment_terms = $8,
        invoice_customer_pan = $9,
        invoice_kind_attention = $10,
        invoice_gst_certificate_text = $11,
        invoice_terms_and_conditions = $12,
        invoice_modified_by = $13,
        invoice_modified_on = CURRENT_TIMESTAMP
      WHERE invoice_id = $14
      RETURNING invoice_id
    `;

    const updateParams = invoice_status !== undefined && invoice_status !== null
      ? [
          invoice_date,
          invoice_due_date,
          subtotal,
          totalGst,
          grandTotal,
          invoice_status || 'pending',
          invoice_notes || null,
          payment_mode || null,
          payment_terms || null,
          customer_pan || null,
          kind_attention || null,
          gst_certificate_text || null,
          terms_and_conditions || null,
          employeeId || null,
          invoiceId,
        ]
      : [
          invoice_date,
          invoice_due_date,
          subtotal,
          totalGst,
          grandTotal,
          invoice_notes || null,
          payment_mode || null,
          payment_terms || null,
          customer_pan || null,
          kind_attention || null,
          gst_certificate_text || null,
          terms_and_conditions || null,
          employeeId || null,
          invoiceId,
        ];

    await client.query(updateInvoiceQuery, updateParams);

    // Delete existing products
    await client.query('DELETE FROM public."crm_invoice_products" WHERE invoice_id = $1', [invoiceId]);

    // Insert updated products if provided
    if (safeProducts.length > 0) {
      const insertProductQuery = `
        INSERT INTO public."crm_invoice_products" (
          invoice_id,
          product_id,
          invoice_product_qty,
          invoice_unit_price,
          invoice_subtotal,
          invoice_gst_rate,
          invoice_gst_amount,
          invoice_total_price
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `;

      for (const product of safeProducts) {
        await client.query(insertProductQuery, [
          invoiceId,
          product.product_id,
          product.quantity,
          product.unit_price,
          product.subtotal,
          product.gst_rate,
          product.gst_amount,
          product.total_price,
        ]);
      }
    }

    // Delete existing delivery schedules
    await client.query('DELETE FROM crm_invoice_delivery_schedules WHERE invoice_id = $1', [invoiceId]);

    // Insert updated delivery schedules if provided
    const safeDeliverySchedules = Array.isArray(delivery_schedules) ? delivery_schedules : [];
    if (safeDeliverySchedules.length > 0) {
      const insertScheduleQuery = `
        INSERT INTO crm_invoice_delivery_schedules (
          invoice_id,
          schedule_amount,
          due_date
        ) VALUES ($1, $2, $3)
      `;

      for (const schedule of safeDeliverySchedules) {
        await client.query(insertScheduleQuery, [
          invoiceId,
          parseFloat(schedule.schedule_amount) || 0,
          schedule.due_date,
        ]);
      }
    }

    // Commit transaction
    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      message: 'Invoice updated successfully',
      invoiceId: invoiceId,
    });

  } catch (error: any) {
    // Rollback on error
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Rollback error:', rollbackError);
      } finally {
        client.release();
      }
    }

    console.error('Error updating invoice:', error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}
