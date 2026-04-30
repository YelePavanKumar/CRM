// app/api/invoice/add/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import pool from '../../../lib/db';

// POST - Create invoice
export async function POST(request: NextRequest) {
  let client;

  try {
    const body = await request.json();
   
    const {
      invoice_num,
      invoice_date,
      invoice_due_date,
      invoice_status,
      invoice_notes,
      customerorder_id,
      products,
      delivery_schedules,
      payment_mode,
      payment_terms,
      customer_pan,
      kind_attention,
      gst_certificate_text,
      terms_and_conditions,
    } = body;

    if (!customerorder_id || !invoice_date || !invoice_due_date) {
      return NextResponse.json(
        { success: false, message: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Check if invoice table exists - use information_schema for more reliable check
    try {
      const checkTableQuery = `
        SELECT table_name, table_schema
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'crm_invoice'
      `;
      const tableCheck = await pool.query(checkTableQuery);
      
      if (tableCheck.rows.length === 0) {
        return NextResponse.json(
          { success: false, message: 'Invoice table does not exist in the public schema. Please create the database table first.' },
          { status: 500 }
        );
      }
      
      // Table exists, try a simple query to verify accessibility
      try {
        await pool.query("SELECT 1 FROM crm_invoice LIMIT 1");
      } catch (queryError: any) {
        console.error('Table exists but query failed:', {
          code: queryError.code,
          message: queryError.message,
          detail: queryError.detail,
          hint: queryError.hint
        });
        // Continue anyway - might be a temporary issue or permissions, but table structure exists
      }
    } catch (schemaError: any) {
      // If we can't even check information_schema, log it but continue
      console.error('Error checking table existence:', schemaError);
      // Don't block the request - let it try and fail naturally if table really doesn't exist
    }

    // Get employee_id from session cookies
    const cookieStore = await cookies();
    const employeeIdStr = cookieStore.get('employee_id')?.value;
    const employeeId = employeeIdStr ? parseInt(employeeIdStr, 10) : null;

    // Get client for transaction
    client = await pool.connect();
    await client.query('BEGIN');

    // Fetch customer order details
    const orderQuery = `
      SELECT 
        customer_id,
        organization_id,
        branch_id,
        enquiry_id,
        proposal_id,
        customerorder_subtotal,
        customerorder_total_gst,
        customerorder_grand_total
      FROM crm_customerorder
      WHERE customerorder_id = $1
    `;

    const orderResult = await client.query(orderQuery, [customerorder_id]);

    if (orderResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { success: false, message: 'Customer order not found' },
        { status: 404 }
      );
    }

    const order = orderResult.rows[0];

    // Calculate totals from products if provided, otherwise use order totals
    const safeProducts = Array.isArray(products) ? products : [];
    let subtotal = order.customerorder_subtotal;
    let totalGst = order.customerorder_total_gst;
    let grandTotal = order.customerorder_grand_total;

    if (safeProducts.length > 0) {
      subtotal = safeProducts.reduce((sum: number, p: any) => sum + (parseFloat(p.subtotal) || 0), 0);
      totalGst = safeProducts.reduce((sum: number, p: any) => sum + (parseFloat(p.gst_amount) || 0), 0);
      grandTotal = safeProducts.reduce((sum: number, p: any) => sum + (parseFloat(p.total_price) || 0), 0);
    }

    // Generate invoice number if not provided
    let resolvedInvoiceNum = invoice_num;
    if (!resolvedInvoiceNum || resolvedInvoiceNum.trim() === '') {
      // Get current fiscal year (April to March)
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth() + 1; // 1-12
      const fiscalYear = month >= 4 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
      
      const numQuery = `
        SELECT invoice_num
        FROM crm_invoice
        WHERE invoice_num LIKE $1
        ORDER BY invoice_id DESC
        LIMIT 1
      `;
      const fiscalYearPattern = `${fiscalYear}/%`;
      const numResult = await client.query(numQuery, [fiscalYearPattern]);
      
      if (numResult.rows.length > 0) {
        const lastInvoiceNum = numResult.rows[0].invoice_num;
        const match = lastInvoiceNum.match(/^\d{4}-\d{4}\/(\d+)$/);
        if (match) {
          const lastNum = parseInt(match[1], 10);
          const nextNum = lastNum + 1;
          resolvedInvoiceNum = `${fiscalYear}/${nextNum.toString().padStart(2, '0')}`;
        } else {
          resolvedInvoiceNum = `${fiscalYear}/01`;
        }
      } else {
        resolvedInvoiceNum = `${fiscalYear}/01`;
      }
    }

    // Insert invoice
    const insertInvoiceQuery = `
      INSERT INTO crm_invoice (
        customerorder_id,
        enquiry_id,
        proposal_id,
        organization_id,
        customer_id,
        branch_id,
        invoice_num,
        invoice_date,
        invoice_due_date,
        invoice_subtotal,
        invoice_total_gst,
        invoice_grand_total,
        invoice_status,
        invoice_notes,
        invoice_payment_mode,
        invoice_payment_terms,
        invoice_customer_pan,
        invoice_kind_attention,
        invoice_gst_certificate_text,
        invoice_terms_and_conditions,
        invoice_created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
      RETURNING invoice_id
    `;

    const invoiceResult = await client.query(insertInvoiceQuery, [
      customerorder_id,
      order.enquiry_id,
      order.proposal_id,
      order.organization_id,
      order.customer_id,
      order.branch_id,
      resolvedInvoiceNum,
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
    ]);

    const invoiceId = invoiceResult.rows[0].invoice_id;

    // Insert invoice products if provided
    if (safeProducts.length > 0) {
      const insertProductQuery = `
        INSERT INTO crm_invoice_products (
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

    // Insert delivery schedules if provided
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
      message: 'Invoice created successfully',
      invoiceNum: resolvedInvoiceNum,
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

    console.error('Error creating invoice:', error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}
