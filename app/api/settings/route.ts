// app/api/settings/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../lib/db';

import path from 'path';
import { mkdir, unlink, writeFile } from 'fs/promises';

interface EmployeeRow {
  employee_id: number;
  department_id: number | null;
  employee_number: string;
  employee_first_name: string;
  employee_last_name: string;
  employee_short_name: string | null;
  employee_email: string | null;
  employee_dob: string | null;
  employee_contact_number: string | null;
  employee_designation: string | null;
  employee_reporting_to: string | null;
  employee_date_of_reliving: string | null;
  employee_photo: string | null;
  employee_digital_signature: string | null;
}

interface SettingsRow {
  employee_id: number;
  notification_email: number;
  notification_push: number;
  settings_theme: 'light' | 'dark' | 'system';
  settings_timezone: string;
  settings_language: string;
  notify_on_enquiry_assign: number;
  notify_on_fsn_status: number;
}

const sanitizeAsset = (value: string | null | undefined) => {
  if (!value) return '';
  const trimmed = String(value).trim();
  if (!trimmed || trimmed.toLowerCase() === 'null' || trimmed.toLowerCase() === 'undefined') {
    return '';
  }

  const normalized = trimmed.replace(/\\/g, '/');

  if (normalized.toLowerCase().includes('fakepath')) {
    return '';
  }

  const publicUploadsIndex = normalized.lastIndexOf('/public/uploads/');
  if (publicUploadsIndex !== -1) {
    const segment = normalized.slice(publicUploadsIndex + '/public'.length);
    return segment.startsWith('/') ? segment : `/${segment}`;
  }

  const uploadsIndex = normalized.lastIndexOf('/uploads/');
  if (uploadsIndex !== -1) {
    const segment = normalized.slice(uploadsIndex);
    return segment.startsWith('/') ? segment : `/${segment}`;
  }

  return normalized.startsWith('/') ? normalized : `/${normalized}`;
};

const resolveUploadsPath = (filePath: string) => {
  return path.join(process.cwd(), 'public', filePath.replace(/^[\\/]+/, ''));
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const context = searchParams.get('context');
    const employeeNumber = searchParams.get('employee_number');
    const employeeIdRaw = searchParams.get('employee_id');

    const wantsSettings = context === 'settings';

    if (wantsSettings) {
      const employeeId = Number(employeeIdRaw);
      if (!employeeId || Number.isNaN(employeeId)) {
        return NextResponse.json({ success: false, message: 'employee_id is required' }, { status: 400 });
      }

      const result = await pool.query<SettingsRow>(
        `SELECT employee_id, notification_email, notification_push, settings_theme, settings_timezone, settings_language, notify_on_enquiry_assign, notify_on_fsn_status
         FROM crm_employee_settings WHERE employee_id = $1`,
        [employeeId]
      );

      if (!result.rows.length) {
        return NextResponse.json({
          success: true,
          employee_id: employeeId,
          notification_email: 1,
          notification_push: 1,
          settings_theme: 'system',
          settings_timezone: 'UTC',
          settings_language: 'en',
          notify_on_enquiry_assign: 1,
          notify_on_fsn_status: 1,
        });
      }

      return NextResponse.json({ success: true, ...result.rows[0] });
    }

    if (!employeeNumber && !employeeIdRaw) {
      return NextResponse.json(
        { success: false, message: 'employee_number or employee_id query parameter is required' },
        { status: 400 }
      );
    }

    const whereClause = employeeNumber ? 'employee_number = $1' : 'employee_id = $1';
    const identifier = employeeNumber || employeeIdRaw;

    const result = await pool.query<EmployeeRow>(
      `SELECT 
        employee_id,
        department_id,
        employee_number,
        employee_first_name,
        employee_last_name,
        employee_short_name,
        employee_email,
        TO_CHAR(employee_dob, 'YYYY-MM-DD') AS employee_dob,
        employee_contact_number,
        employee_designation,
        employee_reporting_to,
        TO_CHAR(employee_date_of_reliving, 'YYYY-MM-DD') AS employee_date_of_reliving,
        employee_photo,
        employee_digital_signature
      FROM crm_employee
      WHERE ${whereClause}`,
      [identifier]
    );

    if (!result.rows.length) {
      return NextResponse.json({ success: false, message: 'Employee not found' }, { status: 404 });
    }

    const employee = result.rows[0];

    return NextResponse.json({
      success: true,
      employee: {
        ...employee,
        employee_photo: sanitizeAsset(employee.employee_photo),
        employee_digital_signature: sanitizeAsset(employee.employee_digital_signature),
      },
    });
  } catch (error) {
    console.error('Settings GET error:', error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const contentType = req.headers.get('content-type') || '';

  try {
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const employeeIdRaw = formData.get('employee_id');
      const employeeId = Number(employeeIdRaw);

      if (!employeeId || Number.isNaN(employeeId)) {
        return NextResponse.json({ success: false, message: 'employee_id is required' }, { status: 400 });
      }

      const photoFile = formData.get('employee_photo_file') as File | null;
      const signatureFile = formData.get('employee_digital_signature_file') as File | null;

      let currentPhoto = sanitizeAsset(formData.get('employee_photo') as string | null);
      let currentSignature = sanitizeAsset(formData.get('employee_digital_signature') as string | null);

      const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'employees');
      await mkdir(uploadsDir, { recursive: true });

      const deleteFile = async (filePath: string) => {
        if (!filePath || filePath.startsWith('data:image/')) return;
        const absolute = resolveUploadsPath(filePath);
        try {
          await unlink(absolute);
        } catch {
          // ignore missing files
        }
      };

      const saveFile = async (file: File, prefix: string) => {
        const timestamp = Date.now();
        const ext = path.extname(file.name) || '.png';
        const fileName = `${prefix}_${employeeId}_${timestamp}${ext}`;
        const fullPath = path.join(uploadsDir, fileName);
        const buffer = Buffer.from(await file.arrayBuffer());
        await writeFile(fullPath, buffer);
        return `/uploads/employees/${fileName}`;
      };

      if (photoFile && photoFile.size > 0) {
        await deleteFile(currentPhoto);
        currentPhoto = await saveFile(photoFile, 'photo');
      }

      if (signatureFile && signatureFile.size > 0) {
        await deleteFile(currentSignature);
        currentSignature = await saveFile(signatureFile, 'signature');
      }

      const valueOrNull = (val: FormDataEntryValue | null) => {
        if (val === null || val === undefined) return null;
        const str = String(val).trim();
        return str ? str  : null;
      };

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
           employee_photo = $12,
           employee_digital_signature = $13,
           employee_modified_on = NOW()
         WHERE employee_id = $14`,
        [
          valueOrNull(formData.get('department_id')),
          valueOrNull(formData.get('employee_number')),
          valueOrNull(formData.get('employee_first_name')),
          valueOrNull(formData.get('employee_last_name')),
          valueOrNull(formData.get('employee_short_name')),
          valueOrNull(formData.get('employee_email')),
          valueOrNull(formData.get('employee_dob')),
          valueOrNull(formData.get('employee_contact_number')),
          valueOrNull(formData.get('employee_designation')),
          valueOrNull(formData.get('employee_reporting_to')),
          valueOrNull(formData.get('employee_date_of_reliving')),
          currentPhoto || null,
          currentSignature || null,
          employeeId,
        ]
      );

      return NextResponse.json({
        success: true,
        message: 'Employee updated successfully',
        employee_photo: currentPhoto,
        employee_digital_signature: currentSignature,
      });
    }

    // JSON body for settings (notifications/theme)
    const body = await req.json();
    const employee_id = Number(body.employee_id);

    if (!employee_id || Number.isNaN(employee_id)) {
      return NextResponse.json({ success: false, message: 'employee_id is required' }, { status: 400 });
    }

    const notification_email = body.notification_email ? 1 : 0;
    const notification_push = body.notification_push ? 1 : 0;
    const settings_theme = body.settings_theme || 'system';
    const settings_timezone = body.settings_timezone || 'UTC';
    const settings_language = body.settings_language || 'en';
    const notify_on_enquiry_assign = body.notify_on_enquiry_assign ? 1 : 0;
    const notify_on_fsn_status = body.notify_on_fsn_status ? 1 : 0;

    await pool.query(
      `INSERT INTO crm_employee_settings (
         employee_id, notification_email, notification_push, settings_theme, settings_timezone, settings_language, notify_on_enquiry_assign, notify_on_fsn_status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (employee_id) DO UPDATE SET
         notification_email = EXCLUDED.notification_email,
         notification_push = EXCLUDED.notification_push,
         settings_theme = EXCLUDED.settings_theme,
         settings_timezone = EXCLUDED.settings_timezone,
         settings_language = EXCLUDED.settings_language,
         notify_on_enquiry_assign = EXCLUDED.notify_on_enquiry_assign,
         notify_on_fsn_status = EXCLUDED.notify_on_fsn_status`,
      [
        employee_id,
        notification_email,
        notification_push,
        settings_theme,
        settings_timezone,
        settings_language,
        notify_on_enquiry_assign,
        notify_on_fsn_status,
      ]
    );

    return NextResponse.json({ success: true, message: 'Settings saved' });
  } catch (error) {
    console.error('Settings PUT error:', error);
    return NextResponse.json({ success: false, message: 'Internal Server Error' }, { status: 500 });
  }
}


