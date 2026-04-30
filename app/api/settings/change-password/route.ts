import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';


interface Employee {
  employee_id: number;
  employee_password: string;
}

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const employeeIdCookie = cookieStore.get('employee_id');
    
    if (!employeeIdCookie) {
      return NextResponse.json(
        { message: 'Unauthorized. Please log in again.' },
        { status: 401 }
      );
    }

    const { employee_id, currentPassword, newPassword } = await req.json();

    // Validate input
    if (!employee_id || !currentPassword || !newPassword) {
      return NextResponse.json(
        { message: 'All fields are required' },
        { status: 400 }
      );
    }

    // Note: We don't trim passwords as spaces can be intentional parts of passwords
    // However, we'll trim for validation purposes only
    const trimmedNewPassword = newPassword.trim();

    // Verify the employee_id from cookie matches the request
    const cookieEmployeeId = parseInt(employeeIdCookie.value);
    const requestEmployeeId = typeof employee_id === 'number' ? employee_id : parseInt(String(employee_id));
    
    // Debug logging
    console.log('Change password authorization check:', {
      cookieEmployeeId,
      requestEmployeeId,
      cookieValue: employeeIdCookie.value,
      requestValue: employee_id,
      match: cookieEmployeeId === requestEmployeeId
    });
    
    if (isNaN(cookieEmployeeId) || isNaN(requestEmployeeId) || cookieEmployeeId !== requestEmployeeId) {
      return NextResponse.json(
        { 
          message: 'Unauthorized',
          details: `Employee ID mismatch. Cookie: ${cookieEmployeeId}, Request: ${requestEmployeeId}`
        },
        { status: 403 }
      );
    }

    // Validate new password length
    if (trimmedNewPassword.length < 6) {
      return NextResponse.json(
        { message: 'New password must be at least 6 characters long' },
        { status: 400 }
      );
    }

    // Fetch current employee password
    const result = await pool.query<Employee>(
      `SELECT employee_id, employee_password 
       FROM crm_employee 
       WHERE employee_id = $1`,
      [employee_id]
    );
    const rows = result.rows;

    if (rows.length === 0) {
      return NextResponse.json(
        { message: 'Employee not found' },
        { status: 404 }
      );
    }

    const employee = rows[0];

    // Verify current password
    if (!employee.employee_password) {
      return NextResponse.json(
        { message: 'Current password not set. Please contact administrator.' },
        { status: 400 }
      );
    }

    // Verify current password - use the password exactly as provided
    // This matches the login behavior where passwords are not trimmed
    // Try the exact password first (matching login API behavior)
    let isCurrentPasswordValid = await bcrypt.compare(
      currentPassword,
      employee.employee_password
    );

    // If that fails, try trimmed version (in case user accidentally added spaces)
    if (!isCurrentPasswordValid) {
      const trimmedPassword = currentPassword.trim();
      if (trimmedPassword !== currentPassword && trimmedPassword.length > 0) {
        isCurrentPasswordValid = await bcrypt.compare(
          trimmedPassword,
          employee.employee_password
        );
      }
    }

    if (!isCurrentPasswordValid) {
      // Log for debugging to help diagnose the issue
      console.error('Password verification failed:', {
        employee_id,
        currentPasswordLength: currentPassword.length,
        hashedPasswordLength: employee.employee_password.length,
        hashedPasswordPrefix: employee.employee_password.substring(0, 20),
        isBcryptHash: employee.employee_password.startsWith('$2'),
      });
      
      // Additional check: Verify the password hash format is correct
      if (!employee.employee_password.startsWith('$2')) {
        console.error('WARNING: Password hash does not appear to be bcrypt format!');
      }
      
      return NextResponse.json(
        { message: 'Current password is incorrect. Please verify your password and try again.' },
        { status: 401 }
      );
    }

    // Check if new password is different from current
    const isSamePassword = await bcrypt.compare(trimmedNewPassword, employee.employee_password);
    if (isSamePassword) {
      return NextResponse.json(
        { message: 'New password must be different from current password' },
        { status: 400 }
      );
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(trimmedNewPassword, 10);

    // Update password in database
    await pool.query(
      `UPDATE crm_employee 
       SET employee_password = $1 
       WHERE employee_id = $2`,
      [hashedPassword, employee_id]
    );

    return NextResponse.json(
      { message: 'Password changed successfully' },
      { status: 200 }
    );
  } catch (error) {
    console.error('Change password error:', error);
    return NextResponse.json(
      { message: 'An error occurred while changing password' },
      { status: 500 }
    );
  }
}

