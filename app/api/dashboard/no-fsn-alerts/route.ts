import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import pool from '../../../lib/db';

const DAYS_THRESHOLD = 6;

/**
 * GET /api/dashboard/no-fsn-alerts
 * Returns alerts for enquiries created 6+ days ago with no FSN:
 * - If user is creator: enquiries they created without FSN
 * - If user is HOD: such enquiries in their department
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

      const isHOD =
        (departmentName === 'application' && designation.includes('associate director')) ||
        (departmentId === 4 && designation.includes('director')) ||
        (departmentId === 1 && designation.includes('director')) ||
        (departmentId === 2 && (designation.includes('senior manager') && designation.includes('bd'))) ||
        (departmentId === 3 && designation.includes('business head')) ||
        ((departmentId === 5 || departmentId === 6) && (designation.includes('ceo') || designation.includes('managing director')));

      const noFsnResult = await client.query<{
        enquiry_id: number;
        enquiry_number: string;
        enquiry_name: string;
        days_since_created: number;
        created_on: string | null;
        creator_employee_id: number;
        creator_name: string;
        department_id: number;
        department_name: string;
      }>(
        `
        SELECT 
          e.enquiry_id,
          e.enquiry_number,
          e.enquiry_name,
          EXTRACT(DAY FROM (NOW() - e.enquiry_created_on))::integer as days_since_created,
          e.enquiry_created_on as created_on,
          cr.employee_id as creator_employee_id,
          cr.employee_first_name || ' ' || cr.employee_last_name as creator_name,
          d.department_id,
          d.department_name
        FROM crm_enquiry e
        INNER JOIN crm_employee cr ON e.enquiry_created_by = cr.employee_id
        INNER JOIN crm_department d ON cr.department_id = d.department_id
        WHERE cr.employee_date_of_reliving IS NULL
          AND e.enquiry_created_by IS NOT NULL
          AND NOT EXISTS (SELECT 1 FROM crm_fsn f WHERE f.enquiry_id = e.enquiry_id)
          AND EXTRACT(DAY FROM (NOW() - e.enquiry_created_on))::integer >= $1
        ORDER BY days_since_created DESC
        `,
        [DAYS_THRESHOLD]
      );

      const allNoFsn = noFsnResult.rows || [];

      const myCreated = allNoFsn.filter((r) => r.creator_employee_id === empId);
      const forHOD = isHOD && departmentId !== null ? allNoFsn.filter((r) => r.department_id === departmentId) : [];

      const alertEnquiries = isHOD && departmentId !== null ? forHOD : myCreated;
      const isHODView = isHOD && departmentId !== null && forHOD.length > 0;

      const alerts = alertEnquiries.map((r) => ({
        enquiry_id: r.enquiry_id,
        enquiry_number: r.enquiry_number,
        enquiry_name: r.enquiry_name,
        days_since_created: r.days_since_created,
        created_on: r.created_on,
        creator_name: r.creator_name,
        creator_employee_id: r.creator_employee_id,
        department_name: r.department_name,
        is_created_by_me: r.creator_employee_id === empId,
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
    console.error('Error fetching no-FSN alerts:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to fetch alerts' },
      { status: 500 }
    );
  }
}
