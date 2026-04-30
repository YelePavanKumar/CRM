//app/api/customerorder/list/route.ts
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

    // Build WHERE clause
    let whereConditions = [];
    let queryParams: any[] = [];
    let paramIndex = 1;

    if (search) {
      whereConditions.push(`(
        co.customerorder_num LIKE $${paramIndex} OR 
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
      whereConditions.push(`co.customerorder_status = $${paramIndex}`);
      queryParams.push(status);
      paramIndex += 1;
    }

    const whereClause = whereConditions.length > 0 
      ? `WHERE ${whereConditions.join(" AND ")}` 
      : "";

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM crm_customerorder co
      LEFT JOIN crm_customer c ON co.customer_id = c.customer_id
      LEFT JOIN crm_organization_info o ON co.organization_id = o.organization_id
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = countResult.rows[0]?.total || 0;

    // Get paginated data
    const limitParamIndex = paramIndex;
    const offsetParamIndex = paramIndex + 1;
    
    const dataQuery = `
      SELECT 
        co.customerorder_id,
        co.customerorder_num,
        co.customerorder_date,
        co.customerorder_expected_delivery_date,
        co.customerorder_subtotal,
        co.customerorder_total_gst,
        co.customerorder_grand_total,
        co.customerorder_status,
     
        co.proposal_id,
        co.enquiry_id,
        c.customer_name,
        o.organization_company_name as organization_name,
        b.branch_short_name as branch_name,
        co.customerorder_created_on,
        co.customerorder_modified_on,
        (SELECT COUNT(*) FROM crm_customerorder_products cop 
         WHERE cop.customerorder_id = co.customerorder_id) as product_count
      FROM crm_customerorder co
      LEFT JOIN crm_customer c ON co.customer_id = c.customer_id
      LEFT JOIN crm_organization_info o ON co.organization_id = o.organization_id
      LEFT JOIN crm_branch b ON co.branch_id = b.branch_id
      ${whereClause}
      ORDER BY co.customerorder_created_on DESC
      LIMIT $${limitParamIndex} OFFSET $${offsetParamIndex}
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
    console.error("Error fetching customer orders:", error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}