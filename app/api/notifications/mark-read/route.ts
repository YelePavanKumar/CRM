// app/api/notifications/mark-read/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { notification_id, employee_id, mark_all } = body;

    if (mark_all) {
      // Mark all as read for this employee
      if (!employee_id || Number.isNaN(Number(employee_id))) {
        return NextResponse.json({ message: 'employee_id is required' }, { status: 400 });
      }

      await pool.query(
        `UPDATE crm_notifications SET notification_read_on = CURRENT_TIMESTAMP WHERE employee_id = $1 AND notification_read_on IS NULL`,
        [employee_id]
      );

      return NextResponse.json({ message: 'All notifications marked as read' });
    } else {
      // Mark single notification as read
      if (!notification_id || Number.isNaN(Number(notification_id))) {
        return NextResponse.json({ message: 'notification_id is required' }, { status: 400 });
      }

      await pool.query(
        `UPDATE crm_notifications SET notification_read_on = CURRENT_TIMESTAMP WHERE notification_id = $1`,
        [notification_id]
      );

      return NextResponse.json({ message: 'Notification marked as read' });
    }
  } catch (error) {
    console.error('Mark read error:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}

