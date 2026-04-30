// app/api/customerorder/check-no-review-reminder/route.ts
/**
 * Check for customer orders created 7+ days ago where no review has been submitted yet.
 * Sends email alert to order creator and their department HOD, and creates in-app notifications.
 * Can be called manually or via cron (e.g. daily).
 */
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import nodemailer from 'nodemailer';

const FROM_EMAIL = 'crm@techfluent.in';

interface OrderNoReviewRow {
  customerorder_id: number;
  customerorder_num: string;
  customerorder_date: string;
  customerorder_created_on: string;
  customerorder_created_by: number | null;
  creator_email: string | null;
  creator_name: string | null;
  creator_department_id: number | null;
  creator_department_name: string | null;
  customerorder_organization_name: string | null;
  enquiry_number: string | null;
  days_since_created: number;
}

interface HODInfo {
  employee_id: number;
  employee_email: string;
  employee_name: string;
  department_id: number;
  department_name: string;
}

/**
 * HOD mapping (same as check-stale-enquiries and other reminders):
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
  return await checkAndNotifyNoReview();
}

export async function POST(req: NextRequest) {
  return await checkAndNotifyNoReview();
}

async function checkAndNotifyNoReview() {
  const client = await pool.connect();
  try {
    console.log('🔍 Checking customer orders with no review after 7 days...');

    // Orders created 7+ days ago with no row in crm_customerorder_reviews (no review submitted)
    const orderListResult = await client.query<OrderNoReviewRow>(`
      SELECT
        co.customerorder_id,
        co.customerorder_num,
        co.customerorder_date::text,
        co.customerorder_created_on,
        co.customerorder_created_by,
        emp.employee_email AS creator_email,
        emp.employee_first_name || ' ' || emp.employee_last_name AS creator_name,
        emp.department_id AS creator_department_id,
        d.department_name AS creator_department_name,
        p.proposal_organization_name AS customerorder_organization_name,
        e.enquiry_number,
        EXTRACT(DAY FROM (NOW() - co.customerorder_created_on))::integer AS days_since_created
      FROM crm_customerorder co
      LEFT JOIN crm_proposals p ON p.proposal_id = co.proposal_id
      LEFT JOIN crm_enquiry e ON e.enquiry_id = co.enquiry_id
      LEFT JOIN crm_employee emp ON emp.employee_id = co.customerorder_created_by AND emp.employee_date_of_reliving IS NULL
      LEFT JOIN crm_department d ON d.department_id = emp.department_id
      WHERE co.customerorder_created_on <= (NOW() - INTERVAL '7 days')
        AND NOT EXISTS (
          SELECT 1 FROM crm_customerorder_reviews r WHERE r.customerorder_id = co.customerorder_id
        )
      ORDER BY co.customerorder_created_on ASC
    `);

    const orderList = orderListResult.rows || [];
    console.log(`📊 Found ${orderList.length} customer order(s) with no review after 7 days`);

    if (orderList.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No customer orders found without review after 7 days',
        count: 0,
      });
    }

    const emailResults: Array<{
      to: string;
      to_name: string;
      role: 'creator' | 'hod';
      customerorder_num: string;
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

    for (const order of orderList) {
      const orderViewLink = `/customerorder/view/${order.customerorder_id}`;
      const notificationTitle = `Customer order review pending: ${order.customerorder_num} (${order.days_since_created} days)`;
      const notificationMessage = `Customer order ${order.customerorder_num} has not been reviewed within 7 days of creation. Please complete technical/commercial review at the earliest.`;
      const notificationLink = orderViewLink;

      if (order.customerorder_created_by && order.creator_email?.trim()) {
        try {
          if (transporter) {
            const sent = await sendNoReviewEmailToCreator(
              order.creator_name || 'User',
              order.creator_email,
              order
            );
            emailResults.push({
              to: order.creator_email,
              to_name: order.creator_name || 'Creator',
              role: 'creator',
              customerorder_num: order.customerorder_num,
              success: sent,
              error: sent ? undefined : 'Failed to send email',
            });
          }
          await client.query(
            `INSERT INTO crm_notifications (employee_id, notification_type, notification_title, notification_message, notification_link_url)
             VALUES ($1, $2, $3, $4, $5)`,
            [
              order.customerorder_created_by,
              'customerorder_no_review_reminder',
              notificationTitle,
              notificationMessage,
              notificationLink,
            ]
          );
          console.log(`✅ In-app notification created for creator (employee_id: ${order.customerorder_created_by})`);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Unknown error';
          emailResults.push({
            to: order.creator_email,
            to_name: order.creator_name || 'Creator',
            role: 'creator',
            customerorder_num: order.customerorder_num,
            success: false,
            error: msg,
          });
          console.error('❌ Error notifying creator:', err);
        }
      }

      if (order.creator_department_id != null && order.creator_department_name) {
        const hodCondition = getHODConditions(
          order.creator_department_id,
          order.creator_department_name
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
                const sent = await sendNoReviewEmailToHOD(hod, order);
                emailResults.push({
                  to: hod.employee_email,
                  to_name: hod.employee_name,
                  role: 'hod',
                  customerorder_num: order.customerorder_num,
                  success: sent,
                  error: sent ? undefined : 'Failed to send email',
                });
              }
              await client.query(
                `INSERT INTO crm_notifications (employee_id, notification_type, notification_title, notification_message, notification_link_url)
                 VALUES ($1, $2, $3, $4, $5)`,
                [
                  hod.employee_id,
                  'customerorder_no_review_reminder',
                  notificationTitle,
                  `Team member's customer order ${order.customerorder_num} has no review after 7 days. Creator: ${order.creator_name || 'N/A'}. Please ensure review is completed.`,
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
                customerorder_num: order.customerorder_num,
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
      message: `Processed ${orderList.length} customer order(s) with no review after 7 days`,
      count: orderList.length,
      email_results: emailResults,
    });
  } catch (error: unknown) {
    console.error('❌ Error in check-no-review-reminder:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to check customer order no-review reminder',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

async function sendNoReviewEmailToCreator(
  creatorName: string,
  creatorEmail: string,
  order: OrderNoReviewRow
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
          <h2 style="margin:0;">⚠️ Customer Order Review Pending – Reminder</h2>
        </div>
        <div style="background:#f9fafb;padding:20px;">
          <p>Dear ${creatorName},</p>
          <div style="background:#fef3c7;border:1px solid #fbbf24;padding:15px;border-radius:4px;margin:16px 0;">
            <strong>Reminder:</strong> Customer order review (technical/commercial) has not been completed for the following order within 7 days of creation. Please ensure the review is done at the earliest.
          </div>
          <div style="background:white;padding:16px;margin:16px 0;border-left:4px solid #2563eb;border-radius:4px;">
            <p><strong>Order Number:</strong> ${order.customerorder_num}</p>
            <p><strong>Enquiry Number:</strong> ${order.enquiry_number || 'N/A'}</p>
            <p><strong>Customer/Organization:</strong> ${order.customerorder_organization_name || 'N/A'}</p>
            <p><strong>Order Date:</strong> ${new Date(order.customerorder_date).toLocaleDateString()}</p>
            <p><strong>Order Created:</strong> ${new Date(order.customerorder_created_on).toLocaleDateString()}</p>
            <p><strong>Days since order created:</strong> ${order.days_since_created}</p>
          </div>
          <p>Please log in to the CRM and complete the customer order review (Technical / Commercial) as required.</p>
        </div>
        <div style="text-align:center;margin-top:20px;color:#6b7280;font-size:12px;">
          <p>Automated notification from CRM System. Do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `Customer Order Review Pending – Reminder\n\nDear ${creatorName},\n\nCustomer order ${order.customerorder_num} has not been reviewed within 7 days of creation. Please complete the technical/commercial review in the CRM at the earliest.\n\nOrder: ${order.customerorder_num}\nEnquiry: ${order.enquiry_number || 'N/A'}\nCustomer: ${order.customerorder_organization_name || 'N/A'}\nDays since created: ${order.days_since_created}\n\n---\nAutomated notification from CRM System. Do not reply.`;

  await transporter.sendMail({
    from: fromAddress(),
    to: creatorEmail,
    subject: `⚠️ Reminder: Customer order ${order.customerorder_num} review pending (7+ days)`,
    html,
    text,
  });
  console.log(`✅ No-review reminder email sent to creator ${creatorEmail}`);
  return true;
}

async function sendNoReviewEmailToHOD(
  hod: HODInfo,
  order: OrderNoReviewRow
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
          <h2 style="margin:0;">⚠️ Customer Order Review Pending – HOD Alert</h2>
        </div>
        <div style="background:#f9fafb;padding:20px;">
          <p>Dear ${hod.employee_name},</p>
          <div style="background:#fef3c7;border:1px solid #fbbf24;padding:15px;border-radius:4px;margin:16px 0;">
            <strong>Alert:</strong> A customer order in your department (<strong>${hod.department_name}</strong>) has no review completed within 7 days of creation. Creator: <strong>${order.creator_name || 'N/A'}</strong>. Please ensure technical/commercial review is completed.
          </div>
          <div style="background:white;padding:16px;margin:16px 0;border-left:4px solid #2563eb;border-radius:4px;">
            <p><strong>Order Number:</strong> ${order.customerorder_num}</p>
            <p><strong>Enquiry Number:</strong> ${order.enquiry_number || 'N/A'}</p>
            <p><strong>Customer/Organization:</strong> ${order.customerorder_organization_name || 'N/A'}</p>
            <p><strong>Order Creator:</strong> ${order.creator_name || 'N/A'}</p>
            <p><strong>Days since order created:</strong> ${order.days_since_created}</p>
          </div>
          <p>Please follow up with the creator to ensure the customer order review is completed at the earliest.</p>
        </div>
        <div style="text-align:center;margin-top:20px;color:#6b7280;font-size:12px;">
          <p>Automated notification from CRM System. Do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `Customer Order Review Pending – HOD Alert\n\nDear ${hod.employee_name},\n\nA customer order (${order.customerorder_num}) created by ${order.creator_name || 'a team member'} has no review within 7 days. Please ensure review is completed.\n\nOrder: ${order.customerorder_num}\nEnquiry: ${order.enquiry_number || 'N/A'}\nCreator: ${order.creator_name || 'N/A'}\n\n---\nAutomated notification from CRM System. Do not reply.`;

  await transporter.sendMail({
    from: fromAddress(),
    to: hod.employee_email,
    subject: `⚠️ HOD Alert: Customer order ${order.customerorder_num} review pending (${hod.department_name})`,
    html,
    text,
  });
  console.log(`✅ No-review reminder email sent to HOD ${hod.employee_email}`);
  return true;
}
