// app/api/weekly-tasks/edit/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { cookies } from 'next/headers';

export async function PUT(request: NextRequest) {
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
      task_id,
      task_date,
      task_title,
      task_description,
      task_location,
      customer_id,
      task_customer_name,
      task_status,
      task_rescheduled_to,
      task_remarks
    } = body;

    // Validate required fields
    if (!task_id) {
      return NextResponse.json(
        { error: 'Task ID is required' },
        { status: 400 }
      );
    }

    // Check if the task belongs to the current user
    const checkQuery = `SELECT employee_id FROM crm_weekly_tasks WHERE task_id = $1`;
    const checkResult = await pool.query(checkQuery, [task_id]);
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    // Convert both to numbers for comparison (PostgreSQL BIGINT may not compare correctly with ===)
    const taskEmployeeId = Number(checkResult.rows[0].employee_id);
    if (taskEmployeeId !== employeeId) {
      return NextResponse.json(
        { error: 'You can only edit your own tasks' },
        { status: 403 }
      );
    }

    // Update using correct schema column names
    // Actual DB columns: scheduled_date, task_description, task_location, customer_name, remarks, rescheduled_to
    const query = `
      UPDATE crm_weekly_tasks SET
        scheduled_date = COALESCE($1, scheduled_date),
        task_description = COALESCE($2, task_description),
        task_location = $3,
        customer_id = $4,
        customer_name = $5,
        task_status = COALESCE($6, task_status),
        rescheduled_to = $7,
        remarks = $8,
        task_modified_by = $9
      WHERE task_id = $10
      RETURNING *
    `;

    const params = [
      task_date,
      task_title || task_description, // Frontend sends task_title, map to task_description
      task_location || null,
      customer_id || null,
      task_customer_name || null,
      task_status,
      task_rescheduled_to || null,
      task_remarks || null,
      employeeId,
      task_id
    ];

    const result = await pool.query(query, params);

    // Map response to frontend expected format
    const task = result.rows[0];
    return NextResponse.json({
      success: true,
      message: 'Task updated successfully',
      task: {
        task_id: task.task_id,
        employee_id: task.employee_id,
        customer_id: task.customer_id,
        task_date: task.scheduled_date,
        task_title: task.task_description,
        task_description: task.task_description,
        task_location: task.task_location,
        task_customer_name: task.customer_name,
        task_status: task.task_status === 'pending' ? 'scheduled' : task.task_status,
        task_rescheduled_to: task.rescheduled_to,
        task_remarks: task.remarks
      }
    });
  } catch (error) {
    console.error('Error updating weekly task:', error);
    return NextResponse.json(
      { error: 'Failed to update weekly task' },
      { status: 500 }
    );
  }
}
