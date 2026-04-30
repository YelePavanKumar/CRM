// app/api/proposal/check-no-order-reminder/route.ts
/**
 * Check for proposals sent to customer where no customer order has been received within 7 days.
 * Sends email alert to proposal creator and their department HOD, and creates in-app notifications.
 * Can be called manually or via cron (e.g. daily).
 */
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import nodemailer from 'nodemailer';

const FROM_EMAIL = 'crm@techfluent.in';

interface ProposalNoOrderRow {
  proposal_id: number;
  proposal_num: string;
  enquiry_id: number;
  enquiry_number: string;
  proposal_sent_at: string | null;
  proposal_created_on: string;
  proposal_modified_on: string | null;
  proposal_created_by: number | null;
  creator_email: string | null;
  creator_name: string | null;
  creator_department_id: number | null;
  creator_department_name: string | null;
  proposal_organization_name: string | null;
  proposal_contact_name: string | null;
  days_since_sent: number;
}

interface HODInfo {
  employee_id: number;
  employee_email: string;
  employee_name: string;
  department_id: number;
  department_name: string;
}

/**
 * HOD mapping (same as check-stale-enquiries and FSN no-proposal reminder):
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
  return await checkAndNotifyNoOrder();
}

export async function POST(req: NextRequest) {
  return await checkAndNotifyNoOrder();
}

async function checkAndNotifyNoOrder() {
  const client = await pool.connect();
  try {
    console.log('🔍 Checking proposals sent with no customer order after 7 days...');

    // Sent = status 'sent' or proposal_sent_to_customer; sent_date = proposal_sent_at or proposal_modified_on or proposal_created_on
    const proposalListResult = await client.query<ProposalNoOrderRow>(`
      SELECT
        p.proposal_id,
        p.proposal_num,
        p.enquiry_id,
        e.enquiry_number,
        p.proposal_sent_at,
        p.proposal_created_on,
        p.proposal_modified_on,
        p.proposal_created_by,
        emp.employee_email AS creator_email,
        emp.employee_first_name || ' ' || emp.employee_last_name AS creator_name,
        emp.department_id AS creator_department_id,
        d.department_name AS creator_department_name,
        p.proposal_organization_name,
        p.proposal_contact_name,
        EXTRACT(DAY FROM (
          NOW() - COALESCE(p.proposal_sent_at, p.proposal_modified_on, p.proposal_created_on)
        ))::integer AS days_since_sent
      FROM crm_proposals p
      INNER JOIN crm_enquiry e ON e.enquiry_id = p.enquiry_id
      LEFT JOIN crm_employee emp ON emp.employee_id = p.proposal_created_by AND emp.employee_date_of_reliving IS NULL
      LEFT JOIN crm_department d ON d.department_id = emp.department_id
      WHERE (p.proposal_status = 'sent' OR p.proposal_sent_to_customer = true)
        AND COALESCE(p.proposal_sent_at, p.proposal_modified_on, p.proposal_created_on) <= (NOW() - INTERVAL '7 days')
        AND NOT EXISTS (
          SELECT 1 FROM crm_customerorder co WHERE co.proposal_id = p.proposal_id
        )
      ORDER BY COALESCE(p.proposal_sent_at, p.proposal_modified_on, p.proposal_created_on) ASC
    `);

    const proposalList = proposalListResult.rows || [];
    console.log(`📊 Found ${proposalList.length} proposal(s) sent with no customer order after 7 days`);

    if (proposalList.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No proposals found without customer order after 7 days',
        count: 0,
      });
    }

    const emailResults: Array<{
      to: string;
      to_name: string;
      role: 'creator' | 'hod';
      proposal_num: string;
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

    for (const prop of proposalList) {
      const proposalViewLink = `/proposal/view/${prop.proposal_id}`;
      const notificationTitle = `Customer order not received: Proposal ${prop.proposal_num} (${prop.days_since_sent} days)`;
      const notificationMessage = `No customer order has been received for proposal ${prop.proposal_num} (Enquiry ${prop.enquiry_number}) within 7 days of sending. Please follow up with the customer.`;
      const notificationLink = proposalViewLink;

      if (prop.proposal_created_by && prop.creator_email?.trim()) {
        try {
          if (transporter) {
            const sent = await sendNoOrderEmailToCreator(
              prop.creator_name || 'User',
              prop.creator_email,
              prop
            );
            emailResults.push({
              to: prop.creator_email,
              to_name: prop.creator_name || 'Creator',
              role: 'creator',
              proposal_num: prop.proposal_num,
              success: sent,
              error: sent ? undefined : 'Failed to send email',
            });
          }
          await client.query(
            `INSERT INTO crm_notifications (employee_id, notification_type, notification_title, notification_message, notification_link_url)
             VALUES ($1, $2, $3, $4, $5)`,
            [
              prop.proposal_created_by,
              'proposal_no_order_reminder',
              notificationTitle,
              notificationMessage,
              notificationLink,
            ]
          );
          console.log(`✅ In-app notification created for creator (employee_id: ${prop.proposal_created_by})`);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Unknown error';
          emailResults.push({
            to: prop.creator_email,
            to_name: prop.creator_name || 'Creator',
            role: 'creator',
            proposal_num: prop.proposal_num,
            success: false,
            error: msg,
          });
          console.error('❌ Error notifying creator:', err);
        }
      }

      if (prop.creator_department_id != null && prop.creator_department_name) {
        const hodCondition = getHODConditions(
          prop.creator_department_id,
          prop.creator_department_name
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
                const sent = await sendNoOrderEmailToHOD(hod, prop);
                emailResults.push({
                  to: hod.employee_email,
                  to_name: hod.employee_name,
                  role: 'hod',
                  proposal_num: prop.proposal_num,
                  success: sent,
                  error: sent ? undefined : 'Failed to send email',
                });
              }
              await client.query(
                `INSERT INTO crm_notifications (employee_id, notification_type, notification_title, notification_message, notification_link_url)
                 VALUES ($1, $2, $3, $4, $5)`,
                [
                  hod.employee_id,
                  'proposal_no_order_reminder',
                  notificationTitle,
                  `Team member's proposal ${prop.proposal_num} has no customer order after 7 days. Creator: ${prop.creator_name || 'N/A'}. Please ensure follow-up.`,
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
                proposal_num: prop.proposal_num,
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
      message: `Processed ${proposalList.length} proposal(s) with no customer order after 7 days`,
      count: proposalList.length,
      email_results: emailResults,
    });
  } catch (error: unknown) {
    console.error('❌ Error in check-no-order-reminder:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to check proposal no-order reminder',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

async function sendNoOrderEmailToCreator(
  creatorName: string,
  creatorEmail: string,
  prop: ProposalNoOrderRow
): Promise<boolean> {
  const transporter = getTransporter();
  if (!transporter) return false;
  try {
    await transporter.verify();
  } catch {
    return false;
  }

  const sentDate = prop.proposal_sent_at || prop.proposal_modified_on || prop.proposal_created_on;
  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;">
      <div style="max-width:700px;margin:0 auto;padding:20px;">
        <div style="background:#dc2626;color:white;padding:16px;text-align:center;border-radius:8px 8px 0 0;">
          <h2 style="margin:0;">⚠️ Customer Order Not Received – Reminder</h2>
        </div>
        <div style="background:#f9fafb;padding:20px;">
          <p>Dear ${creatorName},</p>
          <div style="background:#fef3c7;border:1px solid #fbbf24;padding:15px;border-radius:4px;margin:16px 0;">
            <strong>Reminder:</strong> No customer order has been received for the following proposal within 7 days of sending. Please follow up with the customer.
          </div>
          <div style="background:white;padding:16px;margin:16px 0;border-left:4px solid #2563eb;border-radius:4px;">
            <p><strong>Proposal Number:</strong> ${prop.proposal_num}</p>
            <p><strong>Enquiry Number:</strong> ${prop.enquiry_number}</p>
            <p><strong>Customer/Organization:</strong> ${prop.proposal_organization_name || 'N/A'}</p>
            <p><strong>Contact:</strong> ${prop.proposal_contact_name || 'N/A'}</p>
            <p><strong>Proposal Sent:</strong> ${new Date(sentDate).toLocaleDateString()}</p>
            <p><strong>Days since proposal sent:</strong> ${prop.days_since_sent}</p>
          </div>
          <p>Please log in to the CRM and follow up with the customer to convert the proposal into an order.</p>
        </div>
        <div style="text-align:center;margin-top:20px;color:#6b7280;font-size:12px;">
          <p>Automated notification from CRM System. Do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `Customer Order Not Received – Reminder\n\nDear ${creatorName},\n\nNo customer order has been received for proposal ${prop.proposal_num} (Enquiry ${prop.enquiry_number}) within 7 days of sending. Please follow up with the customer in the CRM.\n\nProposal: ${prop.proposal_num}\nEnquiry: ${prop.enquiry_number}\nCustomer: ${prop.proposal_organization_name || 'N/A'}\nDays since sent: ${prop.days_since_sent}\n\n---\nAutomated notification from CRM System. Do not reply.`;

  await transporter.sendMail({
    from: fromAddress(),
    to: creatorEmail,
    subject: `⚠️ Reminder: No customer order for proposal ${prop.proposal_num} (7+ days)`,
    html,
    text,
  });
  console.log(`✅ No-order reminder email sent to creator ${creatorEmail}`);
  return true;
}

async function sendNoOrderEmailToHOD(
  hod: HODInfo,
  prop: ProposalNoOrderRow
): Promise<boolean> {
  const transporter = getTransporter();
  if (!transporter) return false;
  try {
    await transporter.verify();
  } catch {
    return false;
  }

  const sentDate = prop.proposal_sent_at || prop.proposal_modified_on || prop.proposal_created_on;
  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;">
      <div style="max-width:700px;margin:0 auto;padding:20px;">
        <div style="background:#dc2626;color:white;padding:16px;text-align:center;border-radius:8px 8px 0 0;">
          <h2 style="margin:0;">⚠️ Customer Order Not Received – HOD Alert</h2>
        </div>
        <div style="background:#f9fafb;padding:20px;">
          <p>Dear ${hod.employee_name},</p>
          <div style="background:#fef3c7;border:1px solid #fbbf24;padding:15px;border-radius:4px;margin:16px 0;">
            <strong>Alert:</strong> A proposal in your department (<strong>${hod.department_name}</strong>) has no customer order within 7 days of sending. Creator: <strong>${prop.creator_name || 'N/A'}</strong>. Please ensure follow-up with the customer.
          </div>
          <div style="background:white;padding:16px;margin:16px 0;border-left:4px solid #2563eb;border-radius:4px;">
            <p><strong>Proposal Number:</strong> ${prop.proposal_num}</p>
            <p><strong>Enquiry Number:</strong> ${prop.enquiry_number}</p>
            <p><strong>Customer/Organization:</strong> ${prop.proposal_organization_name || 'N/A'}</p>
            <p><strong>Proposal Creator:</strong> ${prop.creator_name || 'N/A'}</p>
            <p><strong>Proposal Sent:</strong> ${new Date(sentDate).toLocaleDateString()}</p>
            <p><strong>Days since proposal sent:</strong> ${prop.days_since_sent}</p>
          </div>
          <p>Please follow up with the creator to ensure customer follow-up and order conversion.</p>
        </div>
        <div style="text-align:center;margin-top:20px;color:#6b7280;font-size:12px;">
          <p>Automated notification from CRM System. Do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `Customer Order Not Received – HOD Alert\n\nDear ${hod.employee_name},\n\nA proposal (${prop.proposal_num}) sent by ${prop.creator_name || 'a team member'} has no customer order within 7 days. Please ensure follow-up.\n\nProposal: ${prop.proposal_num}\nEnquiry: ${prop.enquiry_number}\nCreator: ${prop.creator_name || 'N/A'}\n\n---\nAutomated notification from CRM System. Do not reply.`;

  await transporter.sendMail({
    from: fromAddress(),
    to: hod.employee_email,
    subject: `⚠️ HOD Alert: No customer order for proposal ${prop.proposal_num} (${hod.department_name})`,
    html,
    text,
  });
  console.log(`✅ No-order reminder email sent to HOD ${hod.employee_email}`);
  return true;
}
