import { NextResponse } from "next/server";
import pool from "../../../../lib/db";

interface Employee {
  employee_id: number;
  employee_number: string;
  employee_short_name: string;
  employee_email: string;
  employee_first_name: string;
  employee_last_name: string;
  employee_dob: string | null;
  employee_photo: string | null;
  employee_designation: string | null;
  department_id: number | null;
  department_name: string | null;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ employeeNumber: string }> }
) {
  try {
    const { employeeNumber } = await params;
    const result = await pool.query<Employee>(
      `SELECT 
        e.employee_id, 
        e.employee_number, 
        e.employee_short_name, 
        e.employee_email, 
        e.employee_first_name, 
        e.employee_last_name, 
        e.employee_dob, 
        e.employee_photo, 
        e.employee_designation, 
        e.department_id,
        d.department_name
       FROM crm_employee e
       LEFT JOIN crm_department d ON d.department_id = e.department_id
       WHERE e.employee_number = $1 LIMIT 1`,
      [employeeNumber]
    );

    if (!result.rows || result.rows.length === 0) {
      return NextResponse.json({ message: "Employee not found" }, { status: 404 });
    }

    const e = result.rows[0];
    return NextResponse.json({
      employee: {
        employee_id: e.employee_id,
        employee_number: e.employee_number,
        employee_short_name: e.employee_short_name,
        employee_email: e.employee_email,
        employee_first_name: e.employee_first_name,
        employee_last_name: e.employee_last_name,
        employee_dob: e.employee_dob,
        employee_photo: e.employee_photo,
        employee_designation: e.employee_designation || null,
        department_id: e.department_id || null,
        department_name: e.department_name || null,
      },
    });
  } catch (err) {
    console.error("Error fetching employee by number:", err);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}


