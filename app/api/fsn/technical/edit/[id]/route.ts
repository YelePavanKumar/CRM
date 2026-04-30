// app/api/fsn/technical/edit/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from "../../../../../lib/db";

import { cookies } from "next/headers";
import nodemailer from "nodemailer";

interface FSNData {
  fsn_id: number;
  fsn_branch_id: number | null;
  enquiry_id: number | null;
  enquiry_name: string | null;
  enquiry_contact_name: string | null;
  enquiry_organization_name: string | null;
  enquiry_branch_id: number | null;
  branch_id: number | null;
  branch_name: string | null;
  [key: string]: any; // For other FSN fields
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const fsnId = Number(id);

    if (!fsnId) {
      return NextResponse.json({ error: "Invalid FSN ID" }, { status: 400 });
    }

    const client = await pool.connect();
    try {
      const fsnResult = await client.query(
        `SELECT 
          f.*,
          e.enquiry_name,
          e.enquiry_contact_name,
          e.enquiry_organization_name,
          e.enquiry_branch_id,
          b.branch_short_name as branch_name,
          b.branch_id
         FROM crm_fsn f
         LEFT JOIN crm_enquiry e ON f.enquiry_id = e.enquiry_id
         LEFT JOIN crm_branch b ON b.branch_id = COALESCE(f.fsn_branch_id, e.enquiry_branch_id)
         WHERE f.fsn_id = $1`,
        [fsnId]
      );

      const fsnData = (fsnResult.rows[0] as FSNData) || null;

      if (!fsnData) {
        return NextResponse.json({ error: "FSN not found" }, { status: 404 });
      }

      const resolvedBranchId =
        fsnData.fsn_branch_id ??
        fsnData.branch_id ??
        fsnData.enquiry_branch_id ??
        null;

      const responseData = {
        ...fsnData,
        fsn_branch_id: resolvedBranchId,
        branch_id: resolvedBranchId,
      };

      delete (responseData as any).enquiry_branch_id;

      return NextResponse.json(responseData);
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("❌ Error fetching FSN:", error);
    return NextResponse.json({ error: "Failed to fetch FSN" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const fsnId = Number(id);
    const body = await req.json();

    if (!fsnId) {
      return NextResponse.json({ error: "Invalid FSN ID" }, { status: 400 });
    }

    const {
      fsn_enquiry_date,
      fsn_date,
      fsn_organization_name,
      fsn_contact_name,
      fsn_target_date,
      fsn_required_delivery_schedules,
      fsn_test_procedures,
      fsn_branch_id, // Add this
      send_to_technical,
      submitted_product_ids
    } = body;

    const submittedProductIds = Array.isArray(submitted_product_ids)
      ? submitted_product_ids
          .map((value: unknown) => {
            const parsed = Number(value);
            return Number.isFinite(parsed) ? parsed : null;
          })
          .filter((value): value is number => value !== null)
      : [];

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const updateQuery = `
        UPDATE crm_fsn 
        SET 
          enquiry_date = $1,
          fsn_date = $2,
          fsn_organization_name = $3,
          fsn_contact_name = $4,
          fsn_target_date = $5,
          fsn_required_delivery_schedules = $6,
          fsn_test_procedures = $7,
          fsn_branch_id = $8,
          fsn_flag_status = $9,
          fsn_modified_on = NOW()
        WHERE fsn_id = $10
      `;

      // When submitting for approval from technical edit, set flag_status = 1
      // This ensures it appears in "Tech FSN Approval" list (which requires flag_status = 1 with products having 'waiting for approval')
      // When saving as draft, keep flag_status = 1 (already in technical)
      const flagStatus = 1;

      await client.query(updateQuery, [
        fsn_enquiry_date,
        fsn_date,
        fsn_organization_name,
        fsn_contact_name,
        fsn_target_date,
        fsn_required_delivery_schedules,
        fsn_test_procedures,
        fsn_branch_id || null, // Add this parameter
        flagStatus,
        fsnId,
      ]);

      if (send_to_technical) {
        // Update all products with 'feasibility analysis' status to 'waiting for Tech Approval'
        // If submittedProductIds is provided, only update those specific products
        // Otherwise, update all products with the specified statuses
        let updateQuery = `
          UPDATE crm_fsn_product
          SET fsn_status = 'waiting for Tech Approval'
          WHERE fsn_id = $1
            AND fsn_status IN ('feasibility analysis', 'assign employee', 'submitted to technical')
        `;
        const updateParams: number[] = [fsnId];

        if (submittedProductIds.length > 0) {
          // Only update products that are in the submitted list
          // Number parameters starting from $2 (since $1 is used for fsn_id)
          const placeholders = submittedProductIds.map((_, index) => `$${index + 2}`).join(',');
          updateQuery += ` AND fsn_product_id IN (${placeholders})`;
          updateParams.push(...submittedProductIds);
        }
        // If submittedProductIds is empty, update all products with the specified statuses

        await client.query(updateQuery, updateParams);
      }

      await client.query('COMMIT');
      client.release();

      // Send email notifications if submitting for technical approval
      // Do this after releasing the connection to avoid holding it too long
      if (send_to_technical) {
        // Send emails asynchronously without blocking the response
        // Pass submitted product IDs to determine which departments need notifications
        sendTechnicalSubmissionEmails(fsnId, submittedProductIds).catch((emailError) => {
          console.error('❌ Error sending email notifications:', emailError);
          // Don't fail the request if email fails
        });
      }

      return NextResponse.json({ message: "FSN updated successfully" });
    } catch (error) {
      await client.query('ROLLBACK');
      client.release();
      throw error;
    }
  } catch (error) {
    console.error("❌ Error updating FSN:", error);
    return NextResponse.json({ error: "Failed to update FSN" }, { status: 500 });
  }
}

/**
 * Send email notifications to technical approvers when FSN is submitted for technical approval
 * Only sends emails to HODs of departments that have products in the submission
 */
async function sendTechnicalSubmissionEmails(fsnId: number, submittedProductIds: number[] = []) {
  const client = await pool.connect();
  try {
    console.log('📧 Starting technical submission email notifications...');

    // Get submitter's email from session
    const cookieStore = await cookies();
    const employeeIdStr = cookieStore.get('employee_id')?.value;
    
    if (!employeeIdStr) {
      console.warn('⚠️ No employee_id in session. Skipping email notifications.');
      return;
    }

    const submitterEmployeeId = parseInt(employeeIdStr);
    if (isNaN(submitterEmployeeId)) {
      console.warn('⚠️ Invalid employee_id in session. Skipping email notifications.');
      return;
    }

    // Get submitter's details
    const submitterResult = await client.query(
      `SELECT employee_email, employee_first_name || ' ' || employee_last_name as full_name
       FROM crm_employee
       WHERE employee_id = $1
       AND employee_date_of_reliving IS NULL`,
      [submitterEmployeeId]
    );

    if (submitterResult.rows.length === 0) {
      console.warn('⚠️ Submitter not found. Skipping email notifications.');
      return;
    }

    const submitterEmail = submitterResult.rows[0].employee_email;
    const submitterName = submitterResult.rows[0].full_name || 'Technical Employee';

    if (!submitterEmail) {
      console.warn('⚠️ Submitter email not found. Skipping email notifications.');
      return;
    }

    // Get FSN details
    const fsnResult = await client.query(
      `SELECT f.fsn_id, f.fsn_num, f.fsn_organization_name, f.fsn_contact_name,
              e.enquiry_number
       FROM crm_fsn f
       LEFT JOIN crm_enquiry e ON f.enquiry_id = e.enquiry_id
       WHERE f.fsn_id = $1`,
      [fsnId]
    );

    if (fsnResult.rows.length === 0) {
      console.warn('⚠️ FSN not found. Skipping email notifications.');
      return;
    }

    const fsnData = fsnResult.rows[0];
    const fsnNum = fsnData.fsn_num || `FSN-${fsnId}`;
    const fsnOrganizationName = fsnData.fsn_organization_name || 'N/A';
    const enquiryNumber = fsnData.enquiry_number || 'N/A';

    // Get departments of submitted products (those with status 'feasibility analysis' or 'waiting for Tech Approval')
    let departmentQuery = `
      SELECT DISTINCT fp.fsn_department_id, d.department_name
      FROM crm_fsn_product fp
      LEFT JOIN crm_department d ON fp.fsn_department_id = d.department_id
      WHERE fp.fsn_id = $1
        AND fp.fsn_status IN ('feasibility analysis', 'waiting for Tech Approval', 'assign employee', 'submitted to technical')
    `;
    let departmentParams: any[] = [fsnId];

    // If specific product IDs were submitted, filter by those
    if (submittedProductIds.length > 0) {
      const placeholders = submittedProductIds.map((_, index) => `$${index + 2}`).join(',');
      departmentQuery += ` AND fp.fsn_product_id IN (${placeholders})`;
      departmentParams.push(...submittedProductIds);
    }

    const departmentResult = await client.query(
      departmentQuery,
      departmentParams
    );
    const departmentRows = departmentResult.rows;

    if (departmentRows.length === 0) {
      console.warn('⚠️ No departments found for submitted products. Skipping email notifications.');
      return;
    }

    // Get unique department IDs
    const departmentIds = departmentRows
      .map(row => row.fsn_department_id)
      .filter(id => id !== null && id !== undefined);
    
    const departmentNames = departmentRows
      .map(row => row.department_name?.toLowerCase() || '')
      .filter(name => name !== '');

    console.log('📧 Departments involved:', departmentIds, departmentNames);

    // Build query to get HODs based on department and designation mapping:
    // Application → Associate Director
    // R&D (department_id = 4) → Director
    // Software Development (department_id = 1) → Director
    const approverConditions: string[] = [];
    const approverParams: any[] = [];

    // Check for Application department (by name or by checking if any department name is 'application')
    const hasApplicationDept = departmentNames.some(name => name === 'application') || 
                                departmentRows.some(row => row.department_name?.toLowerCase() === 'application');
    
    if (hasApplicationDept) {
      // Application department → Associate Director
      approverConditions.push(`(LOWER(d.department_name) = 'application' AND LOWER(e.employee_designation) = 'associate director')`);
    }

    // Check for R&D department (department_id = 4)
    if (departmentIds.includes(4)) {
      // R&D → Director
      approverConditions.push(`(e.department_id = 4 AND LOWER(e.employee_designation) = 'director')`);
    }

    // Check for Software Development department (department_id = 1)
    if (departmentIds.includes(1)) {
      // Software Development → Director
      approverConditions.push(`(e.department_id = 1 AND LOWER(e.employee_designation) = 'director')`);
    }

    if (approverConditions.length === 0) {
      console.warn('⚠️ No matching HOD conditions found. Skipping email notifications.');
      return;
    }

    // Get technical approvers (HODs) based on department mapping
    const approverQuery = `
      SELECT employee_email, employee_first_name || ' ' || employee_last_name as full_name,
             employee_designation, d.department_name, d.department_id
      FROM crm_employee e
      LEFT JOIN crm_department d ON e.department_id = d.department_id
      WHERE e.employee_date_of_reliving IS NULL
        AND e.employee_email IS NOT NULL
        AND (${approverConditions.join(' OR ')})
      ORDER BY e.department_id, e.employee_designation
    `;

    const approverResult = await client.query(
      approverQuery,
      approverParams
    );
    const approverRows = approverResult.rows;

    if (approverRows.length === 0) {
      console.warn('⚠️ No technical approvers found for the involved departments. Skipping email notifications.');
      return;
    }

    console.log(`📧 Found ${approverRows.length} approver(s) to notify`);

    // Configure email transport
    const smtpHost = process.env.SMTP_HOST || 'mx-s3.vivawebhost.com';
    const smtpPort = parseInt(process.env.SMTP_PORT || '587');
    const smtpUser = process.env.SMTP_USER;
    const smtpPassword = process.env.SMTP_PASSWORD;

    if (!smtpUser || !smtpPassword) {
      console.error('❌ SMTP credentials not configured. Skipping email notifications.');
      return;
    }

    // Validate submitter email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(submitterEmail.trim())) {
      console.error('❌ Invalid submitter email format. Skipping email notifications.');
      return;
    }

    // Use submitter's email as from address
    const fromEmail = submitterEmail.trim();
    const fromName = submitterName;

    console.log('📧 Email will be sent from submitter:', fromName, '<' + fromEmail + '>');

    const transportConfig = {
      host: smtpHost,
      port: smtpPort,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: smtpUser,
        pass: smtpPassword,
      },
      tls: {
        rejectUnauthorized: false,
      },
    };

    const transporter = nodemailer.createTransport(transportConfig);

    // Verify SMTP connection
    try {
      await transporter.verify();
      console.log('✅ SMTP connection verified');
    } catch (verifyError: any) {
      console.error('❌ SMTP verification failed:', verifyError.message);
      return;
    }

    // Generate email content
    const emailHTML = generateTechnicalSubmissionEmailHTML(
      fsnNum,
      fsnOrganizationName,
      enquiryNumber,
      submitterName
    );
    const emailText = generateTechnicalSubmissionEmailText(
      fsnNum,
      fsnOrganizationName,
      enquiryNumber,
      submitterName
    );

    // Send email to each technical approver
    const emailPromises = approverRows.map(async (approver) => {
      const approverEmail = approver.employee_email?.trim();
      const approverName = approver.full_name || 'Technical Approver';

      if (!approverEmail || !emailRegex.test(approverEmail)) {
        console.warn(`⚠️ Skipping invalid approver email: ${approverEmail}`);
        return;
      }

      const mailOptions = {
        from: `"${fromName}" <${fromEmail}>`,
        to: approverEmail,
        subject: `FSN Submitted for Technical Approval: ${fsnNum}`,
        html: emailHTML,
        text: emailText,
        replyTo: fromEmail,
      };

      try {
        console.log(`📧 Sending email to approver: ${approverName} <${approverEmail}>`);
        const emailResult = await transporter.sendMail(mailOptions);
        console.log(`✅ Email sent successfully to ${approverEmail}`);
        console.log(`📧 Email message ID: ${emailResult.messageId}`);
        return { success: true, email: approverEmail };
      } catch (error: any) {
        console.error(`❌ Error sending email to ${approverEmail}:`, error.message);
        return { success: false, email: approverEmail, error: error.message };
      }
    });

    const results = await Promise.all(emailPromises);
    const successCount = results.filter((r): r is { success: boolean; email: string; error?: string } => r !== undefined && r.success).length;
    console.log(`📧 Email notification summary: ${successCount} of ${approverRows.length} emails sent successfully`);

  } catch (error: any) {
    console.error('❌ Error in technical submission email notifications:', error);
    // Don't throw - email failures shouldn't break the submission
  } finally {
    client.release();
  }
}

/**
 * Generate HTML email content for technical submission notification
 */
function generateTechnicalSubmissionEmailHTML(
  fsnNum: string,
  organizationName: string,
  enquiryNumber: string,
  submitterName: string
): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>FSN Submitted for Technical Approval</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
        <h2 style="color: #007bff; margin-top: 0;">📋 FSN Submitted for Technical Approval</h2>
        <p style="margin: 0; font-size: 16px;">Dear Technical Approver,</p>
      </div>
      
      <div style="background-color: #ffffff; padding: 20px; border: 1px solid #dee2e6; border-radius: 8px; margin-bottom: 20px;">
        <p>A new FSN has been submitted for technical approval by <strong>${submitterName}</strong>.</p>
        
        <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
          <h3 style="margin-top: 0; color: #495057;">FSN Details:</h3>
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; font-weight: bold; width: 40%;">FSN Number:</td>
              <td style="padding: 8px 0;">${fsnNum || 'N/A'}</td>
            </tr>
            ${enquiryNumber !== 'N/A' ? `
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Enquiry Number:</td>
              <td style="padding: 8px 0;">${enquiryNumber}</td>
            </tr>
            ` : ''}
            ${organizationName ? `
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Organization:</td>
              <td style="padding: 8px 0;">${organizationName}</td>
            </tr>
            ` : ''}
            <tr>
              <td style="padding: 8px 0; font-weight: bold;">Submitted By:</td>
              <td style="padding: 8px 0;">${submitterName}</td>
            </tr>
          </table>
        </div>
        
        <p style="margin-top: 20px;">Please review the FSN and provide your technical approval.</p>
        
        <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #dee2e6;">
          <p style="color: #6c757d; font-size: 14px; margin: 0;">This is an automated notification from the CRM System.</p>
        </div>
      </div>
    </body>
    </html>
  `.trim();
}

/**
 * Generate plain text email content for technical submission notification
 */
function generateTechnicalSubmissionEmailText(
  fsnNum: string,
  organizationName: string,
  enquiryNumber: string,
  submitterName: string
): string {
  return `
FSN Submitted for Technical Approval

Dear Technical Approver,

A new FSN has been submitted for technical approval by ${submitterName}.

FSN Details:
- FSN Number: ${fsnNum || 'N/A'}
${enquiryNumber !== 'N/A' ? `- Enquiry Number: ${enquiryNumber}\n` : ''}${organizationName ? `- Organization: ${organizationName}\n` : ''}- Submitted By: ${submitterName}

Please review the FSN and provide your technical approval.

This is an automated notification from the CRM System.
  `.trim();
}