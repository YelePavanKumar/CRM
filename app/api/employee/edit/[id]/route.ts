import { NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import { checkEmployeeAuthorization } from '../../_utils/auth';

export async function GET(
  req: Request, 
  context: { params: Promise<{ id: string }> }
) {
  // Check authorization
  const authCheck = await checkEmployeeAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      { success: false, message: authCheck.error || "Unauthorized access" },
      { status: authCheck.error === 'Not authenticated' ? 401 : 403 }
    );
  }

  try {
    // Await the params object
    const { id } = await context.params;

    // Query the employee by employee_number using pool
    const result = await pool.query(
      'SELECT * FROM crm_employee WHERE employee_number = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Employee not found' }, 
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      employee: result.rows[0],
    });
  } catch (error) {
    console.error('Error fetching employee:', error);
    return NextResponse.json(
      { success: false, message: 'Database error', error: String(error) }, 
      { status: 500 }
    );
  }
}