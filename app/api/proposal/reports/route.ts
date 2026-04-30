// app/api/proposal/reports/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from '../../../lib/db';

interface ReportFilters {
  fromDate?: string;
  toDate?: string;
  status?: string;
  organization?: string;
}

export async function POST(req: NextRequest) {
  const client = await pool.connect();
  
  try {
    const body: ReportFilters = await req.json();
    const { fromDate, toDate, status, organization } = body;

    const params: any[] = [];

    // **FIX: Modified query to get individual GST rates properly**
    let query = `
      SELECT 
        p.proposal_id,
        p.proposal_num,
        TO_CHAR(p.proposal_date, 'YYYY-MM-DD') as proposal_date,
        p.proposal_organization_name,
        p.proposal_contact_name,
        p.proposal_validity_date,
        p.proposal_created_on,
        p.proposal_subtotal,
        p.proposal_tax_amount,
        p.proposal_status,
        p.proposal_grand_total,
        COALESCE(c.customer_name, p.proposal_organization_name) as customer_name,
        COALESCE(e.enquiry_name, 'General Enquiry') as enquiry_name,
        COUNT(pp.proposal_product_id) as product_count,
        COALESCE(SUM(pp.proposal_total_price), 0) as products_value,
        STRING_AGG(DISTINCT pr.product_name, ' || ') AS products_agg,
        (
          SELECT COUNT(*)::int FROM crm_proposal_attachments pa WHERE pa.proposal_id = p.proposal_id
        ) AS attachments_count,
        -- **FIX: Get the first GST rate instead of concatenating all**
        COALESCE(
          (SELECT proposal_gst_rate 
           FROM crm_proposal_products 
           WHERE proposal_id = p.proposal_id 
           LIMIT 1), 
          18
        ) as proposal_gst_rate
      FROM crm_proposals p
      LEFT JOIN crm_proposal_products pp ON p.proposal_id = pp.proposal_id
      LEFT JOIN crm_product pr ON pp.product_id = pr.product_id
      LEFT JOIN crm_enquiry e ON p.enquiry_id = e.enquiry_id
      LEFT JOIN crm_customer c ON p.proposal_customer_id = c.customer_id
      WHERE 1=1
    `;

    // Apply filters with dynamic parameter numbering
    let paramIndex = 1;
    if (fromDate) {
      query += ` AND p.proposal_date >= $${paramIndex}`;
      params.push(fromDate);
      paramIndex++;
    }
    if (toDate) {
      query += ` AND p.proposal_date <= $${paramIndex}`;
      params.push(toDate);
      paramIndex++;
    }
    if (status) {
      query += ` AND p.proposal_status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }
    if (organization) {
      query += ` AND (c.customer_name LIKE $${paramIndex} OR p.proposal_organization_name LIKE $${paramIndex + 1})`;
      params.push(`%${organization}%`);
      params.push(`%${organization}%`);
      paramIndex += 2;
    }

    // Group and order
    query += `
      GROUP BY p.proposal_id, p.proposal_num, p.proposal_date, 
               p.proposal_organization_name, p.proposal_status, p.proposal_grand_total,
               p.proposal_contact_name, p.proposal_validity_date, p.proposal_created_on,
               p.proposal_subtotal, p.proposal_tax_amount, e.enquiry_name, c.customer_name
      ORDER BY p.proposal_date DESC, p.proposal_id DESC
    `;

    const result = await client.query(query, params);
    const rows = result.rows;

    // **FIX : Format the data with proper type conversion and fallbacks**
    const formattedRows = rows.map(row => ({
      ...row,
      proposal_grand_total: Number(row.proposal_grand_total) || 0,
      proposal_subtotal: Number(row.proposal_subtotal) || 0,
      proposal_tax_amount: Number(row.proposal_tax_amount) || 0,
      products_value: Number(row.products_value) || 0,
      product_count: Number(row.product_count) || 0,
      proposal_gst_rate: Number(row.proposal_gst_rate) || 18, // **FIX: Convert to number**
      enquiry_name: row.enquiry_name || 'General Enquiry',
      proposal_contact_name: row.proposal_contact_name || '',
      proposal_validity_date: row.proposal_validity_date || '',
      proposal_created_on: row.proposal_created_on || '',
      products_agg: row.products_agg || '',
      attachments_count: Number(row.attachments_count) || 0
    }));

    // Debug: Print GST rates in terminal
    console.log("=== PROPOSAL GST RATES DEBUG ===");
    formattedRows.forEach(row => {
      console.log(`Proposal ID ${row.proposal_id}: GST Rate = ${row.proposal_gst_rate}%`);
    });

    return NextResponse.json(formattedRows);
    
  } catch (error) {
    console.error("Proposal Reports API Error:", error);
    return NextResponse.json(
      { 
        error: "Failed to fetch proposal reports",
        details: error instanceof Error ? error.message : "Unknown error"
      }, 
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

