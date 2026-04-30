// app/api/enquiry/viewemployee/[employeeName]/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from "../../../../lib/db";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ employeeName: string }> }
) {
  try {
    const { employeeName } = await params;
    
    if (!employeeName) {
      return NextResponse.json(
        { error: "Employee name is required" },
        { status: 400 }
      );
    }

    const decodedEmployeeName = decodeURIComponent(employeeName);
    console.log("Searching for employee:", decodedEmployeeName);

    // Normalize the search name: trim and replace multiple spaces with single space
    const normalizedSearchName = decodedEmployeeName.trim().replace(/\s+/g, ' ');
    
    const result = await pool.query(
      `
      SELECT 
        e.*,
        d.department_name
      FROM crm_employee e
      LEFT JOIN crm_department d ON d.department_id = e.department_id
      WHERE TRIM(CONCAT(COALESCE(e.employee_first_name, ''), ' ', COALESCE(e.employee_last_name, ''))) = $1
         OR LOWER(TRIM(CONCAT(COALESCE(e.employee_first_name, ''), ' ', COALESCE(e.employee_last_name, '')))) = LOWER($2)
         OR REPLACE(REPLACE(TRIM(CONCAT(COALESCE(e.employee_first_name, ''), ' ', COALESCE(e.employee_last_name, ''))), '  ', ' '), '  ', ' ') = $3
         OR LOWER(REPLACE(REPLACE(TRIM(CONCAT(COALESCE(e.employee_first_name, ''), ' ', COALESCE(e.employee_last_name, ''))), '  ', ' '), '  ', ' ')) = LOWER($4)
      `,
      [normalizedSearchName, normalizedSearchName, normalizedSearchName, normalizedSearchName]
    );

    if (!result.rows || result.rows.length === 0) {
      return NextResponse.json(
        { error: "Employee not found" },
        { status: 404 }
      );
    }

    const employee = result.rows[0];

    // Fetch assignments - need to match by employee_id instead of name
    const assignmentsResult = await pool.query(
      `
      SELECT 
        enquiry_id as crm_enquiry_id,
        enquiry_number as crm_enquiry_number,
        enquiry_name as crm_opportunity_name
      FROM crm_enquiry
      WHERE enquiry_assigned_to = $1
      `,
      [employee.employee_id]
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
