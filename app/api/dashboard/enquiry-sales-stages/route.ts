import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import pool from '../../../lib/db';

interface StageRow {
  stage: string | null;
  total: number;
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const employeeId = cookieStore.get('employee_id')?.value;

    if (!employeeId) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized access' },
        { status: 401 }
      );
    }

    const employeeResult = await pool.query<{
      employee_id: number;
      department_id: number | null;
      employee_designation: string | null;
      department_name: string | null;
    }>(
      `
        SELECT 
          e.employee_id,
          e.department_id,
          e.employee_designation,
          d.department_name
        FROM crm_employee e
        LEFT JOIN crm_department d ON e.department_id = d.department_id
        WHERE e.employee_id = $1
        LIMIT 1
      `,
      [employeeId]
    );

    if (!employeeResult.rows.length) {
      return NextResponse.json(
        { success: false, message: 'Employee not found' },
        { status: 404 }
      );
    }

    const employee = employeeResult.rows[0];
    const departmentId = (employee.department_id ?? null) as number | null;
    const designation = String(employee.employee_designation ?? '').trim().toLowerCase();
    const departmentName = String(employee.department_name ?? '').trim().toLowerCase();

    // Access control rules (same as enquiry-pipeline):
    // 1. Top Management (department 5 or 6) - see all
    // 2. Marketing department (department 3) - only "Branch Head" or "Business Head" see all
    // 3. HR department (department 2) - only specific designations see all (ISR, Senior ISR, Senior Manager - BD)
    // 4. Others (including Marketing Manager) - see only assigned enquiries OR enquiries they created
    
    const isTopManagement = departmentId === 5 || departmentId === 6;
    const isMarketing = departmentId === 3;
    const isBranchHead = isMarketing && (designation === 'branch head' || designation.includes('branch head'));
    const isBusinessHead = designation === 'business head' || designation.includes('business head');
    const isHR = departmentId === 2;
    const isSeniorISR = isHR && (designation === 'senior - isr' || (designation.includes('senior') && designation.includes('isr')));
    const isSeniorManagerBD = isHR && (designation.includes('senior manager') && designation.includes('bd'));
    
    // Can view all enquiries if: Top Management, Marketing Branch Head/Business Head, or HR with specific designations
    const canViewAll = isTopManagement || isBranchHead || isBusinessHead || isSeniorISR || isSeniorManagerBD;

    const whereClauses: string[] = [];
    const params: Array<string | number> = [];

    if (!canViewAll) {
      // Others see only enquiries assigned to them OR enquiries they created
      whereClauses.push('(e.enquiry_assigned_to = $1 OR e.enquiry_created_by = $2)');
      params.push(employeeId, employeeId);
    }
    // If canViewAll, no WHERE clause needed - show all enquiries

    const whereClause = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const result = await pool.query<StageRow>(
      `
        SELECT 
          COALESCE(NULLIF(TRIM(e.enquiry_sales_stage), ''), 'Not Set') AS stage,
          COUNT(*) AS total
        FROM crm_enquiry e
        ${whereClause}
        GROUP BY stage
        ORDER BY total DESC
      `,
      params
    );

    return NextResponse.json({
      success: true,
      scope: canViewAll ? 'all' : 'assigned',
      stages: result.rows.map((row) => ({
        stage: row.stage ?? 'Not Set',
        count: Number(row.total) || 0,
      })),
    });
  } catch (error) {
    console.error('Error fetching enquiry sales stages summary:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to fetch enquiry sales stages summary' },
      { status: 500 }
    );
  }
}


