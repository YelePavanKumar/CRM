// app/api/weekly-tasks/delete/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { cookies } from 'next/headers';

export async function DELETE(request: NextRequest) {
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

    const { searchParams } = new URL(request.url);
    const taskId = searchParams.get('taskId');

    if (!taskId) {
      return NextResponse.json(
        { error: 'Task ID is required' },
        { status: 400 }
      );
    }

    // Check if the task belongs to the current user
    const checkQuery = `SELECT employee_id FROM crm_weekly_tasks WHERE task_id = $1`;
    const checkResult = await pool.query(checkQuery, [taskId]);
    
    if (checkResult.rows.length === 0) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    // Convert both to numbers for comparison (PostgreSQL BIGINT may not compare correctly with ===)
    const taskEmployeeId = Number(checkResult.rows[0].employee_id);
    if (taskEmployeeId !== employeeId) {
      return NextResponse.json(
        { error: 'You can only delete your own tasks' },
        { status: 403 }
      );
    }

    const query = `DELETE FROM crm_weekly_tasks WHERE task_id = $1`;
    await pool.query(query, [taskId]);

    return NextResponse.json({
      success: true,
      message: 'Task deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting weekly task:', error);
    return NextResponse.json(
      { error: 'Failed to delete weekly task' },
      { status: 500 }
    );
  }
}
