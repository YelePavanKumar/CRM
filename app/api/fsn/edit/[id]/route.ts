// app/api/fsn/edit/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import { ensureFsnAccess } from '../../_utils/access';
import nodemailer from 'nodemailer';
import { getCeoNotificationRecipient } from '../../../_utils/resolveCeoRecipient';

// GET - Fetch FSN by ID
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await ensureFsnAccess();
    if (!access.allowed) {
      return access.response;
    }

    const { id: fsnId } = await params;
    
    if (!fsnId) {
      return NextResponse.json(
        { error: 'FSN ID is required' },
        { status: 400 }
      );
    }

    const deriveFsnStatus = (flagStatus: number) => {
      switch (flagStatus) {
        case 0:
          return 'draft';
        case 1:
          return 'feasibility analysis';
        case 2:
          return 'waiting for approval';
        case 3:
          return 'approved';
        default:
          return 'draft';
      }
    };

    const client = await pool.connect();

    try {
      // 1. Get FSN main data with branch information and commercial fields
      const fsnResult = await client.query(
        `SELECT 
          f.*,
          CASE
            WHEN f.fsn_flag_status = 0 THEN 'draft'
            WHEN f.fsn_flag_status = 2 THEN 'waiting for approval'
            WHEN f.fsn_flag_status = 3 THEN 'approved'
            WHEN EXISTS (
              SELECT 1 FROM crm_fsn_product fp_stage
              WHERE fp_stage.fsn_id = f.fsn_id
                AND fp_stage.fsn_status = 'assign employee'
            ) THEN 'assign employee'
            WHEN EXISTS (
              SELECT 1 FROM crm_fsn_product fp_stage
              WHERE fp_stage.fsn_id = f.fsn_id
                AND fp_stage.fsn_status = 'feasibility analysis'
            ) THEN 'feasibility analysis'
            ELSE 'submitted to technical'
          END AS fsn_status,
          e.enquiry_name,
          e.enquiry_organization_name,
          e.enquiry_contact_name,
          b.branch_short_name as branch_name,
          b.branch_id
        FROM crm_fsn f
        LEFT JOIN crm_enquiry e ON f.enquiry_id = e.enquiry_id
        LEFT JOIN crm_branch b ON f.fsn_branch_id = b.branch_id
        WHERE f.fsn_id = $1`,
        [fsnId]
      );
      const fsnRows = fsnResult.rows;

      if (fsnRows.length === 0) {
        return NextResponse.json(
          { error: 'FSN not found' },
          { status: 404 }
        );
      }

      const fsn = fsnRows[0];

      // 2. Get FSN products with product details
      const productResult = await client.query(
        `SELECT 
          fp.*,
          p.product_name,
          p.product_type,
          p.product_model_number as product_model_num,
          p.product_uom
        FROM crm_fsn_product fp
        LEFT JOIN crm_product p ON fp.product_id = p.product_id
        WHERE fp.fsn_id = $1`,
        [fsnId]
      );
      const productRows = productResult.rows;

      // 3. Get attachments for each product
      const products = [];
      for (const product of productRows) {
        const attachmentResult = await client.query(
          `SELECT * FROM crm_fsn_attachment 
           WHERE fsn_product_id = $1`,
          [product.fsn_product_id]
        );
        const attachmentRows = attachmentResult.rows;

        products.push({
          ...product,
          department_id: product.fsn_department_id,
          employee_id: product.fsn_product_assign_to,
          attachments: attachmentRows.map((att: any) => ({
            id: att.fsn_attachment_id,
            name: att.fsn_attachment_file_name,
            size: att.fsn_attachment_file_size,
            type: att.fsn_attachment_file_type,
            url: att.fsn_attachment_file_url
          }))
        });
      }

      return NextResponse.json({
        ...fsn,
        products: products
      });

    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error fetching FSN:', error);
    return NextResponse.json(
      { error: 'Failed to fetch FSN', details: error instanceof Error ? error.message  : 'Unknown error' },
      { status: 500 }
    );
  }
}

// PUT - Update FSN
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await ensureFsnAccess();
    if (!access.allowed) {
      return access.response;
    }

    const employeeId = access.employeeId;
    const { id: fsnId } = await params;
    const body = await req.json();
    const {
      enquiry_number,
      fsn_enquiry_date,
      fsn_num,
      fsn_date,
      fsn_organization_name,
      fsn_contact_name,
      fsn_target_date,
      fsn_required_delivery_schedules,
      fsn_test_procedures,
      fsn_branch_id,
      fsn_payment_terms,
      fsn_delivery_schedules,
      fsn_statutory_remarks,
      fsn_other_info,
      products,
      send_to_technical = false,
      send_to_nishanth_sham = false,
      proposal_price,
      proposal_comments
    } = body;

    if (!fsnId) {
      return NextResponse.json(
        { error: 'FSN ID is required' },
        { status: 400 }
      );
    }

    if (!enquiry_number) {
      return NextResponse.json(
        { error: 'Enquiry number is required' },
        { status: 400 }
      );
    }

    if (!fsn_num) {
      return NextResponse.json(
        { error: 'FSN number is required' },
        { status: 400 }
      );
    }

    if (!products || products.length === 0) {
      return NextResponse.json(
        { error: 'At least one product is required' },
        { status: 400 }
      );
    }

    // Determine if this is a commercial FSN (not technical)
    // Commercial FSN: products don't have departments OR send_to_nishanth_sham is true
    const isCommercialFSN = send_to_nishanth_sham || 
      (products && products.length > 0 && products.every((p: any) => !p.department_id));

    // Validate commercial fields are mandatory only for commercial FSN
    if (isCommercialFSN) {
      if (!fsn_payment_terms || !fsn_payment_terms.trim()) {
        return NextResponse.json(
          { error: 'Payment Terms is required' },
          { status: 400 }
        );
      }

      if (!fsn_delivery_schedules || !fsn_delivery_schedules.trim()) {
        return NextResponse.json(
          { error: 'Delivery Schedules is required' },
          { status: 400 }
        );
      }

      if (!fsn_statutory_remarks || !fsn_statutory_remarks.trim()) {
        return NextResponse.json(
          { error: 'Statutory Remarks is required' },
          { status: 400 }
        );
      }

      if (!fsn_other_info || !fsn_other_info.trim()) {
        return NextResponse.json(
          { error: 'Other Info is required' },
          { status: 400 }
        );
      }
    }

    const deriveFsnStatus = (flagStatus: number, productPayload: any[]) => {
      if (flagStatus === 3) return 'approved';
      if (flagStatus === 2) return 'waiting for approval';
      if (flagStatus === 1) {
        const statuses = (productPayload || []).map((p: any) => p.fsn_status || p.status || '').filter(Boolean);
        if (statuses.includes('feasibility analysis')) return 'feasibility analysis';
        if (statuses.includes('assign employee')) return 'assign employee';
        if (statuses.includes('submitted to technical')) return 'submitted to technical';
        if (statuses.includes('waiting for approval')) return 'waiting for approval';
        if (statuses.includes('approved')) return 'approved';
        if (statuses.includes('rejected')) return 'rejected';
        return 'feasibility analysis';
      }
      return 'draft';
    };

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Check if FSN exists
      const existingFsnResult = await client.query(
        'SELECT fsn_flag_status FROM crm_fsn WHERE fsn_id = $1',
        [fsnId]
      );
      const existingFsn = existingFsnResult.rows;

      if (existingFsn.length === 0) {
        return NextResponse.json(
          { error: 'FSN not found' },
          { status: 404 }
        );
      }

      const currentFlagStatus = existingFsn[0].fsn_flag_status;
      const isAlreadySent = currentFlagStatus !== 0;

      // Parse proposal price to decimal if provided
      const fsnProposalPrice = proposal_price && proposal_price.trim() 
        ? parseFloat(proposal_price.trim()) 
        : null;

      // If FSN has already been sent to technical, preserve the status and ignore send_to_technical flag
      // If FSN is still in draft, allow sending to technical or nishanth and sham
      const product_status = isAlreadySent ? undefined // Don't change product status if already sent
         : (send_to_technical ? 'assign employee'  : 'draft');
      
      // Determine flag_status based on send_to_technical and send_to_nishanth_sham
      let fsn_flag_status = isAlreadySent 
        ? currentFlagStatus // Preserve existing status if already sent
        : (send_to_technical ? 1 : 0); // 0 = Marketing, 1 = Technical in progress
      
      // If sending to nishanth and sham with proposal price, set status to 2 (waiting for approval)
      if (send_to_nishanth_sham && fsnProposalPrice !== null) {
        fsn_flag_status = 2; // 2 = Waiting for approval (nishanth and sham)
      }

      // 1. Update FSN main table with branch_id and commercial fields (proposal_price is in crm_fsn_product)
      await client.query(
        `UPDATE crm_fsn SET 
          enquiry_id = $1,
          enquiry_date = $2,
          fsn_num = $3,
          fsn_date = $4,
          fsn_organization_name = $5,
          fsn_contact_name = $6,
          fsn_target_date = $7,
          fsn_required_delivery_schedules = $8,
          fsn_test_procedures = $9,
          fsn_branch_id = $10,
          fsn_payment_terms = $11,
          fsn_delivery_schedules = $12,
          fsn_statutory_remarks = $13,
          fsn_other_info = $14,
          fsn_flag_status = $15,
          fsn_modified_on = NOW(),
          fsn_modified_by = $16
        WHERE fsn_id = $17`,
        [
          enquiry_number,
          fsn_enquiry_date || null,
          fsn_num,
          fsn_date || null,
          fsn_organization_name || null,
          fsn_contact_name || null,
          fsn_target_date || null,
          fsn_required_delivery_schedules || null,
          fsn_test_procedures || null,
          fsn_branch_id || null,
          fsn_payment_terms || null,
          fsn_delivery_schedules || null,
          fsn_statutory_remarks || null,
          fsn_other_info || null,
          fsn_flag_status,
          employeeId,
          fsnId
        ]
      );

      // 2. Update products with per-product proposal prices
      for (const product of products) {
        if (product.id) {
          // Parse proposal price and comments for this product
          const productProposalPrice = (product as any).proposal_price && (product as any).proposal_price.trim() 
            ? parseFloat((product as any).proposal_price.trim()) 
            : null;
          const productProposalComments = (product as any).proposal_comments && (product as any).proposal_comments.trim() 
            ? (product as any).proposal_comments.trim() 
            : null;

          // If FSN is already sent, only update fields without changing status
          if (isAlreadySent) {
            await client.query(
              `UPDATE crm_fsn_product
               SET fsn_product_qty = $1,
                   fsn_product_feasibility = $2,
                   fsn_product_bom_cost = $3,
                   fsn_product_comments = $4,
                   fsn_department_id = $5,
                   fsn_product_assign_to = $6,
                   fsn_proposal_price = $7,
                   fsn_proposal_price_comments = $8
               WHERE fsn_product_id = $9 AND fsn_id = $10`,
              [
                product.fsn_product_qty || 0,
                product.fsn_feasibility || null,
                product.fsn_bom_cost || null,
                product.fsn_comments || null,
                product.department_id || null,
                product.employee_id || null,
                productProposalPrice,
                productProposalComments,
                product.id,
                fsnId
              ]
            );
          } else {
            // If FSN is still in draft, allow status changes
            await client.query(
              `UPDATE crm_fsn_product
               SET fsn_product_qty = $1,
                   fsn_product_feasibility = $2,
                   fsn_product_bom_cost = $3,
                   fsn_product_comments = $4,
                   fsn_status = CASE WHEN fsn_status IN ('draft', 'assign employee', 'feasibility analysis', 'submitted to technical') THEN $5 ELSE fsn_status END,
                   fsn_product_flag_status = $6,
                   fsn_department_id = $7,
                   fsn_product_assign_to = $8,
                   fsn_proposal_price = $9,
                   fsn_proposal_price_comments = $10
               WHERE fsn_product_id = $11 AND fsn_id = $12`,
              [
                product.fsn_product_qty || 0,
                product.fsn_feasibility || null,
                product.fsn_bom_cost || null,
                product.fsn_comments || null,
                product_status,
                fsn_flag_status,
                product.department_id || null,
                product.employee_id || null,
                productProposalPrice,
                productProposalComments,
                product.id,
                fsnId
              ]
            );
          }

          // Handle attachments update
          if (product.attachments && Array.isArray(product.attachments)) {
            const existingAttachmentsResult = await client.query(
              'SELECT fsn_attachment_id FROM crm_fsn_attachment WHERE fsn_product_id = $1',
              [product.id]
            );
            const existingAttachments = existingAttachmentsResult.rows;

            interface Attachment {
              id: number;
              name: string;
              size: number;
              type: string;
              url: string;
            }
            const newAttachmentIds = (product.attachments as Attachment[])
              .filter((att: Attachment) => att.id)
              .map((att: Attachment) => att.id);

            for (const existing of existingAttachments) {
              if (!newAttachmentIds.includes(existing.fsn_attachment_id)) {
                await client.query(
                  'DELETE FROM crm_fsn_attachment WHERE fsn_attachment_id = $1',
                  [existing.fsn_attachment_id]
                );
              }
            }

            for (const attachment of product.attachments) {
              if (!attachment.id) {
                await client.query(
                  `INSERT INTO crm_fsn_attachment (
                    fsn_id,
                    fsn_product_id,
                    fsn_attachment_file_name,
                    fsn_attachment_file_size,
                    fsn_attachment_file_type,
                    fsn_attachment_file_url,
                    fsn_attachment_uploaded_by
                  ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                  [
                    fsnId,
                    product.id,
                    attachment.name || null,
                    attachment.size || null,
                    attachment.type || null,
                    attachment.url || null,
                    employeeId
                  ]
                );
              }
            }
          }
        } else {
          const productResult = await client.query(
            `INSERT INTO crm_fsn_product (
              fsn_id,
              product_id,
              fsn_product_qty,
              fsn_product_feasibility,
              fsn_product_bom_cost,
              fsn_product_comments,
              fsn_status,
              fsn_product_flag_status,
              fsn_department_id,
              fsn_product_assign_to
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING fsn_product_id`,
            [
              fsnId,
              product.crmtf_product_id || null,
              product.fsn_product_qty || 0,
              product.feasibility || null,
              product.bom_cost || null,
              product.fsn_comments || null,
              product_status,
              fsn_flag_status,
              product.department_id || null,
              product.employee_id || null
            ]
          );

          const newProductId = productResult.rows[0].fsn_product_id;

          if (product.attachments && Array.isArray(product.attachments) && product.attachments.length > 0) {
            for (const attachment of product.attachments) {
              await client.query(
                `INSERT INTO crm_fsn_attachment (
                  fsn_id,
                  fsn_product_id,
                  fsn_attachment_file_name,
                  fsn_attachment_file_size,
                  fsn_attachment_file_type,
                  fsn_attachment_file_url,
                  fsn_attachment_uploaded_by
                ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [
                  fsnId,
                  newProductId,
                  attachment.name || null,
                  attachment.size || null,
                  attachment.type || null,
                  attachment.url || null,
                  employeeId
                ]
              );
            }
          }
        }
      }

      await client.query('COMMIT');

      // Send email notification to CEO (Sham) if send_to_nishanth_sham is true
      if (send_to_nishanth_sham && fsnProposalPrice !== null) {
        try {
          await sendFSNApprovalNotifications(parseInt(fsnId));
        } catch (emailError: any) {
          console.error('Error sending approval emails:', emailError);
          // Don't fail the request if email fails
        }
      }
      
      return NextResponse.json({ 
        message: isAlreadySent ? 'FSN updated successfully'
           : (send_to_technical ? 'FSN submitted to technical department successfully' 
               : 'FSN updated successfully'),
        fsnId: fsnId,
        status: deriveFsnStatus(fsn_flag_status, products),
        flag_status: fsn_flag_status
      });
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('FSN update failed:', error);
    return NextResponse.json(
      { error: 'Failed to update FSN', details: error instanceof Error ? error.message  : 'Unknown error' },
      { status: 500 }
    );
  }
}

// DELETE - Delete FSN (only if draft)
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: fsnId } = await params;
    
    if (!fsnId) {
      return NextResponse.json(
        { error: 'FSN ID is required' },
        { status: 400 }
      );
    }

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const existingFsnResult = await client.query(
        'SELECT fsn_flag_status FROM crm_fsn WHERE fsn_id = $1',
        [fsnId]
      );
      const existingFsn = existingFsnResult.rows;

      if (existingFsn.length === 0) {
        return NextResponse.json(
          { error: 'FSN not found' },
          { status: 404 }
        );
      }

      if (existingFsn[0].fsn_flag_status !== 0) {
        return NextResponse.json(
          { error: 'Only draft FSNs can be deleted' },
          { status: 400 }
        );
      }

      await client.query(
        'DELETE FROM crm_fsn_attachment WHERE fsn_id = $1',
        [fsnId]
      );

      await client.query(
        'DELETE FROM crm_fsn_product WHERE fsn_id = $1',
        [fsnId]
      );

      await client.query(
        'DELETE FROM crm_fsn WHERE fsn_id = $1',
        [fsnId]
      );

      await client.query('COMMIT');
      
      return NextResponse.json({ 
        message: 'FSN deleted successfully',
        fsnId: fsnId
      });
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('FSN deletion failed:', error);
    return NextResponse.json(
      { error: 'Failed to delete FSN', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

/**
 * Send email notification to CEO when FSN is sent for approval
 */
async function sendFSNApprovalNotifications(
  fsnId: number
) {
  try {
    console.log('📧 Starting FSN approval email notification process...');
    console.log('📧 FSN ID:', fsnId);

    // Get FSN details and sum proposal prices from products
    const fsnResult = await pool.query(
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
    const fsnRows = fsnResult.rows;

    if (fsnRows.length === 0) {
      console.log('⚠️ FSN not found');
      return;
    }

    const fsnData = fsnRows[0];

    const ceo = await getCeoNotificationRecipient(pool);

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