// app/api/enquiry/reports/route.ts
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import pool from '../../../lib/db';

interface ReportFilters {
  fromDate?: string;
  toDate?: string;
  salesStage?: string;
  organization?: string;
  assignedTo?: string;
}

export async function POST(req: NextRequest) {
  const client = await pool.connect();
  
  try {
    // Get logged-in employee information
    const cookieStore = await cookies();
    const employeeIdStr = cookieStore.get('employee_id')?.value;
    
    let isAuthorizedUser = false;
    
    if (employeeIdStr) {
      const employeeId = parseInt(employeeIdStr);
      if (!isNaN(employeeId)) {
        // Get employee's designation and department
        const empResult = await client.query(`
          SELECT 
            e.employee_designation,
            e.employee_short_name,
            d.department_name
          FROM crm_employee e
          LEFT JOIN crm_department d ON e.department_id = d.department_id
          WHERE e.employee_id = $1
        `, [employeeId]);
        
        if (empResult.rows.length > 0) {
          const employee = empResult.rows[0];
          const designation = (employee.employee_designation || '').toLowerCase().trim();
          const shortName = (employee.employee_short_name || '').toLowerCase().trim();
          const departmentName = (employee.department_name || '').toLowerCase().trim();
          
          // Check if user is Business Head, Sham, Branch Head, Associate Director, or from HR department
          const isBusinessHead = designation === 'business head' || designation.includes('business head');
          const isSham = shortName === 'sham';
          const isBranchHead = designation === 'branch head' || designation.includes('branch head');
          const isAssociateDirector = designation === 'associate director' || designation.includes('associate director');
          const isHR = departmentName === 'hr' || departmentName === 'human resources';
          
          isAuthorizedUser = isBusinessHead || isSham || isBranchHead || isAssociateDirector || isHR;
        }
      }
    }
    
    let body: ReportFilters = {};
    try {
      body = await req.json();
    } catch (parseError) {
      // If body is empty or invalid, use empty object
      body = {};
    }
    
    const { fromDate, toDate, salesStage, organization, assignedTo } = body;

    const params: any[] = [];

    let query = `
      SELECT 
        e.enquiry_id,
        e.enquiry_number,
        e.enquiry_name,
        e.enquiry_contact_name,
        e.enquiry_type,
        e.enquiry_source,
        e.enquiry_organization_name,
        e.enquiry_customer_name,
        e.enquiry_amount,
        TO_CHAR(e.enquiry_expected_close_date, 'YYYY-MM-DD') as enquiry_expected_close_date,
        TO_CHAR(e.enquiry_close_date, 'YYYY-MM-DD') as enquiry_close_date,
        e.enquiry_sales_stage,
        e.enquiry_probability,
        TO_CHAR(e.enquiry_created_on, 'YYYY-MM-DD HH24:MI:SS') as enquiry_created_on,
        TO_CHAR(e.enquiry_modified_on, 'YYYY-MM-DD HH24:MI:SS') as enquiry_modified_on,
        e.enquiry_weighted_revenue,
        e.enquiry_security_deposit_required,
        e.enquiry_security_deposit_amount,
        e.enquiry_tender_fee_required,
        e.enquiry_tender_fee_amount,
        COALESCE(emp.employee_first_name || ' ' || emp.employee_last_name, 'Unassigned') as assigned_to_name,
        COALESCE(br.branch_short_name, '') as branch_name,
        (
          SELECT COUNT(*)::int FROM crm_enquiry_product ep WHERE ep.enquiry_id = e.enquiry_id
        ) AS products_count,
        (
          SELECT COUNT(*)::int FROM crm_enquiry_attachment att WHERE att.enquiry_id = e.enquiry_id
        ) AS attachments_count,
        (
          SELECT STRING_AGG(DISTINCT p.product_name, ' || ')
          FROM crm_enquiry_product ep
          JOIN crm_product p ON ep.product_id = p.product_id
          WHERE ep.enquiry_id = e.enquiry_id
        ) AS products_agg
      FROM crm_enquiry e
      LEFT JOIN crm_employee emp ON e.enquiry_assigned_to = emp.employee_id
      LEFT JOIN crm_branch br ON e.enquiry_branch_id = br.branch_id
      LEFT JOIN crm_employee creator ON e.enquiry_created_by = creator.employee_id
      LEFT JOIN crm_department creator_dept ON creator.department_id = creator_dept.department_id
      WHERE 1=1
    `;

    // If user is not authorized, filter out enquiries created by Business Head, Sham, Branch Head, Associate Director, or HR
    if (!isAuthorizedUser) {
      query += `
        AND NOT (
          (LOWER(creator.employee_designation) = 'business head' OR LOWER(creator.employee_designation) LIKE '%business head%')
          OR LOWER(creator.employee_short_name) = 'sham'
          OR (LOWER(creator.employee_designation) = 'branch head' OR LOWER(creator.employee_designation) LIKE '%branch head%')
          OR (LOWER(creator.employee_designation) = 'associate director' OR LOWER(creator.employee_designation) LIKE '%associate director%')
          OR (LOWER(creator_dept.department_name) = 'hr' OR LOWER(creator_dept.department_name) = 'human resources')
        )
      `;
    }

    // Apply filters with dynamic parameter numbering
    let paramIndex = 1;
    if (fromDate) {
      query += ` AND DATE(e.enquiry_created_on) >= $${paramIndex}`;
      params.push(fromDate);
      paramIndex++;
    }
    if (toDate) {
      query += ` AND DATE(e.enquiry_created_on) <= $${paramIndex}`;
      params.push(toDate);
      paramIndex++;
    }
    if (salesStage) {
      query += ` AND e.enquiry_sales_stage = $${paramIndex}`;
      params.push(salesStage);
      paramIndex++;
    }
    if (organization) {
      query += ` AND e.enquiry_organization_name LIKE $${paramIndex}`;
      params.push(`%${organization}%`);
      paramIndex++;
    }
    if (assignedTo) {
      query += ` AND e.enquiry_assigned_to = $${paramIndex}`;
      params.push(Number(assignedTo));
      paramIndex++;
    }

    // Order by
    query += `
      ORDER BY e.enquiry_created_on ASC, e.enquiry_id ASC
    `;

    console.log("Executing query:", query);
    console.log("Query params:", params);
    
    const result = await client.query(query, params);
    const rows = result.rows;
    
    console.log("Query executed successfully, rows:", rows.length);

    // Format the data with proper type conversion and fallbacks
    const formattedRows = rows.map(row => ({
      ...row,
      enquiry_amount: Number(row.enquiry_amount) || 0,
      enquiry_weighted_revenue: Number(row.enquiry_weighted_revenue) || 0,
      enquiry_probability: Number(row.enquiry_probability) || 0,
      enquiry_security_deposit_amount: Number(row.enquiry_security_deposit_amount) || 0,
      enquiry_tender_fee_amount: Number(row.enquiry_tender_fee_amount) || 0,
      enquiry_contact_name: row.enquiry_contact_name || '',
      enquiry_organization_name: row.enquiry_organization_name || '',
      enquiry_customer_name: row.enquiry_customer_name || '',
      enquiry_sales_stage: row.enquiry_sales_stage || '',
      assigned_to_name: row.assigned_to_name || 'Unassigned',
      branch_name: row.branch_name || '',
      enquiry_expected_close_date: row.enquiry_expected_close_date || '',
      enquiry_close_date: row.enquiry_close_date || '',
      enquiry_created_on: row.enquiry_created_on || '',
      enquiry_modified_on: row.enquiry_modified_on || '',
      products_count: Number(row.products_count) || 0,
      attachments_count: Number(row.attachments_count) || 0,
      products_agg: row.products_agg || ''
    }));

    return NextResponse.json(formattedRows);
    
  } catch (error) {
    console.error("Enquiry Reports API Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const errorStack = error instanceof Error ? error.stack : undefined;
    
    console.error("Error details:", {
      message: errorMessage,
      stack: errorStack
    });
    
    return NextResponse.json(
      { 
        error: "Failed to fetch enquiry reports",
        details: errorMessage,
        stack: process.env.NODE_ENV === 'development' ? errorStack : undefined
      }, 
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
