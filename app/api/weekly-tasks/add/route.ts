// app/api/weekly-tasks/add/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { cookies } from 'next/headers';

export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const {
      task_date,
      task_title,
      task_description,
      task_location,
      customer_id,
      task_customer_name
    } = body;

    // Validate required fields
    if (!task_date || !task_title) {
      return NextResponse.json(
        { error: 'Task date and description are required' },
        { status: 400 }
      );
    }

    // Insert using correct schema column names
    const query = `
      INSERT INTO crm_weekly_tasks (
        employee_id,
        customer_id,
        task_customer_name,
        task_title,
        task_description,
        task_location,
        task_date,
        task_status,
        task_created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'scheduled', $8)
      RETURNING *
    `;

    const params = [
      employeeId,
      customer_id || null,
      task_customer_name || null,
      task_title,
      task_description || null,
      task_location || null,
      task_date,
      employeeId
    ];

    const result = await pool.query(query, params);

    // Map response to frontend expected format
    const task = result.rows[0];
    return NextResponse.json({
      success: true,
      message: 'Task created successfully',
      task: {
        task_id: task.task_id,
        employee_id: task.employee_id,
        customer_id: task.customer_id,
        task_date: task.task_date,
        task_title: task.task_title,
        task_description: task.task_description,
        task_location: task.task_location,
        task_customer_name: task.task_customer_name,
        task_status: task.task_status,
        task_rescheduled_to: task.task_rescheduled_to,
        task_remarks: task.task_remarks
      }
    });
  } catch (error) {
    console.error('Error creating weekly task:', error);
    return NextResponse.json(
      { error: 'Failed to create weekly task' },
      { status: 500 }
    );
  }
}
