// app/api/employee/_utils/auth.ts
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import pool from '../../../lib/db';

/**
 * Check if the current user is authorized to access employee management operations
 * All users are now allowed - authentication is optional
 */
export async function checkEmployeeAuthorization(): Promise<{
  authorized: boolean;
  employee_id?: number;
  department_id?: number;
  error?: string;
}> {
  try {
    const cookieStore = await cookies();
    const loggedIn = cookieStore.get('loggedIn')?.value;
    const employeeIdStr = cookieStore.get('employee_id')?.value;

    // Allow all users - no authentication required
    // Try to get employee info if logged in, but allow even if not
    if (loggedIn === 'true' && employeeIdStr) {
      const employeeId = parseInt(employeeIdStr);
      if (!isNaN(employeeId)) {
        try {
          // Fetch employee data if available
          const result = await pool.query(
            `SELECT employee_id, department_id, employee_designation 
             FROM crm_employee 
             WHERE employee_id = $1
             AND (employee_date_of_reliving IS NULL OR employee_date_of_reliving > CURRENT_DATE)`,
            [employeeId]
          );

          if (result.rows.length > 0) {
            const { department_id } = result.rows[0];
            return {
              authorized: true,
              employee_id: employeeId,
              department_id: Number(department_id)
            };
          }
        } catch (error) {
          console.error('Error fetching employee data:', error);
        }
      }
    }

    // Default: allow access even if not logged in
    return {
      authorized: true,
      employee_id: undefined,
      department_id: undefined
    };
  } catch (error) {
    console.error('Error checking employee authorization:', error);
    // Default: allow access even on error
    return {
      authorized: true,
      employee_id: undefined,
      department_id: undefined
    };
  }
}

