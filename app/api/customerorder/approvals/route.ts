// app/api/customerorder/approvals/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from "../../../lib/db";

// GET - Fetch pending approvals for Business Head/Sales Manager
export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const employeeId = parseInt(searchParams.get("employee_id") || "0");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";

    if (!employeeId) {
      return NextResponse.json(
        { success: false, message: "Employee ID is required" },
        { status: 400 }
      );
    }

    // Verify employee is Business Head, Sales Manager, Top Management, HR, or Branch Head in Marketing
    const { rows: employeeRows } = await pool.query(
      `SELECT e.employee_designation, e.department_id, d.department_name 
       FROM crm_employee e
       LEFT JOIN crm_department d ON e.department_id = d.department_id
       WHERE e.employee_id = $1
       AND (e.employee_date_of_reliving IS NULL OR e.employee_date_of_reliving > CURRENT_DATE)`,
      [employeeId]
    );

    if (employeeRows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Employee not found or inactive" },
        { status: 403 }
      );
    }

    const { employee_designation, department_id, department_name } = employeeRows[0];
    const designation = (employee_designation || "").toLowerCase().trim();
    const deptName = (department_name || "").toLowerCase().trim();
    const deptId = Number(department_id);
    
    const isSalesLeadership =
      designation === "business head" || designation === "sales manager";
    const isTopManagement = deptId === 5 || deptId === 6;
    const isHR = deptId === 2; // HR department
    const isBranchHeadInMarketing = (deptId === 3 || deptName.includes('marketing')) && 
                                   (designation.includes('branch head') || designation === 'branch head');

    if (!isSalesLeadership && !isTopManagement && !isHR && !isBranchHeadInMarketing) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Only Business Head, Sales Manager, Top Management, HR, or Branch Head in Marketing can access approvals" },
        { status: 403 }
      );
    }

    const offset = (page - 1) * limit;

    // Build WHERE clause - Show orders only after both technical and commercial reviews are submitted
    // Conditions:
    // 1. Order status must be 'pending' (from crm_customerorder.customerorder_status)
    // 2. Sales HOD approval must NOT exist yet (to avoid showing already approved orders)
    // 3. Technical review must be submitted or approved
    // 4. Commercial review must be submitted or approved
    let whereConditions = [
      `co.customerorder_status = 'pending'`,
      `NOT EXISTS (
        SELECT 1 FROM crm_customerorder_reviews r3 
        WHERE r3.customerorder_id = co.customerorder_id 
        AND r3.review_type = 'sales_hod_approval' 
        AND r3.review_status IN ('submitted', 'approved')
      )`,
      `EXISTS (
        SELECT 1 FROM crm_customerorder_reviews r1 
        WHERE r1.customerorder_id = co.customerorder_id 
        AND r1.review_type = 'technical' 
        AND r1.review_status IN ('submitted', 'approved')
      )`,
      `EXISTS (
        SELECT 1 FROM crm_customerorder_reviews r2 
        WHERE r2.customerorder_id = co.customerorder_id 
        AND r2.review_type = 'commercial' 
        AND r2.review_status IN ('submitted', 'approved')
      )`
    ];
    let queryParams: any[] = [];

    if (search) {
      const paramIndex = queryParams.length + 1;
      whereConditions.push(`(
        co.customerorder_num LIKE $${paramIndex} OR 
        c.customer_name LIKE $${paramIndex + 1} OR 
        c.customer_short_name LIKE $${paramIndex + 2} OR
        c.customer_contact_person LIKE $${paramIndex + 3}
      )`);
      const searchPattern = `%${search}%`;
      queryParams.push(searchPattern, searchPattern, searchPattern, searchPattern);
    }

    const whereClause = `WHERE ${whereConditions.join(" AND ")}`;

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM crm_customerorder co
      LEFT JOIN crm_customer c ON co.customer_id = c.customer_id
      LEFT JOIN crm_organization_info o ON co.organization_id = o.organization_id
      ${whereClause}
    `;

    const { rows: countRows } = await pool.query(countQuery, queryParams);
    const total = countRows[0]?.total || 0;

    // Get paginated data
    const limitParamIndex = queryParams.length + 1;
    const offsetParamIndex = queryParams.length + 2;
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
        c.customer_name,
        c.customer_short_name,
        c.customer_contact_person,
        b.branch_short_name as branch_name,
        co.customerorder_created_on,
        e.employee_first_name,
        e.employee_last_name,
        (SELECT COUNT(*) FROM crm_customerorder_products cop 
         WHERE cop.customerorder_id = co.customerorder_id) as product_count,
        (SELECT review_submitted_on FROM crm_customerorder_reviews 
         WHERE customerorder_id = co.customerorder_id AND review_type = 'technical' LIMIT 1) as technical_submitted_on,
        (SELECT review_submitted_on FROM crm_customerorder_reviews 
         WHERE customerorder_id = co.customerorder_id AND review_type = 'commercial' LIMIT 1) as commercial_submitted_on,
        (SELECT review_status FROM crm_customerorder_reviews 
         WHERE customerorder_id = co.customerorder_id AND review_type = 'technical' LIMIT 1) as technical_review_status,
        (SELECT review_status FROM crm_customerorder_reviews 
         WHERE customerorder_id = co.customerorder_id AND review_type = 'commercial' LIMIT 1) as commercial_review_status
      FROM crm_customerorder co
      LEFT JOIN crm_customer c ON co.customer_id = c.customer_id
      LEFT JOIN crm_organization_info o ON co.organization_id = o.organization_id
      LEFT JOIN crm_branch b ON co.branch_id = b.branch_id
      LEFT JOIN crm_employee e ON co.customerorder_created_by = e.employee_id
      ${whereClause}
      ORDER BY co.customerorder_created_on DESC
      LIMIT $${limitParamIndex} OFFSET $${offsetParamIndex}
    `;

    const { rows: data } = await pool.query(dataQuery, [...queryParams, limit, offset]);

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
    console.error("Error fetching pending approvals:", error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}

// POST - Approve order
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      customerorder_id,
      employee_id,
      action, // 'approve' or 'reject'
      comments,
    } = body;

    if (!customerorder_id || !employee_id || !action) {
      return NextResponse.json(
        { success: false, message: "Missing required fields" },
        { status: 400 }
      );
    }

    // Verify employee is Business Head, Sales Manager, Top Management, HR, or Branch Head in Marketing
    const { rows: employeeRows } = await pool.query(
      `SELECT e.employee_designation, e.department_id, d.department_name 
       FROM crm_employee e
       LEFT JOIN crm_department d ON e.department_id = d.department_id
       WHERE e.employee_id = $1 
       AND (e.employee_date_of_reliving IS NULL OR e.employee_date_of_reliving > CURRENT_DATE)`,
      [employee_id]
    );

    if (employeeRows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Employee not found or inactive" },
        { status: 403 }
      );
    }

    const { employee_designation, department_id, department_name } = employeeRows[0];
    const designation = (employee_designation || "").toLowerCase().trim();
    const deptName = (department_name || "").toLowerCase().trim();
    const deptId = Number(department_id);
    
    const isSalesLeadership =
      designation === "business head" || designation === "sales manager";
    const isTopManagement = deptId === 5 || deptId === 6;
    const isHR = deptId === 2; // HR department
    const isBranchHeadInMarketing = (deptId === 3 || deptName.includes('marketing')) && 
                                   (designation.includes('branch head') || designation === 'branch head');

    if (!isSalesLeadership && !isTopManagement && !isHR && !isBranchHeadInMarketing) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Only Business Head, Sales Manager, Top Management, HR, or Branch Head in Marketing can approve orders" },
        { status: 403 }
      );
    }

    // Check if order is ready for approval
    const { rows: orderStatus } = await pool.query(
      `SELECT 
        co.customerorder_id,
        co.customerorder_status,
        COUNT(CASE WHEN r.review_type = 'technical' AND r.review_status IN ('submitted', 'approved') THEN 1 END) as technical_submitted,
        COUNT(CASE WHEN r.review_type = 'commercial' AND r.review_status IN ('submitted', 'approved') THEN 1 END) as commercial_submitted
      FROM crm_customerorder co
      LEFT JOIN crm_customerorder_reviews r ON r.customerorder_id = co.customerorder_id
      WHERE co.customerorder_id = $1
      GROUP BY co.customerorder_id`,
      [customerorder_id]
    );

    if (orderStatus.length === 0) {
      return NextResponse.json(
        { success: false, message: "Order not found" },
        { status: 404 }
      );
    }

    const status = orderStatus[0];
    // Check if reviews are completed (optional validation - can approve even if reviews not done)
    // You can remove this check if Business Head/Sales Manager should be able to approve any pending order
    const technicalCompleted = status.technical_submitted >= 1;
    const commercialCompleted = status.commercial_submitted >= 1;
    
    // Optional: Show warning but allow approval if reviews are not complete
    // For now, allow approval of any pending order

    if (action === "approve") {
      // Record the approval
      await pool.query(
        `INSERT INTO crm_customerorder_reviews (customerorder_id, review_type, review_status, review_submitted_by)
         VALUES ($1, 'sales_hod_approval', 'approved', $2)
         ON CONFLICT (customerorder_id, review_type) 
         DO UPDATE SET review_status = 'approved', review_submitted_on = CURRENT_TIMESTAMP, review_submitted_by = $3`,
        [customerorder_id, employee_id, employee_id]
      );

      // Update order status to approved
      await pool.query(
        `UPDATE crm_customerorder 
         SET customerorder_status = 'approved',
             customerorder_modified_on = NOW(),
             customerorder_modified_by = $1
         WHERE customerorder_id = $2`,
        [employee_id, customerorder_id]
      );

      return NextResponse.json({
        success: true,
        message: "Order approved successfully",
      });
    } else if (action === "reject") {
      // Could add rejection logic here if needed
      return NextResponse.json({
        success: false,
        message: "Rejection not implemented yet",
      });
    }

    return NextResponse.json(
      { success: false, message: "Invalid action" },
      { status: 400 }
    );
  } catch (error: any) {
    console.error("Error processing approval:", error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}

