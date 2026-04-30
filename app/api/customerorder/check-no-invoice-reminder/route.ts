// app/api/customerorder/check-no-invoice-reminder/route.ts
/**
 * Check for customer orders where review has been done but no invoice created within 7 days of (latest) review.
 * Sends email alert to order creator and their department HOD, and creates in-app notifications.
 * Can be called manually or via cron (e.g. daily).
 */
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import nodemailer from 'nodemailer';

const FROM_EMAIL = 'crm@techfluent.in';

interface OrderNoInvoiceRow {
  customerorder_id: number;
  customerorder_num: string;
  customerorder_date: string;
  latest_review_on: string;
  customerorder_created_by: number | null;
  creator_email: string | null;
  creator_name: string | null;
  creator_department_id: number | null;
  creator_department_name: string | null;
  customerorder_organization_name: string | null;
  enquiry_number: string | null;
  days_since_review: number;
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
  return await checkAndNotifyNoInvoice();
}

export async function POST(req: NextRequest) {
  return await checkAndNotifyNoInvoice();
}

async function checkAndNotifyNoInvoice() {
  const client = await pool.connect();
  try {
    console.log('🔍 Checking customer orders (review done) with no invoice after 7 days...');

    // Orders that have at least one review, latest review 7+ days ago, and no invoice
    const orderListResult = await client.query<OrderNoInvoiceRow>(`
      SELECT
        co.customerorder_id,
        co.customerorder_num,
        co.customerorder_date::text,
        latest.review_submitted_on::text AS latest_review_on,
        co.customerorder_created_by,
        emp.employee_email AS creator_email,
        emp.employee_first_name || ' ' || emp.employee_last_name AS creator_name,
        emp.department_id AS creator_department_id,
        d.department_name AS creator_department_name,
        p.proposal_organization_name AS customerorder_organization_name,
        e.enquiry_number,
        EXTRACT(DAY FROM (NOW() - latest.review_submitted_on))::integer AS days_since_review
      FROM crm_customerorder co
      INNER JOIN (
        SELECT customerorder_id, MAX(review_submitted_on) AS review_submitted_on
        FROM crm_customerorder_reviews
        WHERE review_submitted_on IS NOT NULL
        GROUP BY customerorder_id
      ) latest ON latest.customerorder_id = co.customerorder_id
      LEFT JOIN crm_proposals p ON p.proposal_id = co.proposal_id
      LEFT JOIN crm_enquiry e ON e.enquiry_id = co.enquiry_id
      LEFT JOIN crm_employee emp ON emp.employee_id = co.customerorder_created_by AND emp.employee_date_of_reliving IS NULL
      LEFT JOIN crm_department d ON d.department_id = emp.department_id
      WHERE latest.review_submitted_on <= (NOW() - INTERVAL '7 days')
        AND NOT EXISTS (
          SELECT 1 FROM crm_invoice i WHERE i.customerorder_id = co.customerorder_id
        )
      ORDER BY latest.review_submitted_on ASC
    `);

    const orderList = orderListResult.rows || [];
    console.log(`📊 Found ${orderList.length} customer order(s) with review done but no invoice after 7 days`);

    if (orderList.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No customer orders found (review done) without invoice after 7 days',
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
      const invoiceAddLink = `/invoice/add?customerorder_id=${order.customerorder_id}`;
      const notificationTitle = `Invoice not created: Order ${order.customerorder_num} (${order.days_since_review} days since review)`;
      const notificationMessage = `Customer order ${order.customerorder_num} was reviewed but no invoice has been created within 7 days. Please create the invoice at the earliest.`;
      const notificationLink = invoiceAddLink;

      if (order.customerorder_created_by && order.creator_email?.trim()) {
        try {
          if (transporter) {
            const sent = await sendNoInvoiceEmailToCreator(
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
              'customerorder_no_invoice_reminder',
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
                const sent = await sendNoInvoiceEmailToHOD(hod, order);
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
                  'customerorder_no_invoice_reminder',
                  notificationTitle,
                  `Team member's customer order ${order.customerorder_num} has no invoice after 7 days since review. Creator: ${order.creator_name || 'N/A'}. Please ensure invoice is created.`,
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
      message: `Processed ${orderList.length} customer order(s) with no invoice after 7 days since review`,
      count: orderList.length,
      email_results: emailResults,
    });
  } catch (error: unknown) {
    console.error('❌ Error in check-no-invoice-reminder:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to check customer order no-invoice reminder',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

async function sendNoInvoiceEmailToCreator(
  creatorName: string,
  creatorEmail: string,
  order: OrderNoInvoiceRow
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
          <h2 style="margin:0;">⚠️ Invoice Not Created – Reminder</h2>
        </div>
        <div style="background:#f9fafb;padding:20px;">
          <p>Dear ${creatorName},</p>
          <div style="background:#fef3c7;border:1px solid #fbbf24;padding:15px;border-radius:4px;margin:16px 0;">
            <strong>Reminder:</strong> Customer order review was completed but no invoice has been created within 7 days. Please create the invoice at the earliest.
          </div>
          <div style="background:white;padding:16px;margin:16px 0;border-left:4px solid #2563eb;border-radius:4px;">
            <p><strong>Order Number:</strong> ${order.customerorder_num}</p>
            <p><strong>Enquiry Number:</strong> ${order.enquiry_number || 'N/A'}</p>
            <p><strong>Customer/Organization:</strong> ${order.customerorder_organization_name || 'N/A'}</p>
            <p><strong>Order Date:</strong> ${new Date(order.customerorder_date).toLocaleDateString()}</p>
            <p><strong>Latest Review On:</strong> ${new Date(order.latest_review_on).toLocaleDateString()}</p>
            <p><strong>Days since review:</strong> ${order.days_since_review}</p>
          </div>
          <p>Please log in to the CRM and create the invoice for this customer order.</p>
        </div>
        <div style="text-align:center;margin-top:20px;color:#6b7280;font-size:12px;">
          <p>Automated notification from CRM System. Do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `Invoice Not Created – Reminder\n\nDear ${creatorName},\n\nCustomer order ${order.customerorder_num} was reviewed but no invoice has been created within 7 days. Please create the invoice in the CRM at the earliest.\n\nOrder: ${order.customerorder_num}\nEnquiry: ${order.enquiry_number || 'N/A'}\nCustomer: ${order.customerorder_organization_name || 'N/A'}\nDays since review: ${order.days_since_review}\n\n---\nAutomated notification from CRM System. Do not reply.`;

  await transporter.sendMail({
    from: fromAddress(),
    to: creatorEmail,
    subject: `⚠️ Reminder: Invoice not created for order ${order.customerorder_num} (7+ days since review)`,
    html,
    text,
  });
  console.log(`✅ No-invoice reminder email sent to creator ${creatorEmail}`);
  return true;
}

async function sendNoInvoiceEmailToHOD(
  hod: HODInfo,
  order: OrderNoInvoiceRow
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
          <h2 style="margin:0;">⚠️ Invoice Not Created – HOD Alert</h2>
        </div>
        <div style="background:#f9fafb;padding:20px;">
          <p>Dear ${hod.employee_name},</p>
          <div style="background:#fef3c7;border:1px solid #fbbf24;padding:15px;border-radius:4px;margin:16px 0;">
            <strong>Alert:</strong> A customer order in your department (<strong>${hod.department_name}</strong>) was reviewed but no invoice has been created within 7 days. Creator: <strong>${order.creator_name || 'N/A'}</strong>. Please ensure the invoice is created.
          </div>
          <div style="background:white;padding:16px;margin:16px 0;border-left:4px solid #2563eb;border-radius:4px;">
            <p><strong>Order Number:</strong> ${order.customerorder_num}</p>
            <p><strong>Enquiry Number:</strong> ${order.enquiry_number || 'N/A'}</p>
            <p><strong>Customer/Organization:</strong> ${order.customerorder_organization_name || 'N/A'}</p>
            <p><strong>Order Creator:</strong> ${order.creator_name || 'N/A'}</p>
            <p><strong>Days since review:</strong> ${order.days_since_review}</p>
          </div>
          <p>Please follow up with the creator to ensure the invoice is created at the earliest.</p>
        </div>
        <div style="text-align:center;margin-top:20px;color:#6b7280;font-size:12px;">
          <p>Automated notification from CRM System. Do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `Invoice Not Created – HOD Alert\n\nDear ${hod.employee_name},\n\nA customer order (${order.customerorder_num}) created by ${order.creator_name || 'a team member'} was reviewed but has no invoice within 7 days. Please ensure invoice is created.\n\nOrder: ${order.customerorder_num}\nEnquiry: ${order.enquiry_number || 'N/A'}\nCreator: ${order.creator_name || 'N/A'}\n\n---\nAutomated notification from CRM System. Do not reply.`;

  await transporter.sendMail({
    from: fromAddress(),
    to: hod.employee_email,
    subject: `⚠️ HOD Alert: Invoice not created for order ${order.customerorder_num} (${hod.department_name})`,
    html,
    text,
  });
  console.log(`✅ No-invoice reminder email sent to HOD ${hod.employee_email}`);
  return true;
}
