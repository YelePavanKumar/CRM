// app/api/fsn/product-proposal-price/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { ensureFsnAccess } from '../_utils/access';
import nodemailer from 'nodemailer';
import { getCeoNotificationRecipient } from '../../_utils/resolveCeoRecipient';

export async function PUT(request: NextRequest) {
  try {
    const access = await ensureFsnAccess();
    if (!access.allowed) {
      return access.response;
    }

    const body = await request.json();
    const { fsn_product_id, proposal_price, proposal_comments } = body;

    if (!fsn_product_id) {
      return NextResponse.json(
        { success: false, error: 'Product ID is required' },
        { status: 400 }
      );
    }

    // Validate proposal price if provided
    let parsedPrice: number | null = null;
    if (proposal_price !== undefined && proposal_price !== null && proposal_price !== '') {
      parsedPrice = parseFloat(proposal_price.toString());
      if (isNaN(parsedPrice)) {
        return NextResponse.json(
          { success: false, error: 'Invalid proposal price format' },
          { status: 400 }
        );
      }
    }

    const client = await pool.connect();
    let connectionReleased = false;
    
    try {
      await client.query('BEGIN');

      // Get FSN ID and current status from the product
      const productResult = await client.query(
        `SELECT fsn_id FROM crm_fsn_product WHERE fsn_product_id = $1`,
        [fsn_product_id]
      );

      if (productResult.rows.length === 0) {
        await client.query('ROLLBACK');
        client.release();
        connectionReleased = true;
        return NextResponse.json(
          { success: false, error: 'Product not found' },
          { status: 404 }
        );
      }

      const fsn_id = productResult.rows[0].fsn_id;

      // Get current FSN status
      const fsnResult = await client.query(
        `SELECT fsn_flag_status FROM crm_fsn WHERE fsn_id = $1`,
        [fsn_id]
      );

      if (fsnResult.rows.length === 0) {
        await client.query('ROLLBACK');
        client.release();
        connectionReleased = true;
        return NextResponse.json(
          { success: false, error: 'FSN not found' },
          { status: 404 }
        );
      }

      const currentFlagStatus = fsnResult.rows[0].fsn_flag_status;

      // Update the product proposal price
      const result = await client.query(
        `UPDATE crm_fsn_product 
         SET fsn_proposal_price = $1,
             fsn_proposal_price_comments = $2,
             fsn_product_modified_on = NOW()
         WHERE fsn_product_id = $3`,
        [
          parsedPrice,
          proposal_comments && proposal_comments.trim() ? proposal_comments.trim() : null,
          fsn_product_id
        ]
      );

      if (result.rowCount === 0) {
        await client.query('ROLLBACK');
        client.release();
        connectionReleased = true;
        return NextResponse.json(
          { success: false, error: 'Product not found' },
          { status: 404 }
        );
      }

      // If FSN status is "technical approved" (flag_status = 4), update to "waiting for approval" (flag_status = 2)
      if (currentFlagStatus === 4) {
        // Update FSN flag status to 2 (waiting for approval)
        await client.query(
          `UPDATE crm_fsn 
           SET fsn_flag_status = 2, fsn_modified_on = NOW()
           WHERE fsn_id = $1`,
          [fsn_id]
        );

        // Update all product statuses from 'technical approved' to 'waiting for approval'
        await client.query(
          `UPDATE crm_fsn_product 
           SET fsn_status = 'waiting for approval'
           WHERE fsn_id = $1 AND fsn_status = 'technical approved'`,
          [fsn_id]
        );
      }

      await client.query('COMMIT');
      client.release();
      connectionReleased = true;

      // Send email notification to CEO (Sham) if status changed to "waiting for approval"
      if (currentFlagStatus === 4) {
        try {
          // Get a new connection for email operations
          const emailClient = await pool.connect();
          try {
            await sendFSNApprovalNotifications(emailClient, fsn_id);
          } finally {
            emailClient.release();
          }
        } catch (emailError: any) {
          console.error('Error sending approval emails:', emailError);
          // Don't fail the request if email fails
        }
      }

      return NextResponse.json({
        success: true,
        message: currentFlagStatus === 4 ? 'Proposal price saved successfully. FSN status updated to waiting for approval. Email notification sent to CEO.'
           : 'Proposal price updated successfully'
      });

    } catch (error) {
      if (!connectionReleased) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          console.error('Error during rollback:', rollbackError);
        }
        client.release();
      }
      throw error;
    }

  } catch (error: any) {
    console.error('Error updating proposal price:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update proposal price', details: error.message },
      { status: 500 }
    );
  }
}

/**
 * Send email notification to CEO when FSN is sent for approval
 */
async function sendFSNApprovalNotifications(
  connection: any,
  fsnId: number
) {
  try {
    console.log('📧 Starting FSN approval email notification process...');
    console.log('📧 FSN ID:', fsnId);

    // Get FSN details and sum proposal prices from products
    const fsnResult = await connection.query(
      `SELECT 
        f.fsn_id,
        f.fsn_num,
        f.fsn_organization_name,
        f.fsn_contact_name,
        f.fsn_created_by,
        e.employee_first_name || ' ' || e.employee_last_name as creator_name,
        e.employee_email as creator_email,
        COALESCE(SUM(fp.fsn_proposal_price), 0) as fsn_proposal_price
      FROM crm_fsn f
      LEFT JOIN crm_employee e ON f.fsn_created_by = e.employee_id
      LEFT JOIN crm_fsn_product fp ON f.fsn_id = fp.fsn_id
      WHERE f.fsn_id = $1
      GROUP BY f.fsn_id, f.fsn_num, f.fsn_organization_name, f.fsn_contact_name, f.fsn_created_by, creator_name, creator_email`,
      [fsnId]
    );

    if (fsnResult.rows.length === 0) {
      console.log('⚠️ FSN not found');
      return;
    }

    const fsnData = fsnResult.rows[0];

    const ceo = await getCeoNotificationRecipient(connection);

    // Configure email transport
    const smtpHost = process.env.SMTP_HOST || 'mx-s3.vivawebhost.com';
    const smtpPort = parseInt(process.env.SMTP_PORT || '587');
    const smtpUser = process.env.SMTP_USER;
    const smtpPassword = process.env.SMTP_PASSWORD;

    if (!smtpUser || !smtpPassword) {
      console.error('❌ SMTP credentials not configured. Skipping email notifications.');
      return;
    }

    const fromEmail = smtpUser;
    const fromName = process.env.SMTP_FROM_NAME?.trim() || 'CRM';

    console.log('📧 Email will be sent from:', `${fromName} <${fromEmail}>`, '(Reply-To: creator)');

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

    // Send email to CEO
    if (ceo) {
      try {
        const emailHTML = generateFSNApprovalEmailHTML(ceo.name || 'CEO', fsnData);
        const emailText = generateFSNApprovalEmailText(ceo.name || 'CEO', fsnData);

        const mailOptions = {
          from: `"${fromName}" <${fromEmail}>`,
          to: ceo.email,
          subject: `FSN Approval Required: ${fsnData.fsn_num} - ${fsnData.fsn_organization_name}`,
          html: emailHTML,
          text: emailText,
          replyTo: fsnData.creator_email || fromEmail,
        };

        await transporter.sendMail(mailOptions);
        console.log(`✅ Email sent successfully to CEO: ${ceo.email}`);
      } catch (error: any) {
        console.error('❌ Failed to send email to CEO:', error.message);
        // Continue with other emails even if CEO email fails
      }
    } else {
      console.log('⚠️ CEO not found or has no email, skipping CEO notification');
    }

    console.log('✅ FSN approval email notification process completed');
  } catch (error: any) {
    console.error('❌ Error in FSN approval email notification:', error);
    // Don't throw - email failures shouldn't break the process
  }
}

/**
 * Generate HTML email content for FSN approval notification
 */
function generateFSNApprovalEmailHTML(recipientName: string, fsnData: any): string {
  const proposalPrice = fsnData.fsn_proposal_price ? `₹${parseFloat(fsnData.fsn_proposal_price).toLocaleString('en-IN')}` 
     : 'Not specified';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background-color: #2563eb; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
    .content { background-color: #f9fafb; padding: 20px; border: 1px solid #e5e7eb; }
    .details { background-color: white; padding: 15px; margin: 15px 0; border-radius: 5px; border-left: 4px solid #2563eb; }
    .detail-row { margin: 10px 0; }
    .label { font-weight: bold; color: #4b5563; }
    .value { color: #111827; }
    .proposal-price { font-size: 18px; font-weight: bold; color: #059669; }
    .footer { text-align: center; padding: 20px; color: #6b7280; font-size: 12px; }
    .button { display: inline-block; padding: 12px 24px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>FSN Approval Required</h1>
    </div>
    <div class="content">
      <p>Dear ${recipientName},</p>
      
      <p>A Feasibility Study Note (FSN) has been submitted and requires your approval.</p>
      
      <div class="details">
        <div class="detail-row">
          <span class="label">FSN Number:</span>
          <span class="value">${fsnData.fsn_num || 'N/A'}</span>
        </div>
        <div class="detail-row">
          <span class="label">Customer Name:</span>
          <span class="value">${fsnData.fsn_organization_name || 'N/A'}</span>
        </div>
        ${fsnData.fsn_contact_name ? `
        <div class="detail-row">
          <span class="label">Contact Name:</span>
          <span class="value">${fsnData.fsn_contact_name}</span>
        </div>
        ` : ''}
        <div class="detail-row">
          <span class="label">Proposal Price:</span>
          <span class="value proposal-price">${proposalPrice}</span>
        </div>
        <div class="detail-row">
          <span class="label">Created By:</span>
          <span class="value">${fsnData.creator_name || 'N/A'}</span>
        </div>
      </div>
      
      <p><strong>Action Required:</strong></p>
      <p>Please review the FSN and provide your approval in the CRM system. The FSN is waiting for your approval.</p>
      
      <p>You can access the FSN approval page in the CRM system to review and approve.</p>
      
      <p>Thank you for your attention.</p>
    </div>
    <div class="footer">
      <p>This email was sent automatically by the CRM System.</p>
      <p>Please do not reply to this email.</p>
    </div>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Generate plain text email content for FSN approval notification
 */
function generateFSNApprovalEmailText(recipientName: string, fsnData: any): string {
  const proposalPrice = fsnData.fsn_proposal_price ? `₹${parseFloat(fsnData.fsn_proposal_price).toLocaleString('en-IN')}` 
     : 'Not specified';

  return `
FSN Approval Required

Dear ${recipientName},

A Feasibility Study Note (FSN) has been submitted and requires your approval.

FSN Details:
- FSN Number: ${fsnData.fsn_num || 'N/A'}
- Customer Name: ${fsnData.fsn_organization_name || 'N/A'}
${fsnData.fsn_contact_name ? `- Contact Name: ${fsnData.fsn_contact_name}` : ''}
- Proposal Price: ${proposalPrice}
- Created By: ${fsnData.creator_name || 'N/A'}

Action Required:
Please review the FSN and provide your approval in the CRM system. The FSN is waiting for your approval.

You can access the FSN approval page in the CRM system to review and approve.

Thank you for your attention.

---
This email was sent automatically by the CRM System.
Please do not reply to this email.
  `.trim();
}

