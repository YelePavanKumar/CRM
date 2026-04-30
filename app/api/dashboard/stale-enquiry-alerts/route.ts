import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import pool from '../../../lib/db';

/**
 * GET /api/dashboard/stale-enquiry-alerts
 * Returns stale enquiry alerts for the logged-in user:
 * - If user is an employee: enquiries assigned to them not updated in 7+ days
 * - If user is a department HOD: stale enquiries in their department (for dashboard alert)
 */
export async function GET(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const employeeId = cookieStore.get('employee_id')?.value;

    if (!employeeId) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const empId = parseInt(employeeId, 10);
    if (isNaN(empId)) {
      return NextResponse.json({ success: false, error: 'Invalid session' }, { status: 401 });
    }

    const client = await pool.connect();
    try {
      // Get employee department and designation
      const empResult = await client.query<{
        department_id: number | null;
        department_name: string | null;
        employee_designation: string | null;
      }>(
        `SELECT e.department_id, d.department_name, e.employee_designation
         FROM crm_employee e
         LEFT JOIN crm_department d ON e.department_id = d.department_id
         WHERE e.employee_id = $1`,
        [empId]
      );

      const departmentId = empResult.rows[0]?.department_id ?? null;
      const departmentName = (empResult.rows[0]?.department_name || '').toLowerCase().trim();
      const designation = (empResult.rows[0]?.employee_designation || '').toLowerCase().trim();

      // Check if current user is HOD of their department (same mapping as check-stale-enquiries)
      const isHOD =
        (departmentName === 'application' && designation.includes('associate director')) ||
        (departmentId === 4 && designation.includes('director')) ||
        (departmentId === 1 && designation.includes('director')) ||
        (departmentId === 2 && (designation.includes('senior manager') && designation.includes('bd'))) ||
        (departmentId === 3 && designation.includes('business head')) ||
        ((departmentId === 5 || departmentId === 6) && (designation.includes('ceo') || designation.includes('managing director')));

      // Stale enquiries: not updated in 7+ days, assigned to active employee
      const staleResult = await client.query<{
        enquiry_id: number;
        enquiry_number: string;
        enquiry_name: string;
        enquiry_sales_stage: string | null;
        assigned_to_name: string;
        assigned_to_id: number;
        department_id: number;
        department_name: string;
        days_since_update: number;
        last_updated_date: string | null;
      }>(
        `
        SELECT 
          e.enquiry_id,
          e.enquiry_number,
          e.enquiry_name,
          e.enquiry_sales_stage,
          emp.employee_first_name || ' ' || emp.employee_last_name as assigned_to_name,
          emp.employee_id as assigned_to_id,
          emp.department_id,
          d.department_name,
          EXTRACT(DAY FROM (NOW() - e.enquiry_modified_on))::integer as days_since_update,
          e.enquiry_modified_on as last_updated_date
        FROM crm_enquiry e
        INNER JOIN crm_employee emp ON e.enquiry_assigned_to = emp.employee_id
        INNER JOIN crm_department d ON emp.department_id = d.department_id
        WHERE e.enquiry_assigned_to IS NOT NULL
          AND emp.employee_date_of_reliving IS NULL
          AND EXTRACT(DAY FROM (NOW() - e.enquiry_modified_on))::integer >= 7
        ORDER BY days_since_update DESC
        `
      );

      const allStale = staleResult.rows || [];

      // For dashboard: show alerts for this employee (their own) and if HOD, also show their department's
      const myAssigned = allStale.filter((r) => r.assigned_to_id === empId);
      const forHOD = isHOD && departmentId !== null ? allStale.filter((r) => r.department_id === departmentId) : [];

      // Dedupe: if user is both assigned and HOD, show unique enquiries (HOD view can include all dept, so prefer one list)
      const alertEnquiries = isHOD && departmentId !== null ? forHOD : myAssigned;
      const isHODView = isHOD && departmentId !== null && forHOD.length > 0;

      const alerts = alertEnquiries.map((r) => ({
        enquiry_id: r.enquiry_id,
        enquiry_number: r.enquiry_number,
        enquiry_name: r.enquiry_name,
        enquiry_sales_stage: r.enquiry_sales_stage,
        assigned_to_name: r.assigned_to_name,
        assigned_to_id: r.assigned_to_id,
        department_name: r.department_name,
        days_since_update: r.days_since_update,
        last_updated_date: r.last_updated_date,
        is_assigned_to_me: r.assigned_to_id === empId,
      }));

      return NextResponse.json({
        success: true,
        alerts,
        count: alerts.length,
        is_hod_view: isHODView,
        department_name: isHODView ? alertEnquiries[0]?.department_name : null,
      });
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error('Error fetching stale enquiry alerts:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch alerts' },
      { status: 500 }
    );
  }
}
