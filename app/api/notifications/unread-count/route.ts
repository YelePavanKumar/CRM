// app/api/notifications/unread-count/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

interface CountRow {
  unread_count: number;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const employeeId = Number(searchParams.get('employee_id'));

    if (!employeeId || Number.isNaN(employeeId)) {
      return NextResponse.json({ message: 'employee_id is required' }, { status: 400 });
    }

    const result = await pool.query<CountRow>(
      `SELECT COUNT(*)::int as unread_count FROM crm_notifications WHERE employee_id = $1 AND notification_read_on IS NULL`,
      [employeeId]
    );

    return NextResponse.json({ unread_count: result.rows[0]?.unread_count || 0 });
  } catch (error) {
    console.error('Unread count error:', error);
    return NextResponse.json({ message: 'Internal Server Error' }, { status: 500 });
  }
}

