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
        { success: false, error: 'Unauthorized', data: [] },
        { status: 401 }
      );
    }

    

    try {
      const empId = parseInt(employeeId);

      const query = `
        SELECT DISTINCT
          COALESCE(c.customer_name, o.organization_company_name, 'Unknown') as name,
          co.customerorder_id,
          co.customerorder_num
        FROM crm_customerorder co
        LEFT JOIN crm_customer c ON co.customer_id = c.customer_id
        LEFT JOIN crm_organization_info o ON co.organization_id = o.organization_id
        WHERE co.customerorder_created_by = $1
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
    console.error('Error fetching customer orders list:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

