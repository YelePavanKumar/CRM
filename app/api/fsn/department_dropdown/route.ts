
// app/api/fsn/department_dropdown/route.ts
import { NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT 
        department_id,
        department_name
      FROM crm_department 
      WHERE department_name IN ('Software Development', 'R&D', 'Application')
      ORDER BY department_name ASC
    `);

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Database error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch departments' }, 
      { status: 500 }
    );
  }
}