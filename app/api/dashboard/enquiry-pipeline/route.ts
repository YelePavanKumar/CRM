import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import pool from '../../../lib/db';

interface EnquiryPipelineRow {
  enquiry_id: number;
  enquiry_number: string;
  enquiry_name: string;
  enquiry_sales_stage: string | null;
  enquiry_probability: number | null;
  enquiry_amount: number | null;
  enquiry_expected_close_date: string | null;
  assigned_to_name: string | null;
  customer_name: string | null;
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

    // Access control rules:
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

    const result = await pool.query<EnquiryPipelineRow>(
      `
        SELECT 
          e.enquiry_id,
          e.enquiry_number,
          e.enquiry_name,
          COALESCE(NULLIF(TRIM(e.enquiry_sales_stage), ''), 'Not Set') AS enquiry_sales_stage,
          e.enquiry_probability,
          e.enquiry_amount,
          e.enquiry_expected_close_date,
          emp.employee_first_name || ' ' || emp.employee_last_name AS assigned_to_name,
          COALESCE(c.customer_name, e.enquiry_organization_name) AS customer_name,
          e.enquiry_created_by
        FROM crm_enquiry e
        LEFT JOIN crm_employee emp ON e.enquiry_assigned_to = emp.employee_id
        LEFT JOIN crm_customer c ON e.enquiry_customer_id = c.customer_id
        ${whereClause}
        ORDER BY 
          CASE 
            WHEN e.enquiry_sales_stage = 'Closed Won' THEN 1
            WHEN e.enquiry_sales_stage = 'Closed Lost' THEN 2
            WHEN e.enquiry_sales_stage IS NULL OR e.enquiry_sales_stage = '' THEN 3
            ELSE 4
          END,
          e.enquiry_expected_close_date ASC,
          e.enquiry_id DESC
      `,
      params
    );

    // Calculate total count for percentage calculation
    const totalCount = result.rows.length;

    const enquiries = result.rows.map((row) => ({
      enquiry_id: row.enquiry_id,
      enquiry_number: row.enquiry_number,
      enquiry_name: row.enquiry_name,
      sales_stage: row.enquiry_sales_stage ?? 'Not Set',
      probability: row.enquiry_probability ?? 0,
      amount: row.enquiry_amount ?? 0,
      expected_close_date: row.enquiry_expected_close_date,
      assigned_to: row.assigned_to_name,
      customer_name: row.customer_name,
    }));

    return NextResponse.json({
      success: true,
      scope: canViewAll ? 'all' : 'assigned_or_created',
      total_count: totalCount,
      enquiries: enquiries,
    });
  } catch (error) {
    console.error('Error fetching enquiry pipeline:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to fetch enquiry pipeline' },
      { status: 500 }
    );
  }
}

