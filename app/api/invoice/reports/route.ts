// app/api/invoice/reports/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function POST(req: NextRequest) {
  const client = await pool.connect();
  
  try {
    const body = await req.json();
    const {
      fromDate,
      toDate,
      status,
      organization,
      customer,
    } = body;

    const params: any[] = [];
    let paramIndex = 1;

    let query = `
      SELECT 
        inv.invoice_id,
        inv.invoice_num,
        inv.invoice_date,
        inv.invoice_due_date,
        inv.invoice_subtotal,
        inv.invoice_total_gst,
        inv.invoice_grand_total,
        inv.invoice_status,
        inv.invoice_created_on,
        c.customer_name,
        c.customer_short_name,
        o.organization_company_name as organization_name,
        b.branch_short_name as branch_name,
        co.customerorder_num,
        (SELECT COUNT(*)::int FROM public."crm_invoice_products" ip 
         WHERE ip.invoice_id = inv.invoice_id) as product_count,
        (
          SELECT STRING_AGG(DISTINCT p.product_name, ' || ')
          FROM public."crm_invoice_products" ip
          LEFT JOIN crm_product p ON ip.product_id = p.product_id
          WHERE ip.invoice_id = inv.invoice_id
        ) AS products_agg
      FROM public."crm_invoice" inv
      LEFT JOIN crm_customer c ON inv.customer_id = c.customer_id
      LEFT JOIN crm_organization_info o ON inv.organization_id = o.organization_id
      LEFT JOIN crm_branch b ON inv.branch_id = b.branch_id
      LEFT JOIN crm_customerorder co ON inv.customerorder_id = co.customerorder_id
      WHERE 1=1
    `;

    // Apply filters
    if (fromDate) {
      query += ` AND DATE(inv.invoice_date) >= $${paramIndex}`;
      params.push(fromDate);
      paramIndex++;
    }

    if (toDate) {
      query += ` AND DATE(inv.invoice_date) <= $${paramIndex}`;
      params.push(toDate);
      paramIndex++;
    }

    if (status) {
      query += ` AND inv.invoice_status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    if (organization) {
      query += ` AND o.organization_company_name ILIKE $${paramIndex}`;
      params.push(`%${organization}%`);
      paramIndex++;
    }

    if (customer) {
      query += ` AND (c.customer_name ILIKE $${paramIndex} OR c.customer_short_name ILIKE $${paramIndex + 1})`;
      params.push(`%${customer}%`, `%${customer}%`);
      paramIndex += 2;
    }

    query += ` ORDER BY inv.invoice_created_on DESC, inv.invoice_id DESC`;

    console.log("Executing query:", query);
    console.log("Query params:", params);
    
    const result = await client.query(query, params);
    const rows = result.rows;
    
    console.log("Query executed successfully, rows:", rows.length);

    // Format the data
    const formattedRows = rows.map((row) => ({
      invoice_id: row.invoice_id,
      invoice_num: row.invoice_num,
      invoice_date: row.invoice_date ? new Date(row.invoice_date).toISOString().split('T')[0] : null,
      invoice_due_date: row.invoice_due_date ? new Date(row.invoice_due_date).toISOString().split('T')[0] : null,
      invoice_subtotal: parseFloat(row.invoice_subtotal) || 0,
      invoice_total_gst: parseFloat(row.invoice_total_gst) || 0,
      invoice_grand_total: parseFloat(row.invoice_grand_total) || 0,
      invoice_status: row.invoice_status || 'pending',
      invoice_created_on: row.invoice_created_on ? new Date(row.invoice_created_on).toISOString() : null,
      customer_name: row.customer_name || '',
      customer_short_name: row.customer_short_name || '',
      organization_name: row.organization_name || '',
      branch_name: row.branch_name || '',
      customerorder_num: row.customerorder_num || '',
      product_count: parseInt(row.product_count, 10) || 0,
      products_agg: row.products_agg || '',
    }));

    return NextResponse.json(formattedRows);
  } catch (error: any) {
    console.error("Error fetching invoice reports:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch invoice reports",
        details: error.message,
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
