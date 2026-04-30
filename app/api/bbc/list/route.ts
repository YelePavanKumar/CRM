// app/api/bbc/list/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      fromDate,
      toDate,
      customerId,
      invoiceId,
      paymentMethod,
      customer,
      invoice,
      search,
    } = body;

    // Build the query with filters
    let query = `
      SELECT 
        bbc.bbc_payment_id,
        bbc.invoice_id,
        bbc.customer_id,
        bbc.bbc_payment_amount,
        bbc.bbc_payment_date,
        bbc.bbc_payment_method,
        bbc.bbc_payment_notes,
        bbc.bbc_transaction_id,
        bbc.bbc_reference_number,
        bbc.bbc_cheque_number,
        bbc.bbc_cheque_date,
        bbc.bbc_dd_number,
        bbc.bbc_dd_date,
        bbc.bbc_bank_name,
        bbc.bbc_total_amount,
        bbc.bbc_already_paid_amount,
        bbc.bbc_pending_amount,
        bbc.bbc_payment_created_on,
        inv.invoice_num,
        inv.invoice_date,
        inv.invoice_due_date,
        inv.invoice_grand_total,
        inv.invoice_total_gst,
        inv.invoice_status,
        co.customerorder_num,
        br.branch_short_name as branch_name,
        c.customer_name,
        c.customer_short_name,
        org.organization_company_name as organization_name,
        e.employee_first_name || ' ' || e.employee_last_name as created_by_name,
        (
          SELECT COUNT(*)::int FROM public."crm_invoice_products" ipc WHERE ipc.invoice_id = inv.invoice_id
        ) AS invoice_product_count,
        (
          SELECT STRING_AGG(DISTINCT pr.product_name, ' || ')
          FROM public."crm_invoice_products" ipx
          LEFT JOIN crm_product pr ON ipx.product_id = pr.product_id
          WHERE ipx.invoice_id = inv.invoice_id
        ) AS products_agg
      FROM crm_bbc bbc
      LEFT JOIN crm_invoice inv ON bbc.invoice_id = inv.invoice_id
      LEFT JOIN crm_customerorder co ON inv.customerorder_id = co.customerorder_id
      LEFT JOIN crm_branch br ON inv.branch_id = br.branch_id
      LEFT JOIN crm_customer c ON bbc.customer_id = c.customer_id
      LEFT JOIN crm_organization_info org ON inv.organization_id = org.organization_id
      LEFT JOIN crm_employee e ON bbc.bbc_payment_created_by = e.employee_id
      WHERE 1=1
    `;

    const params: any[] = [];
    let paramCount = 0;

    if (fromDate) {
      paramCount++;
      query += ` AND bbc.bbc_payment_date >= $${paramCount}`;
      params.push(fromDate);
    }

    if (toDate) {
      paramCount++;
      query += ` AND bbc.bbc_payment_date <= $${paramCount}`;
      params.push(toDate);
    }

    if (customerId) {
      paramCount++;
      query += ` AND bbc.customer_id = $${paramCount}`;
      params.push(parseInt(customerId));
    }

    if (invoiceId) {
      paramCount++;
      query += ` AND bbc.invoice_id = $${paramCount}`;
      params.push(parseInt(invoiceId));
    }

    if (paymentMethod) {
      paramCount++;
      query += ` AND bbc.bbc_payment_method = $${paramCount}`;
      params.push(paymentMethod);
    }

    if (customer) {
      paramCount++;
      query += ` AND (c.customer_name ILIKE $${paramCount} OR c.customer_short_name ILIKE $${paramCount})`;
      params.push(`%${customer}%`);
    }

    if (invoice) {
      paramCount++;
      query += ` AND inv.invoice_num ILIKE $${paramCount}`;
      params.push(`%${invoice}%`);
    }

    const searchTrim = typeof search === 'string' ? search.trim() : '';
    if (searchTrim) {
      paramCount++;
      const p = `%${searchTrim}%`;
      query += ` AND (
        c.customer_name ILIKE $${paramCount}
        OR COALESCE(c.customer_short_name, '') ILIKE $${paramCount}
        OR COALESCE(inv.invoice_num, '') ILIKE $${paramCount}
        OR COALESCE(org.organization_company_name, '') ILIKE $${paramCount}
        OR COALESCE(co.customerorder_num::text, '') ILIKE $${paramCount}
        OR COALESCE(br.branch_short_name, '') ILIKE $${paramCount}
      )`;
      params.push(p);
    }

    query += ` ORDER BY bbc.bbc_payment_created_on DESC, bbc.bbc_payment_date DESC`;

    const result = await pool.query(query, params);

    return NextResponse.json({
      success: true,
      data: result.rows
    });
  } catch (error: any) {
    console.error('Error fetching BBC payment list:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
