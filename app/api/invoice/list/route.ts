//app/api/invoice/list/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from "../../../lib/db";

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";

    const offset = (page - 1) * limit;

    // Check if invoice table exists, if not return empty result
    // This allows the page to work even before the table is created
    try {
      await pool.query("SELECT 1 FROM crm_invoice LIMIT 1");
    } catch (tableError: any) {
      // Table doesn't exist yet - return empty result
      if (tableError.code === '42P01') {
        return NextResponse.json({
          success: true,
          data: [],
          pagination: {
            page,
            limit,
            total: 0,
            totalPages: 0,
          },
        });
      }
      throw tableError;
    }

    // Build WHERE clause
    let whereConditions = [];
    let queryParams: any[] = [];
    let paramIndex = 1;

    if (search) {
      whereConditions.push(`(
        inv.invoice_num LIKE $${paramIndex} OR 
        c.customer_name LIKE $${paramIndex + 1} OR 
        c.customer_short_name LIKE $${paramIndex + 2} OR
        c.customer_email LIKE $${paramIndex + 3} OR
        o.organization_company_name LIKE $${paramIndex + 4}
      )`);
      const searchPattern = `%${search}%`;
      queryParams.push(searchPattern, searchPattern, searchPattern, searchPattern, searchPattern);
      paramIndex += 5;
    }

    if (status) {
      whereConditions.push(`inv.invoice_status = $${paramIndex}`);
      queryParams.push(status);
      paramIndex++;
    }

    const whereClause = whereConditions.length > 0 
      ? `WHERE ${whereConditions.join(" AND ")}` 
      : "";

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM crm_invoice inv
      LEFT JOIN crm_customer c ON inv.customer_id = c.customer_id
      LEFT JOIN crm_organization_info o ON inv.organization_id = o.organization_id
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0]?.total || 0);

    // Get paginated data
    const dataQuery = `
      SELECT 
        inv.invoice_id,
        inv.invoice_num,
        inv.invoice_date,
        inv.invoice_due_date,
        inv.invoice_subtotal,
        inv.invoice_total_gst,
        inv.invoice_grand_total,
        inv.invoice_status,
        inv.customerorder_id,
        c.customer_name,
        c.customer_short_name,
        o.organization_company_name as organization_name,
        b.branch_short_name as branch_name,
        inv.invoice_created_on,
        inv.invoice_modified_on,
        (SELECT COUNT(*) FROM crm_invoice_products ip 
         WHERE ip.invoice_id = inv.invoice_id) as product_count
      FROM crm_invoice inv
      LEFT JOIN crm_customer c ON inv.customer_id = c.customer_id
      LEFT JOIN crm_organization_info o ON inv.organization_id = o.organization_id
      LEFT JOIN crm_branch b ON inv.branch_id = b.branch_id
      ${whereClause}
      ORDER BY inv.invoice_created_on DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    const dataResult = await pool.query(dataQuery, [...queryParams, limit, offset]);
    const data = dataResult.rows;

    return NextResponse.json({
      success: true,
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    console.error("Error fetching invoices:", error);
    
    // If table doesn't exist, return empty result instead of error
    if (error.code === '42P01') {
      const page = parseInt(req.nextUrl.searchParams.get("page") || "1");
      const limit = parseInt(req.nextUrl.searchParams.get("limit") || "10");
      return NextResponse.json({
        success: true,
        data: [],
        pagination: {
          page,
          limit,
          total: 0,
          totalPages: 0,
        },
      });
    }
    
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}
