// app/api/proposal/add/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { checkProposalAuthorization } from '../_utils/auth';
import { sendProposalCeoApprovalRequestEmail, type ProposalCeoEmailResult } from '../_utils/ceoApprovalEmail';

interface ProductPayload {
  crmtf_product_id: number;
  proposal_product_qty: number;
  proposal_unit_price: number;
  proposal_subtotal?: number;
  proposal_gst_rate?: number;
  proposal_gst_amount?: number;
  proposal_total_price: number;
  proposal_delivery_time?: string;
  proposal_extra_information?: string;
  proposal_comments?: string;
}

interface ProposalPayload {
  enquiry_number: string;
  proposal_organization_id?: number;
  proposal_customer_id?: number;    // 🆕 Add this
  proposal_branch_id?: number;
  proposal_enquiry_date: string;
  proposal_num: string;
  proposal_date: string;
  proposal_organization_name: string;
  proposal_contact_name: string;
  proposal_validity_date: string;
  proposal_delivery_terms: string;
  proposal_payment_terms: string;
  proposal_remarks: string;
  proposal_authority?: string;
  proposal_salutation?: string;
  proposal_tax_rate: number;
  proposal_tax_amount: number;
  proposal_subtotal: number;
  proposal_grand_total: number;
  proposal_validity_of_quotation: string;
  proposal_rights: string;
  proposal_licensing: string;
  proposal_order_cancellation: string;
  proposal_techfluent_support: string;
  proposal_payment_mode: string;
  proposal_validity_period: string;
  proposal_installation: string;
  proposal_warranty: string;
  proposal_cancellation_policy: string;
  send_to_customer: boolean;
  products: ProductPayload[];
}

export async function POST(request: NextRequest) {
  const authCheck = await checkProposalAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      { error: authCheck.error || 'Unauthorized access' },
      { status: 403 }
    );
  }

  const formData = await request.formData();
  const proposalDataString = formData.get('proposalData') as string;
  if (!proposalDataString) {
    return NextResponse.json({ error: 'Proposal data is missing' }, { status: 400 });
  }

  const payload: ProposalPayload = JSON.parse(proposalDataString);

  if (!payload.enquiry_number || !payload.proposal_num || !payload.products?.length) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  const enquiryId = parseInt(String(payload.enquiry_number), 10);
  if (Number.isNaN(enquiryId) || enquiryId < 1) {
    return NextResponse.json({ error: 'Invalid enquiry' }, { status: 400 });
  }

  if (authCheck.fsn_bypass_allowed !== true) {
    const fsnResult = await pool.query(
      `SELECT EXISTS (
        SELECT 1
        FROM crm_fsn f
        INNER JOIN crm_fsn_product fp ON fp.fsn_id = f.fsn_id
        WHERE f.enquiry_id = $1
          AND fp.fsn_status = 'approved'
          AND fp.fsn_product_feasibility::text IN ('feasible', 'feasible_with_deviations')
      ) AS ok`,
      [enquiryId]
    );
    if (!fsnResult.rows[0]?.ok) {
      return NextResponse.json(
        {
          error:
            'This enquiry requires an approved FSN with at least one feasible product before a proposal can be created.'
        },
        { status: 400 }
      );
    }
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    
    // Sent directly to customer skips CEO queue; otherwise requires CEO approval first
    const status = payload.send_to_customer ? 'sent' : 'pending_ceo_approval';
    const sentAt = payload.send_to_customer ? new Date() : null;
    
    // Updated INSERT query to include organization_id
 const proposalQuery = `
  INSERT INTO crm_proposals (
    enquiry_id,
    organization_id,
    proposal_customer_id,
    proposal_branch_id,
    proposal_num,
    proposal_date,
    proposal_validity_date,
    proposal_organization_name,
    proposal_contact_name,
    proposal_delivery_terms,
    proposal_payment_terms,
    proposal_remarks,
    proposal_authority,
    proposal_salutation,
    proposal_total_value,
    proposal_subtotal,
    proposal_tax_rate,
    proposal_tax_amount,
    proposal_grand_total,
    proposal_validity_period,
    proposal_installation,
    proposal_warranty,
    proposal_cancellation_policy,
    proposal_validity_of_quotation,
    proposal_rights,
    proposal_licensing,
    proposal_order_cancellation,
    proposal_techfluent_support,
    proposal_payment_mode,
    proposal_status,
    proposal_sent_to_customer,
    proposal_sent_at,
    proposal_created_by
  ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33)
  RETURNING proposal_id
`;
    
  const proposalResult = await client.query(proposalQuery, [
  parseInt(payload.enquiry_number),
  payload.proposal_organization_id || null,   // ✅ organization_id added here
  payload.proposal_customer_id || null,
  payload.proposal_branch_id || null,
  payload.proposal_num,
  payload.proposal_date || null,
  payload.proposal_validity_date || null,
  payload.proposal_organization_name || null,
  payload.proposal_contact_name || null,
  payload.proposal_delivery_terms || null,
  payload.proposal_payment_terms || null,
  payload.proposal_remarks || null,
  payload.proposal_authority || null,
  payload.proposal_salutation || null,
  payload.proposal_grand_total || 0,
  payload.proposal_subtotal || 0,
  payload.proposal_tax_rate || 0,
  payload.proposal_tax_amount || 0,
  payload.proposal_grand_total || 0,
  payload.proposal_validity_period || null,
  payload.proposal_installation || null,
  payload.proposal_warranty || null,
  payload.proposal_cancellation_policy || null,
  payload.proposal_validity_of_quotation || null,
  payload.proposal_rights || null,
  payload.proposal_licensing || null,
  payload.proposal_order_cancellation || null,
  payload.proposal_techfluent_support || null,
  payload.proposal_payment_mode || null,
  status,
  payload.send_to_customer ? 1  : 0,
      sentAt,
      authCheck.employee_id // proposal_created_by - use authenticated employee ID
]);
    
    const proposalId = proposalResult.rows[0]?.proposal_id;
    
    if (!proposalId) {
      throw new Error('Failed to get proposal_id from INSERT');
    }
    
    // Insert proposal products (unchanged)
    const productQuery = `
      INSERT INTO crm_proposal_products (
        proposal_id,
        product_id,
        proposal_product_qty,
        proposal_unit_price,
        proposal_subtotal,
        proposal_gst_rate,
        proposal_gst_amount,
        proposal_total_price,
        proposal_delivery_time,
        proposal_extra_information,
        proposal_comments
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `;
    
    for (const product of payload.products) {
      const subtotal = product.proposal_subtotal ?? (product.proposal_product_qty * product.proposal_unit_price);
      const gstRate = product.proposal_gst_rate ?? 18;
      const gstAmount = product.proposal_gst_amount ?? ((subtotal * gstRate) / 100);
      
      await client.query(productQuery, [
        proposalId,
        product.crmtf_product_id,
        product.proposal_product_qty,
        product.proposal_unit_price,
        subtotal,
        gstRate,
        gstAmount,
        product.proposal_total_price,
        product.proposal_delivery_time || null,
        product.proposal_extra_information || null, // This should save correctly now
        product.proposal_comments || null
      ]);
    }
    
    // Handle file attachments (unchanged)
    const attachmentFiles = formData.getAll('attachments') as File[];
    
    if (attachmentFiles.length > 0) {
      const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'proposals', proposalId.toString());
      await mkdir(uploadDir, { recursive: true });
      
      for (const file of attachmentFiles) {
        if (file instanceof File && file.size > 0) {
          const timestamp = Date.now();
          const random = Math.random().toString(36).substring(2);
          const fileExtension = path.extname(file.name);
          const uniqueFileName = `${timestamp}_${random}${fileExtension}`;
          
          const filePath = path.join(uploadDir, uniqueFileName);
          const relativePath = `/uploads/proposals/${proposalId}/${uniqueFileName}`;
          
          const arrayBuffer = await file.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);
          await writeFile(filePath, buffer);
          
          const attachmentQuery = `
            INSERT INTO crm_proposal_attachments (
              proposal_id,
              proposal_file_name,
              proposal_file_path,
              proposal_file_type,
              proposal_file_size,
              proposal_uploaded_by
            ) VALUES ($1, $2, $3, $4, $5, $6)
          `;
          
          await client.query(attachmentQuery, [
            proposalId,
            file.name,
            relativePath,
            file.type || null,
            file.size,
            1
          ]);
        }
      }
    }
    
    await client.query('COMMIT');

    const url = new URL(request.url);
    const baseUrl = `${url.protocol}//${url.host}`;

    let ceoEmailNotification: ProposalCeoEmailResult | undefined;
    if (!payload.send_to_customer) {
      try {
        const emailClient = await pool.connect();
        try {
          ceoEmailNotification = await sendProposalCeoApprovalRequestEmail(emailClient, proposalId, baseUrl);
        } finally {
          emailClient.release();
        }
      } catch (ceoEmailErr) {
        console.error('CEO proposal notification email:', ceoEmailErr);
        ceoEmailNotification = { ok: false, reason: 'send_failed', detail: String(ceoEmailErr) };
      }
    }
    
    // If send_to_customer is true, send email to customer
    let emailSent = false;
    let emailError = null;
    
    if (payload.send_to_customer) {
      try {
        const emailResponse = await fetch(`${baseUrl}/api/proposal/send-email`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ proposalId }),
        });
        
        const emailResult = await emailResponse.json();
        
        if (emailResponse.ok && emailResult.success) {
          emailSent = true;
        } else {
          emailError = emailResult.error || emailResult.message || 'Failed to send email';
          console.error('Email sending failed:', emailError);
        }
      } catch (error) {
        emailError = error instanceof Error ? error.message  : 'Failed to send email';
        console.error('Error calling send-email API:', error);
      }
    }
    
    const ceoOk = ceoEmailNotification?.ok === true;
    const ceoFail =
      ceoEmailNotification && 'ok' in ceoEmailNotification && ceoEmailNotification.ok === false
        ? ceoEmailNotification
        : null;
    const ceoMsg =
      payload.send_to_customer || ceoOk
        ? null
        : ceoFail?.reason === 'no_ceo_recipient'
          ? 'No CEO recipient found (set employee designation to CEO / Chief Executive Officer, or set CEO_NOTIFICATION_EMAIL).'
          : ceoFail?.reason === 'smtp_not_configured'
            ? 'SMTP is not configured (SMTP_USER / SMTP_PASSWORD).'
            : ceoFail?.detail
              ? `CEO notification failed: ${ceoFail.detail}`
              : 'CEO email notification could not be sent. Check server logs.';

    return NextResponse.json({
      success: true,
      proposalId,
      emailSent,
      emailError,
      ceoEmailNotification: payload.send_to_customer ? undefined : ceoEmailNotification,
      message: payload.send_to_customer
        ? emailSent
          ? 'Proposal sent to customer successfully'
          : `Proposal saved but email sending failed: ${emailError || 'Unknown error'}`
        : ceoOk
          ? 'Proposal submitted for CEO approval. The CEO has been notified by email.'
          : `Proposal saved for CEO approval. ${ceoMsg}`,
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating proposal:', error);
    return NextResponse.json(
      { error: 'Failed to create proposal', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}