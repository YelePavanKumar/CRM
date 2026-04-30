// app/api/enquiry/viewemployee/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from "../../../lib/db";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const employeeName = searchParams.get('name');
    
    if (!employeeName) {
      return NextResponse.json(
        { error: "Employee name is required" },
        { status: 400 }
      );
    }

    const decodedEmployeeName = decodeURIComponent(employeeName);
    console.log("Searching for employee:", decodedEmployeeName);

    // Build full name for search (first name + last name)
    const result = await pool.query(
      `
      SELECT 
        e.*,
        d.department_name
      FROM crm_employee e
      LEFT JOIN crm_department d ON d.department_id = e.department_id
      WHERE TRIM(CONCAT(COALESCE(e.employee_first_name, ''), ' ', COALESCE(e.employee_last_name, ''))) = $1
         OR LOWER(TRIM(CONCAT(COALESCE(e.employee_first_name, ''), ' ', COALESCE(e.employee_last_name, '')))) = LOWER($2)
      `,
      [decodedEmployeeName, decodedEmployeeName]
    );

    if (!result.rows || result.rows.length === 0) {
      return NextResponse.json(
        { error: "Employee not found" },
        { status: 404 }
      );
    }

    const employee = result.rows[0];

    // Fetch assignments
    const assignmentsResult = await pool.query(
      `
      SELECT 
        crm_enquiry_id,
        crm_enquiry_number,
        crm_opportunity_name
      FROM crm_enquiry
      WHERE assigned_to = $1 OR LOWER(assigned_to) = LOWER($2)
      `,
      [decodedEmployeeName, decodedEmployeeName]
    );

    const assignments = assignmentsResult.rows || [];

    return NextResponse.json({ employee, assignments });
  } catch (error) {
    console.error("Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}