// app/api/weekly-tasks/list/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { cookies } from 'next/headers';

export async function GET(request: NextRequest) {
  try {
    // Get employee_id from cookies (matching other API patterns)
    const cookieStore = await cookies();
    const employeeIdCookie = cookieStore.get('employee_id')?.value;
    
    if (!employeeIdCookie) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const employeeId = Number(employeeIdCookie);
    if (!employeeId || Number.isNaN(employeeId)) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    // Get query parameters
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const targetEmployeeId = searchParams.get('employeeId');

    // Build the query - using ACTUAL database column names
    // DB columns: task_date, task_description, task_location, task_customer_name, task_remarks, task_rescheduled_to
    let query = `
      SELECT 
        wt.task_id,
        wt.employee_id,
        wt.customer_id,
        wt.task_title,
        wt.task_description,
        wt.task_location,
        wt.task_date,
        wt.task_status,
        wt.task_rescheduled_to,
        wt.task_remarks,
        wt.task_created_on,
        wt.task_modified_on,
        e.employee_first_name,
        e.employee_last_name,
        e.employee_short_name,
        c.customer_name AS linked_customer_name,
        c.customer_short_name
      FROM crm_weekly_tasks wt
      LEFT JOIN crm_employee e ON wt.employee_id = e.employee_id
      LEFT JOIN crm_customer c ON wt.customer_id = c.customer_id
      WHERE 1=1
    `;
    
    const params: any[] = [];
    let paramIndex = 1;

    // Filter by employee (use target employee if provided, otherwise current user)
    const filterEmployeeId = targetEmployeeId ? Number(targetEmployeeId) : employeeId;
    query += ` AND wt.employee_id = $${paramIndex}`;
    params.push(filterEmployeeId);
    paramIndex++;

    // Filter by date range
    if (startDate) {
      query += ` AND wt.task_date >= $${paramIndex}`;
      params.push(startDate);
      paramIndex++;
    }

    if (endDate) {
      query += ` AND wt.task_date <= $${paramIndex}`;
      params.push(endDate);
      paramIndex++;
    }

    query += ` ORDER BY wt.task_date ASC`;

    const result = await pool.query(query, params);

    // Helper function to format date as YYYY-MM-DD
    const formatDate = (date: any): string => {
      if (!date) return '';
      if (typeof date === 'string') return date.split('T')[0];
      if (date instanceof Date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      }
      return String(date);
    };

    // Map to frontend expected format (DB columns → frontend fields)
    const tasks = result.rows.map(row => ({
      task_id: row.task_id,
      employee_id: row.employee_id,
      customer_id: row.customer_id,
      task_date: formatDate(row.task_date),
      task_title: row.task_title,
      task_description: row.task_description,
      task_location: row.task_location,
      task_customer_name: row.linked_customer_name,
      task_status: row.task_status === 'pending' ? 'scheduled' : row.task_status,
      task_rescheduled_to: formatDate(row.task_rescheduled_to),
      task_remarks: row.task_remarks,
      task_created_on: row.task_created_on,
      task_modified_on: row.task_modified_on,
      employee_first_name: row.employee_first_name,
      employee_last_name: row.employee_last_name,
      employee_short_name: row.employee_short_name
    }));

    return NextResponse.json({
      success: true,
      tasks
    });
  } catch (error) {
    console.error('Error fetching weekly tasks:', error);
    return NextResponse.json(
      { error: 'Failed to fetch weekly tasks' },
      { status: 500 }
    );
  }
}
