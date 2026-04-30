import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import pool from '../../../lib/db';
import { checkProposalAuthorization } from '../../proposal/_utils/auth';

export async function GET(req: NextRequest) {
  try {
    const authCheck = await checkProposalAuthorization();
    if (!authCheck.authorized) {
      return NextResponse.json(
        { 
          success: false, 
          error: authCheck.error || 'Unauthorized access',
          data: []
        },
        { status: 403 }
      );
    }

    // Get logged-in employee ID
    const cookieStore = await cookies();
    const employeeId = cookieStore.get('employee_id')?.value;

    if (!employeeId) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized', data: [] },
        { status: 401 }
      );
    }

    

    try {
      const empId = parseInt(employeeId);

      const query = `
        SELECT DISTINCT
          COALESCE(c.customer_name, p.proposal_organization_name, 'Unknown') as name,
          p.proposal_id,
          p.proposal_num
        FROM crm_proposals p
        LEFT JOIN crm_customer c ON p.proposal_customer_id = c.customer_id
        WHERE p.proposal_created_by = $1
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
    console.error('Error fetching proposals list:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

