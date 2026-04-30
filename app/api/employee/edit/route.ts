import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { writeFile, mkdir, unlink } from 'fs/promises';
import path from 'path';
import { checkEmployeeAuthorization } from '../_utils/auth';

// Helper function to format date for PostgreSQL (YYYY-MM-DD)
function formatDateForDB(dateValue: string | null | undefined): string | null {
  if (!dateValue || dateValue.trim() === '') {
    return null;
  }
  
  // If already in YYYY-MM-DD format, return as is
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
    return dateValue;
  }
  
  // Try to parse and format the date
  try {
    const date = new Date(dateValue);
    if (isNaN(date.getTime())) {
      return null;
    }
    
    // Extract date parts using local timezone
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    
    return `${year}-${month}-${day}`;
  } catch (error) {
    console.error('Error formatting date:', error);
    return null;
  }
}

export async function PUT(request: NextRequest) {
  // Check authorization
  const authCheck = await checkEmployeeAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      { message: authCheck.error || "Unauthorized access", success: false },
      { status: authCheck.error === 'Not authenticated' ? 401 : 403 }
    );
  }

  try {
    const formData = await request.formData();

    // Extract employee ID
    const employee_id = formData.get('employee_id') as string;
    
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

    // Handle file uploads - check for old files first
    const oldPhotoPath = formData.get('old_employee_photo') as string | null;
    const oldSignaturePath = formData.get('old_employee_digital_signature') as string | null;
    
    const photoFile = formData.get('employee_photo') as File | null;
    const signatureFile = formData.get('employee_digital_signature') as File | null;

    let digitalSignaturePath: string | null = oldSignaturePath;
    let photoPath: string | null = oldPhotoPath;

    // Note: If old signature is base64, it may be truncated in VARCHAR(255) column
    // When user uploads new signature, it will be saved as file path
    // If no new upload, keep the old value (even if base64/truncated)

    // Prepare uploads directory
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'employees');
    await mkdir(uploadsDir, { recursive: true });

    // Handle digital signature upload
    if (signatureFile && signatureFile.size > 0) {
      // Delete old signature file if it exists (only if it's a file path, not base64)
      if (oldSignaturePath && oldSignaturePath !== 'null' && !oldSignaturePath.startsWith('data:image/')) {
        try {
          const oldFilePath = path.join(process.cwd(), 'public', oldSignaturePath);
          await unlink(oldFilePath);
        } catch (err) {
          // Ignore errors - file might not exist or might be base64
          console.error('Error deleting old signature file:', err);
        }
      }

      // Save signature as a file (not base64) since VARCHAR(255) is too small for base64
      const timestamp = Date.now();
      const ext = path.extname(signatureFile.name) || '.png';
      const fileName = `signature_${employee_number}_${timestamp}${ext}`;
      const fullPath = path.join(uploadsDir, fileName);

      const bytes = await signatureFile.arrayBuffer();
      await writeFile(fullPath, Buffer.from(bytes));

      digitalSignaturePath = `/uploads/employees/${fileName}`;
      console.log('Signature saved as file:', digitalSignaturePath);
    }

    // Handle photo upload
    if (photoFile && photoFile.size > 0) {
      // Delete old file if it exists
      if (oldPhotoPath && oldPhotoPath !== 'null') {
        try {
          const oldFilePath = path.join(process.cwd(), 'public', oldPhotoPath);
          await unlink(oldFilePath);
        } catch (err) {
          console.error('Error deleting old photo:', err);
        }
      }

      // Save new file
      const timestamp = Date.now();
      const ext = path.extname(photoFile.name);
      const fileName = `photo_${employee_number}_${timestamp}${ext}`;
      const fullPath = path.join(uploadsDir, fileName);

      const bytes = await photoFile.arrayBuffer();
      await writeFile(fullPath, Buffer.from(bytes));

      photoPath = `/uploads/employees/${fileName}`;
    }

    // Format dates for PostgreSQL (YYYY-MM-DD format)
    const formattedDob = formatDateForDB(employee_dob);
    const formattedRelievingDate = formatDateForDB(employee_date_of_reliving);

    // Update employee record
    await pool.query(
      `UPDATE crm_employee 
       SET 
         department_id = $1,
         employee_number = $2,
         employee_first_name = $3,
         employee_last_name = $4,
         employee_short_name = $5,
         employee_email = $6,
         employee_dob = $7,
         employee_contact_number = $8,
         employee_designation = $9,
         employee_reporting_to = $10,
         employee_date_of_reliving = $11,
         employee_digital_signature = $12,
         employee_photo = $13
       WHERE employee_id = $14`,
      [
        department_id || null,
        employee_number,
        employee_first_name,
        employee_last_name,
        employee_short_name || null,
        employee_email || null,
        formattedDob,
        employee_contact_number || null,
        employee_designation || null,
        employee_reporting_to || null,
        formattedRelievingDate,
        digitalSignaturePath,
        photoPath,
        employee_id,
      ]
    );

    return NextResponse.json({
      message: 'Employee updated successfully',
      success: true,
    });
  } catch (error: unknown) {
    console.error('Error updating employee:', error);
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

