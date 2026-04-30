import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import pool from '../../../lib/db';

interface Employee {
  employee_id: number;
  employee_number: string;
  employee_short_name: string;
  employee_email: string;
  employee_first_name: string;
  employee_last_name: string;
  employee_photo: string | null;
  employee_designation: string | null;
  employee_dob: string | null;
  department_id: number | null;
}

export async function GET(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const loggedIn = cookieStore.get('loggedIn')?.value;
    const employeeId = cookieStore.get('employee_id')?.value;

    // Check if user is logged in via cookies
    if (loggedIn !== 'true' || !employeeId) {
      return NextResponse.json(
        { message: 'Not authenticated' },
        { status: 401 }
      );
    }

    // Fetch employee data from database
    const result = await pool.query<Employee>(
      `SELECT employee_id, employee_number, employee_short_name, employee_email, 
              employee_first_name, employee_last_name, employee_photo, 
              employee_designation, employee_dob, department_id
       FROM crm_employee
       WHERE employee_id = $1`,
      [parseInt(employeeId)]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { message: 'Employee not found' },
        { status: 404 }
      );
    }

    const employee = result.rows[0];

    // Return employee data (excluding password)
    return NextResponse.json({
      success: true,
      employee: {
        employee_id: employee.employee_id,
        employee_number: employee.employee_number,
        employee_short_name: employee.employee_short_name,
        employee_email: employee.employee_email,
        employee_first_name: employee.employee_first_name,
        employee_last_name: employee.employee_last_name,
        employee_photo: employee.employee_photo,
        employee_designation: employee.employee_designation || null,
        employee_dob: employee.employee_dob || null,
        department_id: employee.department_id || null,
      }
    });
  } catch (error) {
    console.error('Session check error:', error);
    return NextResponse.json(
      { message: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

