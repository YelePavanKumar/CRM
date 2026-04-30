// app/api/weekly-tasks/department-report/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { cookies } from 'next/headers';

export async function GET(request: NextRequest) {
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

    // Get the current employee's department and check if they are HOD
    const empQuery = `
      SELECT 
        e.department_id, 
        e.employee_designation,
        d.department_name
      FROM crm_employee e
      LEFT JOIN crm_department d ON e.department_id = d.department_id
      WHERE e.employee_id = $1
    `;
    const empResult = await pool.query(empQuery, [employeeId]);
    
    if (empResult.rows.length === 0) {
      return NextResponse.json({ error: 'Employee not found' }, { status: 404 });
    }

    const currentEmployee = empResult.rows[0];
    const designation = (currentEmployee.employee_designation || '').toLowerCase().trim();
    const departmentId = currentEmployee.department_id;
    
    // Check if employee is HOD (Manager, Director, Associate Director, Business Head, Branch Head)
    const isHOD = designation.includes('manager') || 
                  designation.includes('director') || 
                  designation.includes('head') ||
                  designation === 'ceo' ||
                  departmentId === 5 || departmentId === 6; // Top Management

    if (!isHOD) {
      return NextResponse.json(
        { error: 'Access denied. Only department heads can view this report.' },
        { status: 403 }
      );
    }

    // Get query parameters
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const filterDepartmentId = searchParams.get('departmentId');

    // Determine which department to filter by
    // Top Management (5, 6) or CEO can view all departments
    // HODs can only view their own department
    const isTopManagement = departmentId === 5 || departmentId === 6 || designation === 'ceo';
    const targetDepartmentId = isTopManagement && filterDepartmentId 
      ? filterDepartmentId 
      : (isTopManagement ? null : departmentId);

    // Build the query to get all employees in the department with their tasks
    let query = `
      SELECT 
        e.employee_id,
        e.employee_first_name,
        e.employee_last_name,
        e.employee_short_name,
        e.employee_designation,
        e.department_id,
        d.department_name,
        wt.task_id,
        wt.customer_id,
        wt.task_date,
        wt.task_title,
        wt.task_description,
        wt.task_location,
        wt.task_customer_name,
        wt.task_status,
        wt.task_rescheduled_to,
        wt.task_remarks,
        c.customer_name AS linked_customer_name,
        c.customer_short_name
      FROM crm_employee e
      LEFT JOIN crm_department d ON e.department_id = d.department_id
      LEFT JOIN crm_weekly_tasks wt ON e.employee_id = wt.employee_id
    `;

    const params: any[] = [];
    let paramIndex = 1;

    // Add date filters for tasks
    if (startDate && endDate) {
      query += ` AND (wt.task_date IS NULL OR (wt.task_date >= $${paramIndex} AND wt.task_date <= $${paramIndex + 1}))`;
      params.push(startDate, endDate);
      paramIndex += 2;
    }

    query += ` LEFT JOIN crm_customer c ON wt.customer_id = c.customer_id WHERE e.employee_date_of_reliving IS NULL`;

    // Filter by department
    if (targetDepartmentId) {
      query += ` AND e.department_id = $${paramIndex}`;
      params.push(targetDepartmentId);
      paramIndex++;
    }

    query += ` ORDER BY e.employee_first_name ASC, wt.task_date ASC`;

    const result = await pool.query(query, params);

    // Group results by employee
    const employeeMap = new Map();
    
    for (const row of result.rows) {
      const empId = row.employee_id;
      
      if (!employeeMap.has(empId)) {
        employeeMap.set(empId, {
          employee_id: row.employee_id,
          employee_first_name: row.employee_first_name,
          employee_last_name: row.employee_last_name,
          employee_short_name: row.employee_short_name,
          employee_designation: row.employee_designation,
          department_id: row.department_id,
          department_name: row.department_name,
          tasks: []
        });
      }

      if (row.task_id) {
        // Helper function to format date as YYYY-MM-DD
        const formatDate = (date: any): string => {
          if (!date) return '';
          if (typeof date === 'string') return date.split('T')[0];
          if (date instanceof Date) {
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
          }
          return String(date);
        };

        employeeMap.get(empId).tasks.push({
          task_id: row.task_id,
          customer_id: row.customer_id,
          task_date: formatDate(row.task_date),
          task_title: row.task_title,
          task_description: row.task_description,
          task_location: row.task_location,
          task_customer_name: row.task_customer_name || row.linked_customer_name,
          task_status: row.task_status,
          task_rescheduled_to: formatDate(row.task_rescheduled_to),
          task_remarks: row.task_remarks
        });
      }
    }

    const employees = Array.from(employeeMap.values());

    // Also get list of departments for Top Management filter
    let departments: any[] = [];
    if (isTopManagement) {
      const deptQuery = `SELECT department_id, department_name FROM crm_department ORDER BY department_name`;
      const deptResult = await pool.query(deptQuery);
      departments = deptResult.rows;
    }

    // Fetch ALL active employees for dropdown (separate from employees with tasks)
    let allEmployees: any[] = [];
    let allEmployeesQuery = `
      SELECT 
        e.employee_id,
        e.employee_first_name,
        e.employee_last_name,
        e.employee_short_name,
        e.employee_designation,
        e.department_id,
        d.department_name
      FROM crm_employee e
      LEFT JOIN crm_department d ON e.department_id = d.department_id
      WHERE e.employee_date_of_reliving IS NULL
    `;
    const allEmpParams: any[] = [];
    
    // If not top management, filter by their department only
    if (!isTopManagement) {
      allEmployeesQuery += ` AND e.department_id = $1`;
      allEmpParams.push(departmentId);
    } else if (filterDepartmentId) {
      // Top management with department filter
      allEmployeesQuery += ` AND e.department_id = $1`;
      allEmpParams.push(filterDepartmentId);
    }
    
    allEmployeesQuery += ` ORDER BY e.employee_first_name ASC, e.employee_last_name ASC`;
    
    const allEmpResult = await pool.query(allEmployeesQuery, allEmpParams);
    allEmployees = allEmpResult.rows;

    return NextResponse.json({
      success: true,
      isTopManagement,
      currentDepartment: {
        department_id: departmentId,
        department_name: currentEmployee.department_name
      },
      departments,
      employees,
      allEmployees  // All employees for dropdown
    });
  } catch (error) {
    console.error('Error fetching department report:', error);
    return NextResponse.json(
      { error: 'Failed to fetch department report' },
      { status: 500 }
    );
  }
}
