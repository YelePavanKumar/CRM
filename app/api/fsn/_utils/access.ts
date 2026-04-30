import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import pool from '../../../lib/db';


interface EmployeeDepartmentRow {
  employee_id: number;
  department_id: number | null;
  department_name: string | null;
}

const RESTRICTED_DEPARTMENT_IDS = new Set([1, 4]);
const RESTRICTED_DEPARTMENT_PATTERNS = [
  'software development',
  'software-development',
  'r&d',
  'research & development',
  'research and development',
];

const normalize = (value: string | null | undefined) => {
  if (!value) return '';
  return value.trim().toLowerCase();
};

export type FsnAccessCheck =
  | { allowed: true; employeeId: number; departmentName: string | null }
  | { allowed: false; response: NextResponse };

export async function ensureFsnAccess(): Promise<FsnAccessCheck> {
  const cookieStore = await cookies();
  const employeeIdCookie = cookieStore.get('employee_id')?.value;

  if (!employeeIdCookie) {
    return {
      allowed: false,
      response: NextResponse.json(
        { success: false, message: 'Unauthorized access' },
        { status: 401 }
      ),
    };
  }

  const employeeId = Number(employeeIdCookie);
  if (!employeeId || Number.isNaN(employeeId)) {
    return {
      allowed: false,
      response: NextResponse.json(
        { success: false, message: 'Unauthorized access' },
        { status: 401 }
      ),
    };
  }

  try {
    const result = await pool.query<EmployeeDepartmentRow>(
      `SELECT e.employee_id, e.department_id, d.department_name
       FROM crm_employee e
       LEFT JOIN crm_department d ON e.department_id = d.department_id
       WHERE e.employee_id = $1`,
      [employeeId]
    );

    if (!result.rows || result.rows.length === 0) {
      return {
        allowed: false,
        response: NextResponse.json(
          { success: false, message: 'Unauthorized access' },
          { status: 401 }
        ),
      };
    }

    const departmentId = result.rows[0].department_id ?? undefined;
    const departmentName = normalize(result.rows[0].department_name);

    if (
      (departmentId && RESTRICTED_DEPARTMENT_IDS.has(departmentId)) ||
      (departmentName &&
        RESTRICTED_DEPARTMENT_PATTERNS.some((pattern) => departmentName.includes(pattern)))
    ) {
      return {
        allowed: false,
        response: NextResponse.json(
          { success: false, message: 'Unauthorized access' },
          { status: 403 }
        ),
      };
    }

    return {
      allowed: true,
      employeeId,
      departmentName: result.rows[0].department_name,
    };
  } catch (error) {
    console.error('Error fetching employee info for FSN access:', error);
    return {
      allowed: false,
      response: NextResponse.json(
        { success: false, message: 'Internal server error' },
        { status: 500 }
      ),
    };
  }
}

