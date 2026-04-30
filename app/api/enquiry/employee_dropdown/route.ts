//app/api/enquiry/employee_dropdown/route.ts
import { NextResponse } from 'next/server';
import pool from '../../../lib/db';

interface EmployeeRow {
  employee_id: number;
  employee_first_name: string;
  employee_last_name: string;
}

export async function GET() {
  console.log('👤 === EMPLOYEE DROPDOWN API STARTED ===');
  
  try {
    console.log('📋 Executing query...');
    // Filter employees by Marketing department (department_id = 3) and HR department (department_id = 2)
    // Marketing: Include all employees including managers
    // HR: Exclude managers and head designations
    const result = await pool.query<EmployeeRow>(`
      SELECT employee_id, employee_first_name, employee_last_name
      FROM crm_employee
      WHERE department_id IN (2, 3)
        AND (
          department_id = 3
          OR (
            department_id = 2
            AND (
              employee_designation IS NULL
              OR LOWER(employee_designation) NOT IN (
                'manager',
                'hod',
                'head',
                'head of department',
                'department head',
                'head - department',
                'head of dept'
              )
            )
          )
        )
      ORDER BY employee_first_name ASC, employee_last_name ASC
    `);

    console.log('✅ Employees fetched:', result.rows.length, 'employees found');
    console.log('📊 Sample employee:', result.rows[0] || 'No employees found');
    return NextResponse.json(result.rows);
    
  } catch (error) {
    console.error('❌ Database error:', error);
    return NextResponse.json(
      { 
        error: 'Failed to fetch employees',
        details: (error as Error).message 
      },
      { status: 500 }
    );
  } finally {
    console.log('👤 === EMPLOYEE DROPDOWN API FINISHED ===');
  }
}
