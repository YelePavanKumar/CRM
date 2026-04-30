import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import pool from '../../../lib/db';

export async function GET(req: NextRequest) {
  try {
    // Get logged-in employee ID
    const cookieStore = await cookies();
    const employeeId = cookieStore.get('employee_id')?.value;

    if (!employeeId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    

    try {
      const empId = parseInt(employeeId);

      // Get FSN pending (waiting for approval or in feasibility analysis, created by this employee)
      const query = `
        SELECT DISTINCT
          COALESCE(f.fsn_organization_name, 'Unknown') as name,
          f.fsn_id,
          f.fsn_num
        FROM crm_fsn f
        LEFT JOIN crm_fsn_product fp ON f.fsn_id = fp.fsn_id
        WHERE f.fsn_created_by = $1
          AND (f.fsn_flag_status IN (1, 2) 
          OR fp.fsn_status IN ('feasibility analysis', 'waiting for approval', 'waiting for Tech Approval', 'assign employee'))
        ORDER BY name ASC
      `;

      const result = await pool.query(query, [empId]);


      return NextResponse.json({
        success: true,
        data: result.rows
      });
    } finally {
      
    }
  } catch (error: any) {
    console.error('Error fetching FSN pending list:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

