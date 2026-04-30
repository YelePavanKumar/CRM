// app/api/enquiry/check-stale-enquiries/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

import nodemailer from 'nodemailer';

const FROM_EMAIL = 'crm@techfluent.in';

interface StaleEnquiry {
  enquiry_id: number;
  enquiry_number: string;
  enquiry_name: string;
  enquiry_sales_stage: string | null;
  enquiry_assigned_to: number;
  assigned_employee_name: string;
  assigned_employee_email: string;
  department_id: number;
  department_name: string;
  last_updated_date: string | null;
  days_since_update: number;
}

interface HODInfo {
  employee_id: number;
  employee_email: string;
  employee_name: string;
  department_id: number;
  department_name: string;
  designation: string;
}

/**
 * HOD mapping (one condition per department):
 * Application → Associate Director
 * R&D → Director
 * Software → Director
 * HR → Senior Manager - BD
 * Marketing → Business Head
 * Top Management → CEO and Managing Director
 */
function getHODConditions(deptId: number, departmentName: string): string {
  const name = (departmentName || '').toLowerCase().trim();

  // Application → Associate Director
  if (name === 'application') {
    return `(e.department_id = ${deptId} AND LOWER(COALESCE(e.employee_designation,'')) LIKE '%associate director%')`;
  }
  // R&D (id 4) → Director
  if (deptId === 4 || name.includes('r&d') || name.includes('r and d')) {
    return `(e.department_id = 4 AND LOWER(COALESCE(e.employee_designation,'')) LIKE '%director%')`;
  }
  // Software (id 1) → Director
  if (deptId === 1 || name.includes('software')) {
    return `(e.department_id = 1 AND LOWER(COALESCE(e.employee_designation,'')) LIKE '%director%')`;
  }
  // HR (id 2) → Senior Manager - BD
  if (deptId === 2 || name.includes('hr')) {
    return `(e.department_id = 2 AND (LOWER(COALESCE(e.employee_designation,'')) LIKE '%senior manager%bd%' OR LOWER(COALESCE(e.employee_designation,'')) LIKE '%senior manager - bd%'))`;
  }
  // Marketing (id 3) → Business Head
  if (deptId === 3 || name.includes('marketing')) {
    return `(e.department_id = 3 AND LOWER(COALESCE(e.employee_designation,'')) LIKE '%business head%')`;
  }
  // Top Management (id 5 or 6) → CEO and Managing Director
  if (deptId === 5 || deptId === 6 || name.includes('top management')) {
    return `((e.department_id = 5 OR e.department_id = 6) AND (LOWER(COALESCE(e.employee_designation,'')) LIKE '%ceo%' OR LOWER(COALESCE(e.employee_designation,'')) LIKE '%managing director%'))`;
  }

  return '';
}

/**
 * GET /api/enquiry/check-stale-enquiries
 * POST /api/enquiry/check-stale-enquiries
 * Checks for enquiries where sales stage hasn't been updated in 1 week,
 * sends email to assigned employees and to department HODs (from crm@techfluent.in).
 * Can be called manually or via cron.
 */
export async function GET(request: NextRequest) {
  return await checkAndNotifyStaleEnquiries();
}

export async function POST(request: NextRequest) {
  return await checkAndNotifyStaleEnquiries();
}

async function checkAndNotifyStaleEnquiries() {
  const client = await pool.connect();
  try {
    console.log('🔍 Starting stale enquiries check...');

    try {
      // All departments: enquiries not updated in 7+ days
      const staleEnquiriesResult = await client.query(`
        SELECT 
          e.enquiry_id,
          e.enquiry_number,
          e.enquiry_name,
          e.enquiry_sales_stage,
          e.enquiry_assigned_to,
          emp.employee_first_name || ' ' || emp.employee_last_name as assigned_employee_name,
          emp.employee_email as assigned_employee_email,
          emp.department_id,
          d.department_name,
          e.enquiry_modified_on as last_updated_date,
          EXTRACT(DAY FROM (NOW() - e.enquiry_modified_on))::integer as days_since_update
        FROM crm_enquiry e
        INNER JOIN crm_employee emp ON e.enquiry_assigned_to = emp.employee_id
        INNER JOIN crm_department d ON emp.department_id = d.department_id
        WHERE e.enquiry_assigned_to IS NOT NULL
          AND emp.employee_date_of_reliving IS NULL
          AND EXTRACT(DAY FROM (NOW() - e.enquiry_modified_on))::integer >= 7
        ORDER BY days_since_update DESC
      `);

      const staleEnquiriesList = staleEnquiriesResult.rows as StaleEnquiry[];

      console.log(`📊 Found ${staleEnquiriesList.length} stale enquiries`);

      if (staleEnquiriesList.length === 0) {
        return NextResponse.json({
          success: true,
          message: 'No stale enquiries found',
          count: 0,
        });
      }

      const emailResults: Array<{
        to: string;
        to_name: string;
        role: 'employee' | 'hod';
        department?: string;
        enquiries_count: number;
        success: boolean;
        error?: string;
      }> = [];

      // 1) Send email to each assigned employee (their own stale enquiries)
      const byEmployee = new Map<number, StaleEnquiry[]>();
      for (const enq of staleEnquiriesList) {
        const id = enq.enquiry_assigned_to;
        if (!byEmployee.has(id)) byEmployee.set(id, []);
        byEmployee.get(id)!.push(enq);
      }
      for (const [empId, enquiries] of byEmployee.entries()) {
        const first = enquiries[0];
        if (!first.assigned_employee_email?.trim()) continue;
        try {
          const sent = await sendStaleEnquiryToEmployee(first.assigned_employee_name, first.assigned_employee_email, enquiries);
          emailResults.push({
            to: first.assigned_employee_email,
            to_name: first.assigned_employee_name,
            role: 'employee',
            enquiries_count: enquiries.length,
            success: sent,
            error: sent ? undefined : 'Failed to send email',
          });
        } catch (err: any) {
          emailResults.push({
            to: first.assigned_employee_email,
            to_name: first.assigned_employee_name,
            role: 'employee',
            enquiries_count: enquiries.length,
            success: false,
            error: err?.message || 'Error sending email',
          });
        }
      }

      // 2) Group by department and send to HODs
      const enquiriesByDepartment = new Map<number, { enquiries: StaleEnquiry[]; departmentName: string }>();
      for (const enq of staleEnquiriesList) {
        const deptId = enq.department_id;
        const existing = enquiriesByDepartment.get(deptId);
        if (!existing) {
          enquiriesByDepartment.set(deptId, { enquiries: [enq], departmentName: enq.department_name });
        } else {
          existing.enquiries.push(enq);
        }
      }

      for (const [deptId, { enquiries, departmentName }] of enquiriesByDepartment.entries()) {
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
            const sent = await sendStaleEnquiryNotificationToHOD(hod, enquiries);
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
        message: `Processed ${staleEnquiriesList.length} stale enquiries`,
        total_stale_enquiries: staleEnquiriesList.length,
        email_results: emailResults,
      });
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error('❌ Error checking stale enquiries:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to check stale enquiries',
        message: error.message,
      },
      { status: 500 }
    );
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

/**
 * Send email to assigned employee about their stale enquiries
 */
async function sendStaleEnquiryToEmployee(
  employeeName: string,
  employeeEmail: string,
  enquiries: StaleEnquiry[]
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

  const enquiryRows = enquiries
    .map(
      (e) => `
      <tr style="border-bottom: 1px solid #e5e7eb;">
        <td style="padding: 12px;">${e.enquiry_number}</td>
        <td style="padding: 12px;">${e.enquiry_name}</td>
        <td style="padding: 12px;">${e.enquiry_sales_stage || 'Not Set'}</td>
        <td style="padding: 12px;"><span style="background:#fef3c7;color:#92400e;padding:4px 8px;border-radius:4px;font-weight:bold;">${e.days_since_update} days</span></td>
      </tr>`
    )
    .join('');

  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;">
      <div style="max-width:700px;margin:0 auto;padding:20px;">
        <div style="background:#dc2626;color:white;padding:16px;text-align:center;border-radius:8px 8px 0 0;">
          <h2 style="margin:0;">⚠️ Sales Stage Update Reminder</h2>
        </div>
        <div style="background:#f9fafb;padding:20px;">
          <p>Dear ${employeeName},</p>
          <div style="background:#fef3c7;border:1px solid #fbbf24;padding:15px;border-radius:4px;margin:16px 0;">
            <strong>⚠️ Important:</strong> The following ${enquiries.length} enquiry/enquiries assigned to you have not been updated in the last 7 days or more. Please update the sales stage at the earliest.
          </div>
          <div style="overflow-x:auto;margin:20px 0;">
            <table style="width:100%;border-collapse:collapse;background:white;">
              <thead>
                <tr style="background:#f3f4f6;">
                  <th style="padding:12px;text-align:left;">Enquiry Number</th>
                  <th style="padding:12px;text-align:left;">Enquiry Name</th>
                  <th style="padding:12px;text-align:left;">Current Stage</th>
                  <th style="padding:12px;">Days Since Update</th>
                </tr>
              </thead>
              <tbody>${enquiryRows}</tbody>
            </table>
          </div>
          <p>Please log in to the CRM and update the status for these enquiries.</p>
        </div>
        <div style="text-align:center;margin-top:20px;color:#6b7280;font-size:12px;">
          <p>This is an automated notification from the CRM System (crm@techfluent.in). Please do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `Sales Stage Update Reminder\n\nDear ${employeeName},\n\nThe following ${enquiries.length} enquiry/enquiries assigned to you have not been updated in the last 7 days or more. Please update the sales stage in the CRM.\n\n${enquiries.map((e) => `- ${e.enquiry_number}: ${e.enquiry_name} (${e.days_since_update} days)`).join('\n')}\n\n---\nAutomated notification from CRM System. Do not reply.`;

  await transporter.sendMail({
    from: fromAddress(),
    to: employeeEmail,
    subject: `⚠️ Action Required: ${enquiries.length} Enquiry/Enquiries Not Updated in 1 Week`,
    html,
    text,
  });
  console.log(`✅ Email sent to employee ${employeeEmail}`);
  return true;
}

/**
 * Send email notification to HOD about stale enquiries in their department
 */
async function sendStaleEnquiryNotificationToHOD(hod: HODInfo, enquiries: StaleEnquiry[]): Promise<boolean> {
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

  const enquiryRows = enquiries
    .map(
      (e) => `
      <tr style="border-bottom: 1px solid #e5e7eb;">
        <td style="padding: 12px;">${e.enquiry_number}</td>
        <td style="padding: 12px;">${e.enquiry_name}</td>
        <td style="padding: 12px;">${e.assigned_employee_name}</td>
        <td style="padding: 12px;">${e.enquiry_sales_stage || 'Not Set'}</td>
        <td style="padding: 12px;"><span style="background:#fef3c7;color:#92400e;padding:4px 8px;border-radius:4px;font-weight:bold;">${e.days_since_update} days</span></td>
      </tr>`
    )
    .join('');

  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;">
      <div style="max-width:800px;margin:0 auto;padding:20px;">
        <div style="background:#dc2626;color:white;padding:20px;text-align:center;border-radius:8px 8px 0 0;">
          <h2 style="margin:0;">⚠️ Sales Stage Update Reminder (HOD)</h2>
        </div>
        <div style="background:#f9fafb;padding:20px;">
          <p>Dear ${hod.employee_name},</p>
          <div style="background:#fef3c7;border:1px solid #fbbf24;padding:15px;border-radius:4px;margin:20px 0;">
            <strong>⚠️ Important:</strong> The following ${enquiries.length} enquiry/enquiries in the <strong>${hod.department_name}</strong> department have not been updated in the last 7 days or more.
          </div>
          <div style="background:white;padding:20px;margin:20px 0;border-left:4px solid #dc2626;border-radius:4px;">
            <p><strong>Action Required:</strong> Please ensure the assigned employees update the sales stage for these enquiries promptly.</p>
          </div>
          <div style="overflow-x:auto;margin:20px 0;">
            <table style="width:100%;border-collapse:collapse;background:white;">
              <thead>
                <tr style="background:#f3f4f6;">
                  <th style="padding:12px;text-align:left;">Enquiry Number</th>
                  <th style="padding:12px;text-align:left;">Enquiry Name</th>
                  <th style="padding:12px;text-align:left;">Assigned To</th>
                  <th style="padding:12px;text-align:left;">Current Sales Stage</th>
                  <th style="padding:12px;">Days Since Update</th>
                </tr>
              </thead>
              <tbody>${enquiryRows}</tbody>
            </table>
          </div>
          <p><strong>Next Steps:</strong> Review the enquiries above, contact the assigned employees to update sales stages, and ensure regular updates going forward.</p>
          <p>You can access the CRM system to view and manage these enquiries.</p>
        </div>
        <div style="text-align:center;margin-top:20px;color:#6b7280;font-size:12px;">
          <p>This is an automated notification from the CRM System (crm@techfluent.in). Please do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `Sales Stage Update Reminder (HOD)\n\nDear ${hod.employee_name},\n\nIMPORTANT: The following ${enquiries.length} enquiry/enquiries in the ${hod.department_name} department have not been updated in the last 7 days or more.\n\nAction Required: Please ensure the assigned employees update the sales stage for these enquiries promptly.\n\n${enquiries.map((e) => `- ${e.enquiry_number}: ${e.enquiry_name} | Assigned: ${e.assigned_employee_name} | ${e.days_since_update} days`).join('\n')}\n\n---\nAutomated notification from CRM System. Do not reply.`;

  await transporter.sendMail({
    from: fromAddress(),
    to: hod.employee_email,
    subject: `⚠️ Action Required: ${enquiries.length} Enquiry/Enquiries Not Updated in 1 Week (${hod.department_name})`,
    html,
    text,
  });
  console.log(`✅ Email sent to HOD ${hod.employee_email}`);
  return true;
}
