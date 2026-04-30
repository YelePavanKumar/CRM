// app/api/fsn/unassigned/assign/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';

import nodemailer from 'nodemailer';
import { cookies } from 'next/headers';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { fsn_product_id, employee_id, hod_department_id, is_hr_or_top_management } = body;

    if (!fsn_product_id || !employee_id) {
      return NextResponse.json(
        { error: 'FSN product ID and employee ID are required' },
        { status: 400 }
      );
    }

    // For HR and Top Management, skip department checks
    const isAdmin = is_hr_or_top_management === true;

    let verifyQuery = '';
    let verifyParams: any[] = [];

    if (isAdmin) {
      // For HR/Top Management: just verify FSN exists and is unassigned
      verifyQuery = `SELECT fp.fsn_product_id, fp.fsn_department_id, e.department_id as employee_dept
       FROM crm_fsn_product fp
       INNER JOIN crm_employee e ON e.employee_id = $1
       WHERE fp.fsn_product_id = $2
         AND fp.fsn_product_assign_to IS NULL`;
      verifyParams = [employee_id, fsn_product_id];
    } else {
      // For HODs: verify FSN belongs to their department and is unassigned
      if (!hod_department_id) {
        return NextResponse.json(
          { error: 'HOD department ID is required for non-admin users' },
          { status: 400 }
        );
      }
      verifyQuery = `SELECT fp.fsn_product_id, fp.fsn_department_id, e.department_id as employee_dept
       FROM crm_fsn_product fp
       INNER JOIN crm_employee e ON e.employee_id = $1
       WHERE fp.fsn_product_id = $2
         AND fp.fsn_department_id = $3
         AND fp.fsn_product_assign_to IS NULL`;
      verifyParams = [employee_id, fsn_product_id, hod_department_id];
    }

    const verifyResult = await pool.query(verifyQuery, verifyParams);

    if (verifyResult.rows.length === 0) {
      return NextResponse.json(
        { error: 'FSN product not found or already assigned' + (!isAdmin ? ', or does not belong to this department'  : '') },
        { status: 404 }
      );
    }

    // For HODs, verify employee belongs to their department
    // For HR/Top Management, skip this check
    if (!isAdmin) {
      const employeeDept = verifyResult.rows[0].employee_dept;
      const hodDeptId = typeof hod_department_id === 'string' ? parseInt(hod_department_id, 10) : Number(hod_department_id);
      const employeeDeptNum = employeeDept != null ? (typeof employeeDept === 'string' ? parseInt(employeeDept, 10) : Number(employeeDept)) : null;
      
      if (employeeDeptNum === null || employeeDeptNum !== hodDeptId) {
        console.log('Department mismatch check:', {
          employeeDept,
          employeeDeptNum,
          hod_department_id,
          hodDeptId,
          match: employeeDeptNum === hodDeptId
        });
        return NextResponse.json(
          { error: 'Employee does not belong to this department' },
          { status: 403 }
        );
      }
    }

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Assign the FSN product to the employee
      await client.query(
        `UPDATE crm_fsn_product
         SET fsn_product_assign_to = $1,
             fsn_product_flag_status = 1,
             fsn_status = 'feasibility analysis'
         WHERE fsn_product_id = $2`,
        [employee_id, fsn_product_id]
      );

      // Update the parent FSN flag status to indicate technical review
      await client.query(
        `UPDATE crm_fsn
         SET fsn_flag_status = 1
         WHERE fsn_id = (
           SELECT fsn_id FROM crm_fsn_product WHERE fsn_product_id = $1
         )`,
        [fsn_product_id]
      );

      await client.query('COMMIT');

      // Get assigner's information from cookies
      let assignerName = 'Department HOD';
      let assignerEmail: string | null = null;
      try {
        const cookieStore = await cookies();
        const assignerIdStr = cookieStore.get('employee_id')?.value;
        if (assignerIdStr) {
          const assignerId = parseInt(assignerIdStr);
          const assignerResult = await client.query(
            `SELECT 
              employee_first_name || ' ' || employee_last_name as employee_name,
              employee_email
            FROM crm_employee
            WHERE employee_id = $1`,
            [assignerId]
          );
          if (assignerResult.rows.length > 0) {
            assignerName = assignerResult.rows[0].employee_name || assignerName;
            assignerEmail = assignerResult.rows[0].employee_email || null;
          }
        }
      } catch (error) {
        console.error('Error fetching assigner information:', error);
      }

      // Send email notification to the assigned employee
      console.log('📧 Preparing to send assignment email notification...');
      console.log('📧 FSN Product ID:', fsn_product_id);
      console.log('📧 Employee ID:', employee_id);
      console.log('📧 Assigner Name:', assignerName);
      console.log('📧 Assigner Email:', assignerEmail || 'N/A');
      
      try {
        await sendFSNAssignmentNotification(
          {
            fsnProductId: fsn_product_id,
            employeeId: employee_id,
            assignerName,
            assignerEmail
          }
        );
        console.log('✅ Email notification process completed');
      } catch (emailError) {
        // Log error but don't fail the assignment
        console.error('❌ Error sending FSN assignment notification:', emailError);
        console.error('❌ Error details:', emailError instanceof Error ? emailError.message  : String(emailError));
        console.error('❌ Error stack:', emailError instanceof Error ? emailError.stack  : 'N/A');
      }

      return NextResponse.json({
        success: true,
        message: 'FSN assigned to employee successfully',
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error assigning FSN:', error);
    return NextResponse.json(
      { error: 'Failed to assign FSN' },
      { status: 500 }
    );
  }
}

/**
 * Send email notification to employee when assigned to FSN product
 */
async function sendFSNAssignmentNotification(
  data: {
    fsnProductId: number;
    employeeId: number;
    assignerName: string;
    assignerEmail: string | null;
  }
) {
  try {
    console.log('📧 Starting FSN assignment email notification...');
    console.log('📧 FSN Product ID:', data.fsnProductId);
    console.log('📧 Employee ID:', data.employeeId);

    // Fetch FSN and product details
    console.log('📧 Fetching FSN and product details for product ID:', data.fsnProductId);
    const fsnResult = await pool.query(
      `SELECT 
        f.fsn_id,
        f.fsn_num,
        f.fsn_date,
        f.fsn_organization_name,
        f.fsn_contact_name,
        fp.fsn_product_id,
        p.product_name,
        p.product_code,
        fp.fsn_product_qty,
        d.department_name
      FROM crm_fsn_product fp
      INNER JOIN crm_fsn f ON fp.fsn_id = f.fsn_id
      INNER JOIN crm_product p ON fp.product_id = p.product_id
      LEFT JOIN crm_department d ON fp.fsn_department_id = d.department_id
      WHERE fp.fsn_product_id = $1`,
      [data.fsnProductId]
    );

    const fsnRowsArray = Array.isArray(fsnResult.rows) ? fsnResult.rows : [];
    console.log(`📧 FSN query returned ${fsnRowsArray.length} result(s)`);

    if (fsnRowsArray.length === 0) {
      console.log('⚠️ FSN product not found for product ID:', data.fsnProductId);
      return;
    }

    const fsnData = fsnRowsArray[0];
    console.log('📧 FSN Data:', {
      fsn_id: fsnData.fsn_id,
      fsn_num: fsnData.fsn_num,
      product_name: fsnData.product_name,
      department_name: fsnData.department_name
    });

    // Fetch employee details
    console.log('📧 Fetching employee details for employee ID:', data.employeeId);
    const employeeResult = await pool.query(
      `SELECT 
        employee_id,
        employee_email,
        employee_first_name || ' ' || employee_last_name as employee_name,
        employee_designation
      FROM crm_employee
      WHERE employee_id = $1
        AND employee_date_of_reliving IS NULL
        AND employee_email IS NOT NULL`,
      [data.employeeId]
    );

    const employeeRowsArray = Array.isArray(employeeResult.rows) ? employeeResult.rows : [];
    console.log(`📧 Employee query returned ${employeeRowsArray.length} result(s)`);

    if (employeeRowsArray.length === 0) {
      console.log('⚠️ Employee not found or has no email for employee ID:', data.employeeId);
      return;
    }

    const employee = employeeRowsArray[0];
    console.log(`📧 Found employee: ${employee.employee_name} (${employee.employee_email})`);
    console.log(`📧 Employee Designation: ${employee.employee_designation || 'N/A'}`);

    // Configure email transport
    const smtpHost = process.env.SMTP_HOST || 'mx-s3.vivawebhost.com';
    const smtpPort = parseInt(process.env.SMTP_PORT || '587');
    const smtpUser = process.env.SMTP_USER;
    const smtpPassword = process.env.SMTP_PASSWORD;

    if (!smtpUser || !smtpPassword) {
      console.error('❌ SMTP credentials not configured. Skipping email notification.');
      return;
    }

    // Use assigner's email as from address, fallback to system email
    const fromEmail = data.assignerEmail || smtpUser;
    const fromName = data.assignerName || 'CRM System';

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
    const emailHTML = generateFSNAssignmentEmailHTML(employee.employee_name, fsnData as any, data.assignerName);
    const emailText = generateFSNAssignmentEmailText(employee.employee_name, fsnData as any, data.assignerName);

    const mailOptions = {
      from: `"${fromName}" <${fromEmail}>`,
      to: employee.employee_email,
      subject: `FSN Assigned to You: ${fsnData.fsn_num} - ${fsnData.product_name}`,
      html: emailHTML,
      text: emailText,
      replyTo: data.assignerEmail || fromEmail,
    };

    console.log(`📧 Attempting to send email to employee: ${employee.employee_email}`);
    console.log(`📧 Email from: ${fromName} <${fromEmail}>`);
    console.log(`📧 Email subject: ${mailOptions.subject}`);
    
    const emailResult = await transporter.sendMail(mailOptions);
    console.log(`✅ Email sent successfully to employee: ${employee.employee_email}`);
    console.log(`📧 Email message ID: ${emailResult.messageId}`);

  } catch (error: any) {
    console.error('❌ Error in FSN assignment email notification:', error);
    console.error('❌ Error details:', error.message);
    // Don't throw - email failures shouldn't break assignment
  }
}

/**
 * Generate HTML email content for FSN assignment notification
 */
function generateFSNAssignmentEmailHTML(
  employeeName: string,
  fsnData: {
    fsn_id: number;
    fsn_num: string;
    fsn_date: string;
    fsn_organization_name: string;
    fsn_contact_name: string;
    product_name: string;
    product_code: string;
    fsn_product_qty: number;
    department_name: string;
  },
  assignerName: string
): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #2563eb; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background-color: #f9fafb; padding: 20px; }
        .info-box { background-color: white; padding: 20px; margin: 20px 0; border-left: 4px solid #2563eb; border-radius: 4px; }
        .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 12px; }
        .highlight { background-color: #eff6ff; padding: 15px; border-radius: 4px; margin: 15px 0; }
        .action-box { background-color: #fef3c7; padding: 15px; border-left: 4px solid #f59e0b; border-radius: 4px; margin: 15px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h2>FSN Assigned to You - Action Required</h2>
        </div>
        <div class="content">
          <p>Dear ${employeeName},</p>
          
          <div class="info-box">
            <p>You have been assigned to a Feasibility Study Note (FSN) product. Please review and complete the technical feasibility analysis.</p>
          </div>

          <div class="highlight">
            <p><strong>FSN Details:</strong></p>
            <ul style="margin: 10px 0; padding-left: 20px;">
              <li><strong>FSN Number:</strong> ${fsnData.fsn_num}</li>
              <li><strong>FSN ID:</strong> ${fsnData.fsn_id}</li>
              <li><strong>FSN Date:</strong> ${new Date(fsnData.fsn_date).toLocaleDateString('en-IN')}</li>
              <li><strong>Customer Name:</strong> ${fsnData.fsn_organization_name}</li>
              ${fsnData.fsn_contact_name ? `<li><strong>Contact Name:</strong> ${fsnData.fsn_contact_name}</li>` : ''}
              <li><strong>Department:</strong> ${fsnData.department_name || 'N/A'}</li>
            </ul>
          </div>

          <div class="highlight">
            <p><strong>Product Details:</strong></p>
            <ul style="margin: 10px 0; padding-left: 20px;">
              <li><strong>Product Name:</strong> ${fsnData.product_name}</li>
              <li><strong>Product Code:</strong> ${fsnData.product_code || 'N/A'}</li>
              <li><strong>Quantity:</strong> ${fsnData.fsn_product_qty}</li>
            </ul>
          </div>

          <div class="action-box">
            <p><strong>Action Required:</strong></p>
            <p>Please review the FSN and complete the technical feasibility analysis for the assigned product. You can access the FSN details in the CRM system.</p>
          </div>

          <p>Thank you for your attention.</p>
        </div>
        <div class="footer">
          <p>This email was sent by ${assignerName} through the CRM System.</p>
          ${assignerName !== 'Department HOD' ? `<p>You can reply directly to this email to contact ${assignerName}.</p>` : ''}
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Generate plain text email content for FSN assignment notification
 */
function generateFSNAssignmentEmailText(
  employeeName: string,
  fsnData: {
    fsn_id: number;
    fsn_num: string;
    fsn_date: string;
    fsn_organization_name: string;
    fsn_contact_name: string;
    product_name: string;
    product_code: string;
    fsn_product_qty: number;
    department_name: string;
  },
  assignerName: string
): string {
  return `
FSN Assigned to You - Action Required

Dear ${employeeName},

You have been assigned to a Feasibility Study Note (FSN) product. Please review and complete the technical feasibility analysis.

FSN Details:
- FSN Number: ${fsnData.fsn_num}
- FSN ID: ${fsnData.fsn_id}
- FSN Date: ${new Date(fsnData.fsn_date).toLocaleDateString('en-IN')}
- Customer Name: ${fsnData.fsn_organization_name}
${fsnData.fsn_contact_name ? `- Contact Name: ${fsnData.fsn_contact_name}` : ''}
- Department: ${fsnData.department_name || 'N/A'}

Product Details:
- Product Name: ${fsnData.product_name}
- Product Code: ${fsnData.product_code || 'N/A'}
- Quantity: ${fsnData.fsn_product_qty}

Action Required:
Please review the FSN and complete the technical feasibility analysis for the assigned product. You can access the FSN details in the CRM system.

Thank you for your attention.

---
This email was sent by ${assignerName} through the CRM System.
${assignerName !== 'Department HOD' ? `You can reply directly to this email to contact ${assignerName}.` : ''}
  `.trim();
}

