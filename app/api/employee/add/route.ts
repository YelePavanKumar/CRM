// app/api/employee/add/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import bcrypt from 'bcryptjs';

export async function POST(request: NextRequest) {
  // Allow all users (logged in or not) to add employees
  // No authentication required

  try {
    const formData = await request.formData();

    // Extract form fields
    const department_id = formData.get('department_id') as string;
    const employee_number = formData.get('employee_number') as string;
    const employee_first_name = formData.get('employee_first_name') as string;
    const employee_last_name = formData.get('employee_last_name') as string;
    const employee_short_name = formData.get('employee_short_name') as string;
    const employee_email = formData.get('employee_email') as string;
    const employee_dob = formData.get('employee_dob') as string;
    const employee_contact_number = formData.get('employee_contact_number') as string;
    const employee_designation = formData.get('employee_designation') as string;
    const employee_reporting_to = formData.get('employee_reporting_to') as string;
    const employee_date_of_reliving = formData.get('employee_date_of_reliving') as string;
    const employee_password = formData.get('employee_password') as string;

    // Validate password
    if (!employee_password || employee_password.trim() === '') {
      return NextResponse.json(
        { message: 'Password is required', success: false },
        { status: 400 }
      );
    }

    if (employee_password.length < 6) {
      return NextResponse.json(
        { message: 'Password must be at least 6 characters long', success: false },
        { status: 400 }
      );
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(employee_password, 10);

    // Handle file uploads
    const digitalSignatureFile = formData.get('employee_digital_signature') as File | null;
    const photoFile = formData.get('employee_photo') as File | null;

    let digitalSignaturePath: string | null = null;
    let photoPath: string | null = null;

    // Prepare uploads directory
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'employees');
    await mkdir(uploadsDir, { recursive: true });

    // Save digital signature if exists
    if (digitalSignatureFile && digitalSignatureFile.size > 0) {
      const timestamp = Date.now();
      const ext = path.extname(digitalSignatureFile.name);
      const fileName = `signature_${employee_number}_${timestamp}${ext}`;
      const fullPath = path.join(uploadsDir, fileName);

      const bytes = await digitalSignatureFile.arrayBuffer();
      await writeFile(fullPath, Buffer.from(bytes));

      digitalSignaturePath = `/uploads/employees/${fileName}`;
    }

    // Save photo if exists
    if (photoFile && photoFile.size > 0) {
      const timestamp = Date.now();
      const ext = path.extname(photoFile.name);
      const fileName = `photo_${employee_number}_${timestamp}${ext}`;
      const fullPath = path.join(uploadsDir, fileName);

      const bytes = await photoFile.arrayBuffer();
      await writeFile(fullPath, Buffer.from(bytes));

      photoPath = `/uploads/employees/${fileName}`;
    }

    // Insert employee with password (using direct INSERT instead of stored procedure)
    await pool.query(
      `INSERT INTO crm_employee (
        department_id,
        employee_number,
        employee_first_name,
        employee_last_name,
        employee_short_name,
        employee_email,
        employee_dob,
        employee_contact_number,
        employee_designation,
        employee_reporting_to,
        employee_digital_signature,
        employee_date_of_reliving,
        employee_photo,
        employee_password
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        parseInt(department_id),
        employee_number,
        employee_first_name,
        employee_last_name,
        employee_short_name,
        employee_email,
        employee_dob || null,
        employee_contact_number,
        employee_designation,
        employee_reporting_to || null,
        digitalSignaturePath,
        employee_date_of_reliving || null,
        photoPath,
        hashedPassword,
      ]
    );

    return NextResponse.json({
      message: 'Employee registered successfully',
      success: true,
    });
  } catch (error: unknown) {
    console.error('Error registering employee:', error);
    let message = 'Internal Server Error';
    if (error instanceof Error) {
      message = error.message;
    }
    return NextResponse.json(
      { message, success: false },
      { status: 500 }
    );
  }
}
