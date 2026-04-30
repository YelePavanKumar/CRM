// app/api/fsn/check-no-proposal-reminder/route.ts
/**
 * Check for FSNs where no proposal has been created within 7 days of FSN creation.
 * Sends email alert to FSN creator and their department HOD, and creates in-app notifications.
 * Can be called manually or via cron (e.g. daily).
 */
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import nodemailer from 'nodemailer';

const FROM_EMAIL = 'crm@techfluent.in';

interface FsnNoProposalRow {
  fsn_id: number;
  fsn_num: string;
  enquiry_id: number;
  enquiry_number: string;
  fsn_created_on: string;
  fsn_created_by: number | null;
  creator_email: string | null;
  creator_name: string | null;
  creator_department_id: number | null;
  creator_department_name: string | null;
  fsn_organization_name: string | null;
  days_since_fsn_created: number;
}

interface HODInfo {
  employee_id: number;
  employee_email: string;
  employee_name: string;
  department_id: number;
  department_name: string;
}

/**
 * HOD mapping (same as check-stale-enquiries):
 * Application → Associate Director, R&D → Director, Software → Director,
 * HR → Senior Manager - BD, Marketing → Business Head, Top Management → CEO/MD
 */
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

export async function GET(req: NextRequest) {
  return await checkAndNotifyNoProposal();
}

export async function POST(req: NextRequest) {
  return await checkAndNotifyNoProposal();
}

async function checkAndNotifyNoProposal() {
  const client = await pool.connect();
  try {
    console.log('🔍 Checking FSNs with no proposal after 7 days...');

    const fsnListResult = await client.query<FsnNoProposalRow>(`
      SELECT
        f.fsn_id,
        f.fsn_num,
        f.enquiry_id,
        e.enquiry_number,
        f.fsn_created_on,
        f.fsn_created_by,
        emp.employee_email AS creator_email,
        emp.employee_first_name || ' ' || emp.employee_last_name AS creator_name,
        emp.department_id AS creator_department_id,
        d.department_name AS creator_department_name,
        f.fsn_organization_name,
        EXTRACT(DAY FROM (NOW() - f.fsn_created_on))::integer AS days_since_fsn_created
      FROM crm_fsn f
      INNER JOIN crm_enquiry e ON e.enquiry_id = f.enquiry_id
      LEFT JOIN crm_employee emp ON emp.employee_id = f.fsn_created_by AND emp.employee_date_of_reliving IS NULL
      LEFT JOIN crm_department d ON d.department_id = emp.department_id
      WHERE f.fsn_created_on <= (NOW() - INTERVAL '7 days')
        AND NOT EXISTS (
          SELECT 1 FROM crm_proposals p WHERE p.enquiry_id = f.enquiry_id
        )
      ORDER BY f.fsn_created_on ASC
    `);

    const fsnList = fsnListResult.rows || [];
    console.log(`📊 Found ${fsnList.length} FSN(s) with no proposal after 7 days`);

    if (fsnList.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No FSNs found without proposal after 7 days',
        count: 0,
      });
    }

    const emailResults: Array<{
      to: string;
      to_name: string;
      role: 'creator' | 'hod';
      fsn_num: string;
      success: boolean;
      error?: string;
    }> = [];

    const transporter = getTransporter();
    if (!transporter) {
      console.error('❌ SMTP not configured');
    } else {
      try {
        await transporter.verify();
      } catch (e: unknown) {
        console.error('❌ SMTP verify failed:', e instanceof Error ? e.message : e);
      }
    }

    for (const fsn of fsnList) {
      const enquiryLink = `/enquiry/view/${fsn.enquiry_id}`;
      const notificationTitle = `Proposal not created: FSN ${fsn.fsn_num} (${fsn.days_since_fsn_created} days)`;
      const notificationMessage = `No proposal has been created for FSN ${fsn.fsn_num} (Enquiry ${fsn.enquiry_number}) within 7 days. Please create a proposal at the earliest.`;
      const notificationLink = enquiryLink;

      if (fsn.fsn_created_by && fsn.creator_email?.trim()) {
        try {
          if (transporter) {
            const sent = await sendNoProposalEmailToCreator(
              fsn.creator_name || 'User',
              fsn.creator_email,
              fsn
            );
            emailResults.push({
              to: fsn.creator_email,
              to_name: fsn.creator_name || 'Creator',
              role: 'creator',
              fsn_num: fsn.fsn_num,
              success: sent,
              error: sent ? undefined : 'Failed to send email',
            });
          }
          await client.query(
            `INSERT INTO crm_notifications (employee_id, notification_type, notification_title, notification_message, notification_link_url)
             VALUES ($1, $2, $3, $4, $5)`,
            [
              fsn.fsn_created_by,
              'fsn_no_proposal_reminder',
              notificationTitle,
              notificationMessage,
              notificationLink,
            ]
          );
          console.log(`✅ In-app notification created for creator (employee_id: ${fsn.fsn_created_by})`);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Unknown error';
          emailResults.push({
            to: fsn.creator_email,
            to_name: fsn.creator_name || 'Creator',
            role: 'creator',
            fsn_num: fsn.fsn_num,
            success: false,
            error: msg,
          });
          console.error('❌ Error notifying creator:', err);
        }
      }

      if (fsn.creator_department_id != null && fsn.creator_department_name) {
        const hodCondition = getHODConditions(
          fsn.creator_department_id,
          fsn.creator_department_name
        );
        if (hodCondition) {
          const hodResult = await client.query<HODInfo>(
            `
            SELECT
              e.employee_id,
              e.employee_email,
              e.employee_first_name || ' ' || e.employee_last_name AS employee_name,
              e.department_id,
              d.department_name
            FROM crm_employee e
            LEFT JOIN crm_department d ON e.department_id = d.department_id
            WHERE e.employee_date_of_reliving IS NULL
              AND e.employee_email IS NOT NULL
              AND ${hodCondition}
            `
          );
          const hodRows = (hodResult.rows || []) as HODInfo[];
          for (const hod of hodRows) {
            try {
              if (transporter) {
                const sent = await sendNoProposalEmailToHOD(hod, fsn);
                emailResults.push({
                  to: hod.employee_email,
                  to_name: hod.employee_name,
                  role: 'hod',
                  fsn_num: fsn.fsn_num,
                  success: sent,
                  error: sent ? undefined : 'Failed to send email',
                });
              }
              await client.query(
                `INSERT INTO crm_notifications (employee_id, notification_type, notification_title, notification_message, notification_link_url)
                 VALUES ($1, $2, $3, $4, $5)`,
                [
                  hod.employee_id,
                  'fsn_no_proposal_reminder',
                  notificationTitle,
                  `Team member's FSN ${fsn.fsn_num} has no proposal after 7 days. Creator: ${fsn.creator_name || 'N/A'}. Please ensure a proposal is created.`,
                  notificationLink,
                ]
              );
              console.log(`✅ In-app notification created for HOD (employee_id: ${hod.employee_id})`);
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : 'Unknown error';
              emailResults.push({
                to: hod.employee_email,
                to_name: hod.employee_name,
                role: 'hod',
                fsn_num: fsn.fsn_num,
                success: false,
                error: msg,
              });
              console.error('❌ Error notifying HOD:', err);
            }
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: `Processed ${fsnList.length} FSN(s) with no proposal after 7 days`,
      count: fsnList.length,
      email_results: emailResults,
    });
  } catch (error: unknown) {
    console.error('❌ Error in check-no-proposal-reminder:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to check FSN no-proposal reminder',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

async function sendNoProposalEmailToCreator(
  creatorName: string,
  creatorEmail: string,
  fsn: FsnNoProposalRow
): Promise<boolean> {
  const transporter = getTransporter();
  if (!transporter) return false;
  try {
    await transporter.verify();
  } catch {
    return false;
  }

  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;">
      <div style="max-width:700px;margin:0 auto;padding:20px;">
        <div style="background:#dc2626;color:white;padding:16px;text-align:center;border-radius:8px 8px 0 0;">
          <h2 style="margin:0;">⚠️ Proposal Not Created – Reminder</h2>
        </div>
        <div style="background:#f9fafb;padding:20px;">
          <p>Dear ${creatorName},</p>
          <div style="background:#fef3c7;border:1px solid #fbbf24;padding:15px;border-radius:4px;margin:16px 0;">
            <strong>Reminder:</strong> No proposal has been created for the following FSN within 7 days of creation. Please create a proposal at the earliest.
          </div>
          <div style="background:white;padding:16px;margin:16px 0;border-left:4px solid #2563eb;border-radius:4px;">
            <p><strong>FSN Number:</strong> ${fsn.fsn_num}</p>
            <p><strong>Enquiry Number:</strong> ${fsn.enquiry_number}</p>
            <p><strong>Customer/Organization:</strong> ${fsn.fsn_organization_name || 'N/A'}</p>
            <p><strong>FSN Created:</strong> ${new Date(fsn.fsn_created_on).toLocaleDateString()}</p>
            <p><strong>Days since FSN creation:</strong> ${fsn.days_since_fsn_created}</p>
          </div>
          <p>Please log in to the CRM and create a proposal for this enquiry.</p>
        </div>
        <div style="text-align:center;margin-top:20px;color:#6b7280;font-size:12px;">
          <p>Automated notification from CRM System. Do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `Proposal Not Created – Reminder\n\nDear ${creatorName},\n\nNo proposal has been created for FSN ${fsn.fsn_num} (Enquiry ${fsn.enquiry_number}) within 7 days. Please create a proposal in the CRM at the earliest.\n\nFSN: ${fsn.fsn_num}\nEnquiry: ${fsn.enquiry_number}\nCustomer: ${fsn.fsn_organization_name || 'N/A'}\nDays since FSN creation: ${fsn.days_since_fsn_created}\n\n---\nAutomated notification from CRM System. Do not reply.`;

  await transporter.sendMail({
    from: fromAddress(),
    to: creatorEmail,
    subject: `⚠️ Reminder: No proposal created for FSN ${fsn.fsn_num} (7+ days)`,
    html,
    text,
  });
  console.log(`✅ No-proposal reminder email sent to creator ${creatorEmail}`);
  return true;
}

async function sendNoProposalEmailToHOD(
  hod: HODInfo,
  fsn: FsnNoProposalRow
): Promise<boolean> {
  const transporter = getTransporter();
  if (!transporter) return false;
  try {
    await transporter.verify();
  } catch {
    return false;
  }

  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;">
      <div style="max-width:700px;margin:0 auto;padding:20px;">
        <div style="background:#dc2626;color:white;padding:16px;text-align:center;border-radius:8px 8px 0 0;">
          <h2 style="margin:0;">⚠️ Proposal Not Created – HOD Alert</h2>
        </div>
        <div style="background:#f9fafb;padding:20px;">
          <p>Dear ${hod.employee_name},</p>
          <div style="background:#fef3c7;border:1px solid #fbbf24;padding:15px;border-radius:4px;margin:16px 0;">
            <strong>Alert:</strong> An FSN in your department (<strong>${hod.department_name}</strong>) has no proposal created within 7 days. Creator: <strong>${fsn.creator_name || 'N/A'}</strong>. Please ensure a proposal is created.
          </div>
          <div style="background:white;padding:16px;margin:16px 0;border-left:4px solid #2563eb;border-radius:4px;">
            <p><strong>FSN Number:</strong> ${fsn.fsn_num}</p>
            <p><strong>Enquiry Number:</strong> ${fsn.enquiry_number}</p>
            <p><strong>Customer/Organization:</strong> ${fsn.fsn_organization_name || 'N/A'}</p>
            <p><strong>FSN Creator:</strong> ${fsn.creator_name || 'N/A'}</p>
            <p><strong>Days since FSN creation:</strong> ${fsn.days_since_fsn_created}</p>
          </div>
          <p>Please follow up with the creator to ensure a proposal is created at the earliest.</p>
        </div>
        <div style="text-align:center;margin-top:20px;color:#6b7280;font-size:12px;">
          <p>Automated notification from CRM System. Do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `Proposal Not Created – HOD Alert\n\nDear ${hod.employee_name},\n\nAn FSN (${fsn.fsn_num}) created by ${fsn.creator_name || 'a team member'} has no proposal within 7 days. Please ensure a proposal is created.\n\nFSN: ${fsn.fsn_num}\nEnquiry: ${fsn.enquiry_number}\nCreator: ${fsn.creator_name || 'N/A'}\n\n---\nAutomated notification from CRM System. Do not reply.`;

  await transporter.sendMail({
    from: fromAddress(),
    to: hod.employee_email,
    subject: `⚠️ HOD Alert: No proposal for FSN ${fsn.fsn_num} (${hod.department_name})`,
    html,
    text,
  });
  console.log(`✅ No-proposal reminder email sent to HOD ${hod.employee_email}`);
  return true;
}
