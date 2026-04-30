// app/api/departments/route.ts
import { NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function GET() {
  try {
    const result = await pool.query(
      'SELECT department_id, department_name FROM crm_department ORDER BY department_name'
    );
    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Error fetching departments:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
