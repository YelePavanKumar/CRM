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
        { success: false, message: 'Unauthorized access', count: 0 },
        { status: 401 }
      );
    }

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
        if (employeeResult.rows.length > 0) {
          if (employeeResult.rows[0].department_id) {
            const deptId = Number(employeeResult.rows[0].department_id);
            if (!isNaN(deptId) && deptId > 0) {
              departmentId = deptId;
            }
          }
          departmentName = employeeResult.rows[0].department_name || null;
          designation = employeeResult.rows[0].employee_designation || null;
        }
      }
    } catch (error) {
      console.error('Error fetching employee department:', error);
    }

    // Handle special case: Associate Director in Application department
    let actualDepartmentId = departmentId;
    if (departmentName && departmentName.toLowerCase() === 'application' && 
        designation && designation.toLowerCase() === 'associate director') {
      try {
        const appDeptResult = await pool.query(
          `SELECT department_id FROM crm_department WHERE LOWER(department_name) = 'application' LIMIT 1`
        );
        if (appDeptResult.rows.length > 0 && appDeptResult.rows[0].department_id) {
          actualDepartmentId = Number(appDeptResult.rows[0].department_id);
        }
      } catch (error) {
        console.error('Error fetching Application department ID:', error);
      }
    }

    // Build where conditions - count only FSNs waiting for tech approval (not already approved)
    let whereConditions: string[] = [];
    
    if (actualDepartmentId !== null) {
      // Count only FSNs waiting for tech approval in the user's department
      whereConditions.push(`(
        cf.fsn_flag_status = 1 AND EXISTS (
          SELECT 1 FROM crm_fsn_product fp_waiting
          WHERE fp_waiting.fsn_id = cf.fsn_id
            AND fp_waiting.fsn_status = 'waiting for Tech Approval'
            AND fp_waiting.fsn_department_id = ${actualDepartmentId}
        )
      )`);
    } else {
      // If no department, count all waiting for tech approval (fallback)
      whereConditions.push(`(
        cf.fsn_flag_status = 1 AND EXISTS (
          SELECT 1 FROM crm_fsn_product fp_waiting
          WHERE fp_waiting.fsn_id = cf.fsn_id
            AND fp_waiting.fsn_status = 'waiting for Tech Approval'
        )
      )`);
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Get total count
    const countQuery = `
      SELECT COUNT(DISTINCT cf.fsn_id) as count
      FROM crm_fsn cf
      LEFT JOIN crm_enquiry ce ON cf.enquiry_id = ce.enquiry_id
      ${whereClause}
    `;
    
    const countResult = await pool.query(countQuery);
    const count = countResult.rows[0]?.count || 0;

    return NextResponse.json({
      success: true,
      count: Number(count)
    });

  } catch (error) {
    console.error('Error fetching technical approval FSN count:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch technical approval FSN count',
      count: 0
    }, { status: 500 });
  }
}

