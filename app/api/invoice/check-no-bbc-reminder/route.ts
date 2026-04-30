// app/api/invoice/check-no-bbc-reminder/route.ts
/**
 * Check for invoices created 7+ days ago where no BBC (payment/collection) has been created yet.
 * Sends email alert to invoice creator and their department HOD, and creates in-app notifications.
 * Can be called manually or via cron (e.g. daily).
 */
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import nodemailer from 'nodemailer';

const FROM_EMAIL = 'crm@techfluent.in';

interface InvoiceNoBbcRow {
  invoice_id: number;
  invoice_num: string;
  invoice_date: string;
  invoice_created_on: string;
  invoice_created_by: number | null;
  creator_email: string | null;
  creator_name: string | null;
  creator_department_id: number | null;
  creator_department_name: string | null;
  invoice_grand_total: number;
  customer_name: string | null;
  organization_name: string | null;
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
  return await checkAndNotifyNoBbc();
}

export async function POST(req: NextRequest) {
  return await checkAndNotifyNoBbc();
}

async function checkAndNotifyNoBbc() {
  const client = await pool.connect();
  try {
    console.log('🔍 Checking invoices with no BBC after 7 days...');

    const invoiceListResult = await client.query<InvoiceNoBbcRow>(`
      SELECT
        inv.invoice_id,
        inv.invoice_num,
        inv.invoice_date::text,
        inv.invoice_created_on,
        inv.invoice_created_by,
        emp.employee_email AS creator_email,
        emp.employee_first_name || ' ' || emp.employee_last_name AS creator_name,
        emp.department_id AS creator_department_id,
        d.department_name AS creator_department_name,
        inv.invoice_grand_total,
        c.customer_name,
        org.organization_company_name AS organization_name,
        EXTRACT(DAY FROM (NOW() - inv.invoice_created_on))::integer AS days_since_created
      FROM crm_invoice inv
      LEFT JOIN crm_customer c ON c.customer_id = inv.customer_id
      LEFT JOIN crm_organization_info org ON org.organization_id = inv.organization_id
      LEFT JOIN crm_employee emp ON emp.employee_id = inv.invoice_created_by AND emp.employee_date_of_reliving IS NULL
      LEFT JOIN crm_department d ON d.department_id = emp.department_id
      WHERE inv.invoice_created_on <= (NOW() - INTERVAL '7 days')
        AND NOT EXISTS (
          SELECT 1 FROM crm_bbc b WHERE b.invoice_id = inv.invoice_id
        )
      ORDER BY inv.invoice_created_on ASC
    `);

    const invoiceList = invoiceListResult.rows || [];
    console.log(`📊 Found ${invoiceList.length} invoice(s) with no BBC after 7 days`);

    if (invoiceList.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No invoices found without BBC after 7 days',
        count: 0,
      });
    }

    const emailResults: Array<{
      to: string;
      to_name: string;
      role: 'creator' | 'hod';
      invoice_num: string;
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

    for (const inv of invoiceList) {
      const invoiceViewLink = `/invoice/view/${inv.invoice_id}`;
      const notificationTitle = `BBC not created: Invoice ${inv.invoice_num} (${inv.days_since_created} days)`;
      const notificationMessage = `No BBC (payment/collection) has been created for invoice ${inv.invoice_num} within 7 days of creation. Please create BBC entry at the earliest.`;
      const notificationLink = invoiceViewLink;

      if (inv.invoice_created_by && inv.creator_email?.trim()) {
        try {
          if (transporter) {
            const sent = await sendNoBbcEmailToCreator(
              inv.creator_name || 'User',
              inv.creator_email,
              inv
            );
            emailResults.push({
              to: inv.creator_email,
              to_name: inv.creator_name || 'Creator',
              role: 'creator',
              invoice_num: inv.invoice_num,
              success: sent,
              error: sent ? undefined : 'Failed to send email',
            });
          }
          await client.query(
            `INSERT INTO crm_notifications (employee_id, notification_type, notification_title, notification_message, notification_link_url)
             VALUES ($1, $2, $3, $4, $5)`,
            [
              inv.invoice_created_by,
              'invoice_no_bbc_reminder',
              notificationTitle,
              notificationMessage,
              notificationLink,
            ]
          );
          console.log(`✅ In-app notification created for creator (employee_id: ${inv.invoice_created_by})`);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Unknown error';
          emailResults.push({
            to: inv.creator_email,
            to_name: inv.creator_name || 'Creator',
            role: 'creator',
            invoice_num: inv.invoice_num,
            success: false,
            error: msg,
          });
          console.error('❌ Error notifying creator:', err);
        }
      }

      if (inv.creator_department_id != null && inv.creator_department_name) {
        const hodCondition = getHODConditions(
          inv.creator_department_id,
          inv.creator_department_name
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
                const sent = await sendNoBbcEmailToHOD(hod, inv);
                emailResults.push({
                  to: hod.employee_email,
                  to_name: hod.employee_name,
                  role: 'hod',
                  invoice_num: inv.invoice_num,
                  success: sent,
                  error: sent ? undefined : 'Failed to send email',
                });
              }
              await client.query(
                `INSERT INTO crm_notifications (employee_id, notification_type, notification_title, notification_message, notification_link_url)
                 VALUES ($1, $2, $3, $4, $5)`,
                [
                  hod.employee_id,
                  'invoice_no_bbc_reminder',
                  notificationTitle,
                  `Team member's invoice ${inv.invoice_num} has no BBC after 7 days. Creator: ${inv.creator_name || 'N/A'}. Please ensure BBC is created.`,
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
                invoice_num: inv.invoice_num,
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
      message: `Processed ${invoiceList.length} invoice(s) with no BBC after 7 days`,
      count: invoiceList.length,
      email_results: emailResults,
    });
  } catch (error: unknown) {
    console.error('❌ Error in check-no-bbc-reminder:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to check invoice no-BBC reminder',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

async function sendNoBbcEmailToCreator(
  creatorName: string,
  creatorEmail: string,
  inv: InvoiceNoBbcRow
): Promise<boolean> {
  const transporter = getTransporter();
  if (!transporter) return false;
  try {
    await transporter.verify();
  } catch {
    return false;
  }

  const customerOrOrg = inv.customer_name || inv.organization_name || 'N/A';
  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;">
      <div style="max-width:700px;margin:0 auto;padding:20px;">
        <div style="background:#dc2626;color:white;padding:16px;text-align:center;border-radius:8px 8px 0 0;">
          <h2 style="margin:0;">⚠️ BBC Not Created – Reminder</h2>
        </div>
        <div style="background:#f9fafb;padding:20px;">
          <p>Dear ${creatorName},</p>
          <div style="background:#fef3c7;border:1px solid #fbbf24;padding:15px;border-radius:4px;margin:16px 0;">
            <strong>Reminder:</strong> No BBC (Booking, Billing and Collection / payment) has been created for the following invoice within 7 days of creation. Please create the BBC entry at the earliest.
          </div>
          <div style="background:white;padding:16px;margin:16px 0;border-left:4px solid #2563eb;border-radius:4px;">
            <p><strong>Invoice Number:</strong> ${inv.invoice_num}</p>
            <p><strong>Invoice Date:</strong> ${new Date(inv.invoice_date).toLocaleDateString()}</p>
            <p><strong>Customer/Organization:</strong> ${customerOrOrg}</p>
            <p><strong>Grand Total:</strong> ${inv.invoice_grand_total != null ? Number(inv.invoice_grand_total).toLocaleString() : 'N/A'}</p>
            <p><strong>Invoice Created:</strong> ${new Date(inv.invoice_created_on).toLocaleDateString()}</p>
            <p><strong>Days since invoice created:</strong> ${inv.days_since_created}</p>
          </div>
          <p>Please log in to the CRM and create the BBC (payment) entry for this invoice.</p>
        </div>
        <div style="text-align:center;margin-top:20px;color:#6b7280;font-size:12px;">
          <p>Automated notification from CRM System. Do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `BBC Not Created – Reminder\n\nDear ${creatorName},\n\nNo BBC (payment/collection) has been created for invoice ${inv.invoice_num} within 7 days of creation. Please create the BBC entry in the CRM at the earliest.\n\nInvoice: ${inv.invoice_num}\nCustomer: ${customerOrOrg}\nDays since created: ${inv.days_since_created}\n\n---\nAutomated notification from CRM System. Do not reply.`;

  await transporter.sendMail({
    from: fromAddress(),
    to: creatorEmail,
    subject: `⚠️ Reminder: BBC not created for invoice ${inv.invoice_num} (7+ days)`,
    html,
    text,
  });
  console.log(`✅ No-BBC reminder email sent to creator ${creatorEmail}`);
  return true;
}

async function sendNoBbcEmailToHOD(
  hod: HODInfo,
  inv: InvoiceNoBbcRow
): Promise<boolean> {
  const transporter = getTransporter();
  if (!transporter) return false;
  try {
    await transporter.verify();
  } catch {
    return false;
  }

  const customerOrOrg = inv.customer_name || inv.organization_name || 'N/A';
  const html = `
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"></head>
    <body style="font-family:Arial,sans-serif;line-height:1.6;color:#333;">
      <div style="max-width:700px;margin:0 auto;padding:20px;">
        <div style="background:#dc2626;color:white;padding:16px;text-align:center;border-radius:8px 8px 0 0;">
          <h2 style="margin:0;">⚠️ BBC Not Created – HOD Alert</h2>
        </div>
        <div style="background:#f9fafb;padding:20px;">
          <p>Dear ${hod.employee_name},</p>
          <div style="background:#fef3c7;border:1px solid #fbbf24;padding:15px;border-radius:4px;margin:16px 0;">
            <strong>Alert:</strong> An invoice in your department (<strong>${hod.department_name}</strong>) has no BBC (payment/collection) created within 7 days. Creator: <strong>${inv.creator_name || 'N/A'}</strong>. Please ensure the BBC entry is created.
          </div>
          <div style="background:white;padding:16px;margin:16px 0;border-left:4px solid #2563eb;border-radius:4px;">
            <p><strong>Invoice Number:</strong> ${inv.invoice_num}</p>
            <p><strong>Customer/Organization:</strong> ${customerOrOrg}</p>
            <p><strong>Invoice Creator:</strong> ${inv.creator_name || 'N/A'}</p>
            <p><strong>Days since invoice created:</strong> ${inv.days_since_created}</p>
          </div>
          <p>Please follow up with the creator to ensure the BBC is created at the earliest.</p>
        </div>
        <div style="text-align:center;margin-top:20px;color:#6b7280;font-size:12px;">
          <p>Automated notification from CRM System. Do not reply to this email.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `BBC Not Created – HOD Alert\n\nDear ${hod.employee_name},\n\nAn invoice (${inv.invoice_num}) created by ${inv.creator_name || 'a team member'} has no BBC within 7 days. Please ensure BBC is created.\n\nInvoice: ${inv.invoice_num}\nCreator: ${inv.creator_name || 'N/A'}\n\n---\nAutomated notification from CRM System. Do not reply.`;

  await transporter.sendMail({
    from: fromAddress(),
    to: hod.employee_email,
    subject: `⚠️ HOD Alert: BBC not created for invoice ${inv.invoice_num} (${hod.department_name})`,
    html,
    text,
  });
  console.log(`✅ No-BBC reminder email sent to HOD ${hod.employee_email}`);
  return true;
}
