import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import pool from "../../../lib/db";

export async function GET() {
  try {
    // Get logged-in employee information
    const cookieStore = await cookies();
    const employeeIdStr = cookieStore.get('employee_id')?.value;
    
    let isAuthorizedUser = false;
    
    if (employeeIdStr) {
      const employeeId = parseInt(employeeIdStr);
      if (!isNaN(employeeId)) {
        // Get employee's designation and department
        const empResult = await pool.query(`
          SELECT 
            e.employee_designation,
            e.employee_short_name,
            d.department_name
          FROM crm_employee e
          LEFT JOIN crm_department d ON e.department_id = d.department_id
          WHERE e.employee_id = $1
        `, [employeeId]);
        
        if (empResult.rows.length > 0) {
          const employee = empResult.rows[0];
          const designation = (employee.employee_designation || '').toLowerCase().trim();
          const shortName = (employee.employee_short_name || '').toLowerCase().trim();
          const departmentName = (employee.department_name || '').toLowerCase().trim();
          
          // Check if user is Business Head, Sham, Branch Head, Associate Director, or from HR department
          const isBusinessHead = designation === 'business head' || designation.includes('business head');
          const isSham = shortName === 'sham';
          const isBranchHead = designation === 'branch head' || designation.includes('branch head');
          const isAssociateDirector = designation === 'associate director' || designation.includes('associate director');
          const isHR = departmentName === 'hr' || departmentName === 'human resources';
          
          isAuthorizedUser = isBusinessHead || isSham || isBranchHead || isAssociateDirector || isHR;
        }
      }
    }
    
    // Build query with creator information
    let query = `
      SELECT 
        e.enquiry_id AS crm_enquiry_id,
        e.enquiry_number AS crm_enquiry_number,
        e.enquiry_name AS crm_opportunity_name,
        e.enquiry_organization_name AS crm_organization_name,
        e.enquiry_contact_name AS crm_contact_name,
        e.enquiry_created_on AS created_on,
        creator.employee_designation AS creator_designation,
        creator.employee_short_name AS creator_short_name,
        creator_dept.department_name AS creator_department_name
      FROM crm_enquiry e
      LEFT JOIN crm_fsn f ON f.enquiry_id = e.enquiry_id
      LEFT JOIN crm_employee creator ON e.enquiry_created_by = creator.employee_id
      LEFT JOIN crm_department creator_dept ON creator.department_id = creator_dept.department_id
      WHERE f.fsn_id IS NULL   -- ✅ Only fetch enquiries without FSN
    `;
    
    // If user is not authorized, filter out enquiries created by Business Head, Sham, Branch Head, Associate Director, or HR
    if (!isAuthorizedUser) {
      query += `
        AND NOT (
          (LOWER(creator.employee_designation) = 'business head' OR LOWER(creator.employee_designation) LIKE '%business head%')
          OR LOWER(creator.employee_short_name) = 'sham'
          OR (LOWER(creator.employee_designation) = 'branch head' OR LOWER(creator.employee_designation) LIKE '%branch head%')
          OR (LOWER(creator.employee_designation) = 'associate director' OR LOWER(creator.employee_designation) LIKE '%associate director%')
          OR (LOWER(creator_dept.department_name) = 'hr' OR LOWER(creator_dept.department_name) = 'human resources')
        )
      `;
    }
    
    query += ` ORDER BY e.enquiry_created_on ASC`;
    
    const result = await pool.query(query);

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error("Database error:", error);
    return new NextResponse("Failed to fetch enquiries", { status: 500 });
  }
}
