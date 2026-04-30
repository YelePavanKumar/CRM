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
    let isAssociateDirector = false;
    if (departmentName && departmentName.toLowerCase() === 'application' &&
        designation && designation.toLowerCase() === 'associate director') {
      isAssociateDirector = true;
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

    // Check if user has access to unassigned FSNs
    const normalizedDesignation = (designation || '').toLowerCase().trim();
    const normalizedDeptName = (departmentName || '').toLowerCase().trim();
    
    const isHOD = normalizedDesignation === 'manager';
    const isHR = departmentId === 2;
    // Top Management: department 5, or department 6 (but not Associate Directors in Application)
    const isTopManagement = (departmentId === 5 || departmentId === 6) && !isAssociateDirector;
    const isRDManager = departmentId === 4 && normalizedDesignation === 'manager';
    const isRDDirector = departmentId === 4 && normalizedDesignation === 'director';
    const isSoftwareDevManager = departmentId === 1 && normalizedDesignation === 'manager';
    const isSoftwareDevDirector = departmentId === 1 && normalizedDesignation === 'director';
    
    const hasAccess = isHOD || isHR || isTopManagement || 
                      isRDManager || isRDDirector || isSoftwareDevManager || 
                      isSoftwareDevDirector || isAssociateDirector;

    if (!hasAccess) {
      return NextResponse.json({
        success: true,
        count: 0
      });
    }

    // Build query to count unassigned FSNs
    let whereConditions: string[] = ['fp.fsn_product_assign_to IS NULL'];
    const queryParams: any[] = [];
    
    // Only HR and Top Management (who are NOT Associate Directors) see all departments
    // All other users (HODs, Managers, Directors, R&D, Software Dev, Associate Directors) see only their department
    const isAdmin = isHR || isTopManagement;
    
    if (!isAdmin && actualDepartmentId !== null) {
      whereConditions.push('fp.fsn_department_id = $1');
      queryParams.push(actualDepartmentId);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}`  : '';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as count
      FROM crm_fsn_product fp
      INNER JOIN crm_fsn f ON fp.fsn_id = f.fsn_id
      ${whereClause}
    `;
    
    const countResult = queryParams.length > 0 
      ? await pool.query(countQuery, queryParams)
      : await pool.query(countQuery);
    const count = countResult.rows[0]?.count || 0;

    return NextResponse.json({
      success: true,
      count: Number(count)
    });

  } catch (error) {
    console.error('Error fetching unassigned FSN notification count:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch unassigned FSN notification count',
      count: 0
    }, { status: 500 });
  }
}

