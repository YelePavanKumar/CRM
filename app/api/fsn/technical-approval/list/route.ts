import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import { cookies } from 'next/headers';

export async function GET(request: NextRequest) {
  try {
    // Check if user is authenticated
    const cookieStore = await cookies();
    const employeeIdCookie = cookieStore.get('employee_id')?.value;

    if (!employeeIdCookie) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized access' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    // Get query parameters
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const search = searchParams.get('search') || '';

    const offset = (page - 1) * limit;

    // Get employee's department_id and designation for filtering
    let departmentId: number | null = null;
    let departmentName: string | null = null;
    let designation: string | null = null;
    try {
      const employeeId = parseInt(employeeIdCookie);
      if (!isNaN(employeeId)) {
        const employeeResult = await pool.query(
          `SELECT e.department_id, d.department_name, e.employee_designation
           FROM crm_employee e
           LEFT JOIN crm_department d ON e.department_id = d.department_id
           WHERE e.employee_id = $1
           AND (e.employee_date_of_reliving IS NULL OR e.employee_date_of_reliving > CURRENT_DATE)`,
          [employeeId]
        );
        const employeeRows = employeeResult.rows;
        if (employeeRows.length > 0) {
          if (employeeRows[0].department_id) {
            const deptId = Number(employeeRows[0].department_id);
            // Validate it's a valid number before using
            if (!isNaN(deptId) && deptId > 0) {
              departmentId = deptId;
            }
          }
          departmentName = employeeRows[0].department_name || null;
          designation = employeeRows[0].employee_designation || null;
        }
      }
    } catch (error) {
      console.error('Error fetching employee department:', error);
    }

    // Handle special case: Associate Director in Application department
    // They might have department_id = 6 (Top Management) but should see Application department products
    let actualDepartmentId = departmentId;
    if (departmentName && departmentName.toLowerCase() === 'application' && 
        designation && designation.toLowerCase() === 'associate director') {
      // Get Application department ID
      try {
        const appDeptResult = await pool.query(
          `SELECT department_id FROM crm_department WHERE LOWER(department_name) = 'application' LIMIT 1`
        );
        const appDeptRows = appDeptResult.rows;
        if (appDeptRows.length > 0 && appDeptRows[0].department_id) {
          actualDepartmentId = Number(appDeptRows[0].department_id);
        }
      } catch (error) {
        console.error('Error fetching Application department ID:', error);
      }
    }

    // Build department filter condition for product subqueries
    const departmentFilter = actualDepartmentId !== null ? `AND cfp.fsn_department_id = ${actualDepartmentId}`  : '';

    // Build where conditions - show FSNs that are:
    // 1. Waiting for tech approval (fsn_flag_status = 1 AND products with status 'waiting for Tech Approval' in user's department)
    // 2. Technical approved (fsn_flag_status = 4) - but only if they have products in user's department
    let whereConditions: string[] = [];
    
    if (actualDepartmentId !== null) {
      // Filter FSNs to only show those with products in the user's department
      whereConditions.push(`(
        (cf.fsn_flag_status = 1 AND EXISTS (
          SELECT 1 FROM crm_fsn_product fp_waiting
          WHERE fp_waiting.fsn_id = cf.fsn_id
            AND fp_waiting.fsn_status = 'waiting for Tech Approval'
            AND fp_waiting.fsn_department_id = ${actualDepartmentId}
        ))
        OR
        (cf.fsn_flag_status = 4 AND EXISTS (
          SELECT 1 FROM crm_fsn_product fp_approved
          WHERE fp_approved.fsn_id = cf.fsn_id
            AND fp_approved.fsn_department_id = ${actualDepartmentId}
        ))
      )`);
    } else {
      // If no department, show all (fallback)
      whereConditions.push(`(
        (cf.fsn_flag_status = 1 AND EXISTS (
          SELECT 1 FROM crm_fsn_product fp_waiting
          WHERE fp_waiting.fsn_id = cf.fsn_id
            AND fp_waiting.fsn_status = 'waiting for Tech Approval'
        ))
        OR
        cf.fsn_flag_status = 4
      )`);
    }
    
    let queryParams: any[] = [];
    let paramIndex = 1;

    if (search) {
      whereConditions.push(`(
        cf.fsn_num LIKE $${paramIndex} OR
        ce.enquiry_number LIKE $${paramIndex + 1} OR
        cf.fsn_organization_name LIKE $${paramIndex + 2} OR
        cf.fsn_contact_name LIKE $${paramIndex + 3}
      )`);
      queryParams.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
      paramIndex += 4;
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM crm_fsn cf
      LEFT JOIN crm_enquiry ce ON cf.enquiry_id = ce.enquiry_id
      ${whereClause}
    `;
    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0].total);

    // Get FSN records with product names
    const limitParam = `$${paramIndex}`;
    const offsetParam = `$${paramIndex + 1}`;
    const recordsQuery = `
      SELECT 
        cf.fsn_id,
        cf.enquiry_id AS fsn_enquiry_id,
        ce.enquiry_number AS crm_enquiry_number,
        cf.enquiry_date AS fsn_enquiry_date,
        cf.fsn_num,
        cf.fsn_date,
        cf.fsn_organization_name,
        cf.fsn_contact_name,
        cf.fsn_target_date,
        cf.fsn_required_delivery_schedules,
        cf.fsn_test_procedures,
        cf.fsn_created_on AS created_on,
        cf.fsn_modified_on AS modified_on,
        CASE
          -- Technical approved: flag_status = 4 (set when technical HOD approves)
          -- This MUST be checked FIRST before any product status checks
          WHEN cf.fsn_flag_status = 4 THEN 'technical approved'
          -- Waiting for tech approval: flag_status = 1 AND products have 'waiting for Tech Approval'
          WHEN cf.fsn_flag_status = 1 AND EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = cf.fsn_id
              AND fp_stage.fsn_status = 'waiting for Tech Approval'
              ${actualDepartmentId !== null ? `AND fp_stage.fsn_department_id = ${actualDepartmentId}` : ''}
          ) THEN 'waiting for tech approval'
          -- Default fallback
          ELSE 'submitted to technical'
        END AS status,
        cf.fsn_flag_status,
        (
          SELECT COUNT(*) 
          FROM crm_fsn_product cfp
          WHERE cfp.fsn_id = cf.fsn_id
          ${departmentFilter}
        ) AS products_count,
        (
          SELECT STRING_AGG(p.product_name, ', ' ORDER BY p.product_name)
          FROM crm_fsn_product cfp
          LEFT JOIN crm_product p ON p.product_id = cfp.product_id
          WHERE cfp.fsn_id = cf.fsn_id
          ${departmentFilter}
        ) AS product_names
      FROM crm_fsn cf
      LEFT JOIN crm_enquiry ce ON cf.enquiry_id = ce.enquiry_id
      ${whereClause}
      ORDER BY cf.fsn_created_on DESC
      LIMIT ${limitParam} OFFSET ${offsetParam}
    `;

    const finalParams = [...queryParams, limit, offset];
    const recordsResult = await pool.query(recordsQuery, finalParams);
    const rows = recordsResult.rows;

    return NextResponse.json({
      success: true,
      data: rows,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching technical approval FSN records:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch technical approval FSN records'
      },
      { status: 500 }
    );
  }
}

