// app/api/notifications/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../lib/db';

interface NotificationRow {
  notification_id: number;
  employee_id: number;
  notification_type: string;
  notification_title: string;
  notification_message: string;
  notification_link_url: string | null;
  notification_created_on: string;
  notification_read_on: string | null;
}

// GET: Fetch notifications for a user
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const employeeId = Number(searchParams.get('employee_id'));
    const limit = Number(searchParams.get('limit')) || 50;
    const unreadOnly = searchParams.get('unread_only') === 'true';

    if (!employeeId || Number.isNaN(employeeId)) {
      return NextResponse.json({ message: 'employee_id is required' }, { status: 400 });
    }

    let query = `SELECT notification_id, employee_id, notification_type, notification_title, notification_message, notification_link_url, notification_created_on, notification_read_on
                 FROM crm_notifications
                 WHERE employee_id = $1`;
    
    const params: any[] = [employeeId];
    let paramIndex = 2;
    
    if (unreadOnly) {
      query += ` AND notification_read_on IS NULL`;
    }

    query += ` ORDER BY notification_created_on DESC LIMIT $${paramIndex}`;
    params.push(parseInt(limit.toString(), 10));

    const result = await pool.query<NotificationRow>(query, params);

    return NextResponse.json({ notifications: result.rows });
  } catch (error) {
    console.error('Notifications GET error:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}

// POST: Create a new notification
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { employee_id, notification_type, notification_title, notification_message, notification_link_url } = body;

    if (!employee_id || !notification_title) {
      return NextResponse.json({ message: 'employee_id and notification_title are required' }, { status: 400 });
    }

    const result = await pool.query(
      `INSERT INTO crm_notifications (employee_id, notification_type, notification_title, notification_message, notification_link_url)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING notification_id`,
      [employee_id, notification_type || 'general', notification_title, notification_message || '', notification_link_url || null]
    );

    return NextResponse.json({ message: 'Notification created', notification_id: result.rows[0].notification_id });
  } catch (error) {
    console.error('Notifications POST error:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}

// DELETE: Delete a notification or clear all notifications
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const employeeId = Number(searchParams.get('employee_id'));
    const notificationId = searchParams.get('notification_id');

    if (!employeeId || Number.isNaN(employeeId)) {
      return NextResponse.json({ message: 'employee_id is required' }, { status: 400 });
    }

    if (notificationId) {
      // Delete a specific notification
      const notifId = Number(notificationId);
      if (Number.isNaN(notifId)) {
        return NextResponse.json({ message: 'Invalid notification_id' }, { status: 400 });
      }

      const result = await pool.query(
        `DELETE FROM crm_notifications 
         WHERE notification_id = $1 AND employee_id = $2`,
        [notifId, employeeId]
      );

      return NextResponse.json({ 
        message: 'Notification deleted', 
        deleted: (result.rowCount ?? 0) > 0 
      });
    } else {
      // Delete all notifications for the employee
      const result = await pool.query(
        `DELETE FROM crm_notifications WHERE employee_id = $1`,
        [employeeId]
      );

      return NextResponse.json({ 
        message: 'All notifications cleared', 
        deleted: result.rowCount 
      });
    }
  } catch (error) {
    console.error('Notifications DELETE error:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}

