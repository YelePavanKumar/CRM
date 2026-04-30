import { NextResponse } from "next/server";
import pool from "../../../lib/db";
import { checkEmployeeAuthorization } from "../_utils/auth";

interface Employee {
  employee_id: number;
  employee_number: string;
  employee_first_name: string;
  employee_last_name: string;
  employee_email: string;
  employee_designation: string;
  department_name: string | null;
}

export async function GET() {
  // Check authorization
  const authCheck = await checkEmployeeAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      { message: authCheck.error || "Unauthorized access" },
      { status: authCheck.error === 'Not authenticated' ? 401 : 403 }
    );
  }

  try {
    // PostgreSQL doesn't use stored procedures the same way, use direct query
    const result = await pool.query<Employee>(
      `SELECT 
        e.employee_id,
        e.employee_number,
        e.employee_first_name,
        e.employee_last_name,
        e.employee_email,
        e.employee_designation,
        d.department_name
       FROM crm_employee e
       LEFT JOIN crm_department d ON e.department_id = d.department_id
       ORDER BY e.employee_first_name, e.employee_last_name`
    );

    return NextResponse.json({ employees: result.rows });
  } catch (error) {
    console.error("DB Error:", error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
