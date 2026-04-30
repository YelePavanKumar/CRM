// app/api/enquiry/check-no-fsn-enquiries/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import nodemailer from 'nodemailer';

const FROM_EMAIL = 'crm@techfluent.in';
const DAYS_THRESHOLD = 6;

interface NoFsnEnquiry {
  enquiry_id: number;
  enquiry_number: string;
  enquiry_name: string;
  enquiry_created_on: string;
  days_since_created: number;
  creator_employee_id: number;
  creator_name: string;
  creator_email: string;
  department_id: number;
  department_name: string;
}

interface HODInfo {
  employee_id: number;
  employee_email: string;
  employee_name: string;
  department_id: number;
  department_name: string;
  designation: string;
}

function getHODConditions(deptId: number, departmentName: string): string {
  const name = (departmentName || '').toLowerCase().trim();
  if (name === 'application') {
    return `(e.department_id = ${deptId} AND LOWER(COALESCE(e.employee_designation,'')) LIKE '%associate director%')`;
  }
  if (deptId === 4 || name.includes('r&d') || name.includes('r and d')) {
    return `(e.department_id = 4 AND LOWER(COALESCE(e.employee_designation,'')) LIKE '%director%')`;
  }
  if (deptId === 1 || name.includes('software')) {
    return `(e.department_id = 1 AND LOWER(COALESCE(e.employee_designation,'')) LIKE '%director%')`;
  }
  if (deptId === 2 || name.includes('hr')) {
    return `(e.department_id = 2 AND (LOWER(COALESCE(e.employee_designation,'')) LIKE '%senior manager%bd%' OR LOWER(COALESCE(e.employee_designation,'')) LIKE '%senior manager - bd%'))`;
  }
  if (deptId === 3 || name.includes('marketing')) {
    return `(e.department_id = 3 AND LOWER(COALESCE(e.employee_designation,'')) LIKE '%business head%')`;
  }
  if (deptId === 5 || deptId === 6 || name.includes('top management')) {
    return `((e.department_id = 5 OR e.department_id = 6) AND (LOWER(COALESCE(e.employee_designation,'')) LIKE '%ceo%' OR LOWER(COALESCE(e.employee_designation,'')) LIKE '%managing director%'))`;
  }
  return '';
}

/**
 * GET /api/enquiry/check-no-fsn-enquiries
 * POST /api/enquiry/check-no-fsn-enquiries
 * Finds enquiries created 6+ days ago that have no FSN.
 * Sends email to the enquiry creator and to department HODs (from crm@techfluent.in).
 * Can be called manually or via cron.
 */
export async function GET(request: NextRequest) {
  return await checkAndNotifyNoFsnEnquiries();
}

export async function POST(request: NextRequest) {
  return await checkAndNotifyNoFsnEnquiries();
}

async function checkAndNotifyNoFsnEnquiries() {
  const client = await pool.connect();
  try {
    console.log('🔍 Checking enquiries without FSN (created 6+ days ago)...');

    const result = await client.query(
      `
      SELECT 
        e.enquiry_id,
        e.enquiry_number,
        e.enquiry_name,
        e.enquiry_created_on,
        EXTRACT(DAY FROM (NOW() - e.enquiry_created_on))::integer as days_since_created,
        cr.employee_id as creator_employee_id,
        cr.employee_first_name || ' ' || cr.employee_last_name as creator_name,
        cr.employee_email as creator_email,
        d.department_id,
        d.department_name
      FROM crm_enquiry e
      INNER JOIN crm_employee cr ON e.enquiry_created_by = cr.employee_id
      INNER JOIN crm_department d ON cr.department_id = d.department_id
      WHERE cr.employee_date_of_reliving IS NULL
        AND e.enquiry_created_by IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM crm_fsn f WHERE f.enquiry_id = e.enquiry_id)
        AND EXTRACT(DAY FROM (NOW() - e.enquiry_created_on))::integer >= $1
      ORDER BY days_since_created DESC
      `,
      [DAYS_THRESHOLD]
    );

    const list = (result.rows || []) as NoFsnEnquiry[];

    console.log(`📊 Found ${list.length} enquiries without FSN (created ${DAYS_THRESHOLD}+ days ago)`);

    if (list.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No enquiries found without FSN',
        count: 0,
      });
    }

    const emailResults: Array<{
      to: string;
      to_name: string;
      role: 'creator' | 'hod';
      department?: string;
      enquiries_count: number;
      success: boolean;
      error?: string;
    }> = [];

    // 1) Email each creator (their own enquiries without FSN)
    const byCreator = new Map<number, NoFsnEnquiry[]>();
    for (const row of list) {
      const id = row.creator_employee_id;
      if (!byCreator.has(id)) byCreator.set(id, []);
      byCreator.get(id)!.push(row);
    }
    for (const [empId, enquiries] of byCreator.entries()) {
      const first = enquiries[0];
      if (!first.creator_email?.trim()) continue;
      try {
        const sent = await sendNoFsnEmailToCreator(first.creator_name, first.creator_email, enquiries);
        emailResults.push({
          to: first.creator_email,
          to_name: first.creator_name,
          role: 'creator',
          enquiries_count: enquiries.length,
          success: sent,
          error: sent ? undefined : 'Failed to send email',
        });
      } catch (err: any) {
        emailResults.push({
          to: first.creator_email,
          to_name: first.creator_name,
          role: 'creator',
          enquiries_count: enquiries.length,
          success: false,
          error: err?.message || 'Error sending email',
        });
      }
    }

    // 2) Group by department and email HODs
    const byDept = new Map<number, { enquiries: NoFsnEnquiry[]; departmentName: string }>();
    for (const row of list) {
      const deptId = row.department_id;
      const existing = byDept.get(deptId);
      if (!existing) {
        byDept.set(deptId, { enquiries: [row], departmentName: row.department_name });
      } else {
        existing.enquiries.push(row);
      }
    }

    for (const [deptId, { enquiries, departmentName }] of byDept.entries()) {
      const hodCondition = getHODConditions(deptId, departmentName);
      if (!hodCondition) {
        console.log(`⚠️ No HOD mapping for department ${deptId} (${departmentName})`);
        continue;
      }

      const hodResult = await client.query(
        `
        SELECT 
          e.employee_id,
          e.employee_email,
          e.employee_first_name || ' ' || e.employee_last_name as employee_name,
          e.department_id,
          d.department_name,
          e.employee_designation as designation
        FROM crm_employee e
        LEFT JOIN crm_department d ON e.department_id = d.department_id
        WHERE e.employee_date_of_reliving IS NULL
          AND e.employee_email IS NOT NULL
          AND ${hodCondition}
        `
      );

      const hodRows = (hodResult.rows || []) as HODInfo[];
      for (const hod of hodRows) {
        hod.department_name = departmentName;
        try {
          const sent = await sendNoFsnEmailToHOD(hod, enquiries);
          emailResults.push({
            to: hod.employee_email,
            to_name: hod.employee_name,
            role: 'hod',
            department: departmentName,
            enquiries_count: enquiries.length,
            success: sent,
            error: sent ? undefined : 'Failed to send email',
          });
        } catch (err: any) {
          emailResults.push({
            to: hod.employee_email,
            to_name: hod.employee_name,
            role: 'hod',
            department: departmentName,
            enquiries_count: enquiries.length,
            success: false,
            error: err?.message || 'Error sending email',
          });
        }
      }
      if (hodRows.length === 0) {
        emailResults.push({
          to: 'N/A',
          to_name: 'Not Found',
          role: 'hod',
          department: departmentName,
          enquiries_count: enquiries.length,
          success: false,
          error: 'HOD not found',
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: `Processed ${list.length} enquiries without FSN`,
      total_enquiries: list.length,
      email_results: emailResults,
    });
  } catch (error: any) {
    console.error('❌ Error checking no-FSN enquiries:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to check enquiries', message: error.message },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

function getTransporter() {
  const smtpHost = process.env.SMTP_HOST || 'mx-s3.vivawebhost.com';
  const smtpPort = parseInt(process.env.SMTP_PORT || '587');
  const smtpUser = process.env.SMTP_USER || FROM_EMAIL;
  const smtpPassword = process.env.SMTP_PASSWORD;
  if (!smtpPassword) return null;
  return nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: smtpUser, pass: smtpPassword },
    tls: { rejectUnauthorized: false },
  });
}

const fromAddress = () => `"CRM System" <${process.env.SMTP_USER || FROM_EMAIL}>`;

async function sendNoFsnEmailToCreator(
  creatorName: string,
  creatorEmail: string,
  enquiries: NoFsnEnquiry[]
): Promise<boolean> {
  const transporter = getTransporter();
  if (!transporter) {
    console.error('❌ SMTP not configured');
    return false;
  }
  try {
    await transporter.verify();
  } catch (e: any) {
    console.error('❌ SMTP verify failed:', e?.message);
    return false;
  }

  const rows = enquiries
    .map(
      (e) => `
      <tr style="border-bottom: 1px solid #e5e7eb;">
        <td style="padding: 12px;">${e.enquiry_number}</td>
        <td style="padding: 12px;">${e.enquiry_name}</td>
        <td style="padding: 12px;">${e.days_since_created} days</td>
      </tr>`
    )
    .join('');

  const html = `
    <!DOCTYPE html>
    <html><head><meta charset="utf-8"></head>
    <body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;">
      <div style="max-width:700px;margin:0 auto;padding:20px;">
        <div style="background:#b45309;color:white;padding:16px;text-align:center;border-radius:8px 8px 0 0;">
          <h2 style="margin:0;">⚠️ FSN Not Created – Reminder</h2>
        </div>
        <div style="background:#f9fafb;padding:20px;">
          <p>Dear ${creatorName},</p>
          <div style="background:#fef3c7;border:1px solid #fbbf24;padding:15px;border-radius:4px;margin:16px 0;">
            <strong>⚠️ Important:</strong> The following ${enquiries.length} enquiry/enquiries created by you have not had an FSN created within ${DAYS_THRESHOLD} days. Please create the FSN at the earliest.
          </div>
          <div style="overflow-x:auto;margin:20px 0;">
            <table style="width:100%;border-collapse:collapse;background:white;">
              <thead>
                <tr style="background:#f3f4f6;">
                  <th style="padding:12px;text-align:left;">Enquiry Number</th>
                  <th style="padding:12px;text-align:left;">Enquiry Name</th>
                  <th style="padding:12px;">Days since creation</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
          <p>Please log in to the CRM and create FSN for these enquiries.</p>
        </div>
        <div style="text-align:center;margin-top:20px;color:#6b7280;font-size:12px;">
          <p>This is an automated notification from the CRM System (crm@techfluent.in). Please do not reply to this email.</p>
        </div>
      </div>
    </body></html>
  `;

  const text = `FSN Not Created – Reminder\n\nDear ${creatorName},\n\nThe following ${enquiries.length} enquiry/enquiries created by you have not had an FSN created within ${DAYS_THRESHOLD} days. Please create the FSN in the CRM.\n\n${enquiries.map((e) => `- ${e.enquiry_number}: ${e.enquiry_name} (${e.days_since_created} days)`).join('\n')}\n\n---\nAutomated notification from CRM System. Do not reply.`;

  await transporter.sendMail({
    from: fromAddress(),
    to: creatorEmail,
    subject: `⚠️ Action Required: FSN Not Created for ${enquiries.length} Enquiry/Enquiries (${DAYS_THRESHOLD}+ days)`,
    html,
    text,
  });
  console.log(`✅ No-FSN email sent to creator ${creatorEmail}`);
  return true;
}

async function sendNoFsnEmailToHOD(hod: HODInfo, enquiries: NoFsnEnquiry[]): Promise<boolean> {
  const transporter = getTransporter();
  if (!transporter) {
    console.error('❌ SMTP not configured');
    return false;
  }
  try {
    await transporter.verify();
  } catch (e: any) {
    console.error('❌ SMTP verify failed:', e?.message);
    return false;
  }

  const rows = enquiries
    .map(
      (e) => `
      <tr style="border-bottom: 1px solid #e5e7eb;">
        <td style="padding: 12px;">${e.enquiry_number}</td>
        <td style="padding: 12px;">${e.enquiry_name}</td>
        <td style="padding: 12px;">${e.creator_name}</td>
        <td style="padding: 12px;">${e.days_since_created} days</td>
      </tr>`
    )
    .join('');

  const html = `
    <!DOCTYPE html>
    <html><head><meta charset="utf-8"></head>
    <body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;">
      <div style="max-width:800px;margin:0 auto;padding:20px;">
        <div style="background:#b45309;color:white;padding:20px;text-align:center;border-radius:8px 8px 0 0;">
          <h2 style="margin:0;">⚠️ FSN Not Created – Department Alert (HOD)</h2>
        </div>
        <div style="background:#f9fafb;padding:20px;">
          <p>Dear ${hod.employee_name},</p>
          <div style="background:#fef3c7;border:1px solid #fbbf24;padding:15px;border-radius:4px;margin:20px 0;">
            <strong>⚠️ Important:</strong> The following ${enquiries.length} enquiry/enquiries in the <strong>${hod.department_name}</strong> department were created ${DAYS_THRESHOLD}+ days ago and still have no FSN created.
          </div>
          <div style="overflow-x:auto;margin:20px 0;">
            <table style="width:100%;border-collapse:collapse;background:white;">
              <thead>
                <tr style="background:#f3f4f6;">
                  <th style="padding:12px;text-align:left;">Enquiry Number</th>
                  <th style="padding:12px;text-align:left;">Enquiry Name</th>
                  <th style="padding:12px;text-align:left;">Created By</th>
                  <th style="padding:12px;">Days since creation</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
          <p>Please ensure the creators create FSN for these enquiries at the earliest.</p>
        </div>
        <div style="text-align:center;margin-top:20px;color:#6b7280;font-size:12px;">
          <p>This is an automated notification from the CRM System (crm@techfluent.in). Please do not reply to this email.</p>
        </div>
      </div>
    </body></html>
  `;

  const text = `FSN Not Created – Department Alert (HOD)\n\nDear ${hod.employee_name},\n\nThe following ${enquiries.length} enquiry/enquiries in the ${hod.department_name} department were created ${DAYS_THRESHOLD}+ days ago and still have no FSN.\n\n${enquiries.map((e) => `- ${e.enquiry_number}: ${e.enquiry_name} | Created by: ${e.creator_name} | ${e.days_since_created} days`).join('\n')}\n\n---\nAutomated notification from CRM System. Do not reply.`;

  await transporter.sendMail({
    from: fromAddress(),
    to: hod.employee_email,
    subject: `⚠️ FSN Not Created: ${enquiries.length} Enquiry/Enquiries in ${hod.department_name} (${DAYS_THRESHOLD}+ days)`,
    html,
    text,
  });
  console.log(`✅ No-FSN email sent to HOD ${hod.employee_email}`);
  return true;
}
