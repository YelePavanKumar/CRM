import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';  // Adjust relative path to your db.ts

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const departmentId = searchParams.get('departmentId');

  try {
    let query = `
      SELECT 
        employee_id, 
        employee_first_name, 
        employee_last_name,
        employee_designation,
        employee_email,
        department_id
      FROM crm_employee 
    `;
    
    let params: any[] = [];

    // If departmentId is provided, filter by it
    if (departmentId) {
      const deptId = parseInt(departmentId, 10);
      if (isNaN(deptId)) {
        return NextResponse.json({ error: 'Invalid department ID' }, { status: 400 });
      }
      query += ' WHERE department_id = $1';
      params.push(deptId);
    }

    query += params.length > 0 ? ' AND '  : ' WHERE ';
    query += `(
      employee_designation IS NULL OR LOWER(employee_designation) NOT IN (
        'manager',
        'hod',
        'head',
        'head of department',
        'department head',
        'head - department',
        'head of dept'
      )
    )`;

    query += ' ORDER BY employee_first_name, employee_last_name';

    const result = await pool.query(query, params);

    // Ensure we return an array
    return NextResponse.json(Array.isArray(result.rows) ? result.rows : []);
  } catch (error) {
    console.error('Database error:', error);
    return NextResponse.json({ error: 'Failed to fetch employees' }, { status: 500 });
  }
}