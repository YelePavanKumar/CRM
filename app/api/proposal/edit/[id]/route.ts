// app/api/proposal/edit/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { checkProposalAuthorization } from '../../_utils/auth';
import { sendProposalCeoApprovalRequestEmail, type ProposalCeoEmailResult } from '../../_utils/ceoApprovalEmail';

interface ProductPayload {
  proposal_product_id?: number;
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
  organization_id?: number;
  proposal_enquiry_date: string;
  proposal_num: string;
  proposal_date: string;
  proposal_organization_name: string;
  proposal_contact_name: string;
  proposal_validity_date: string;
  proposal_delivery_terms: string;
  proposal_payment_terms: string;
  proposal_remarks: string;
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

// GET - Fetch proposal for editing
// app/api/proposal/edit/[id]/route.ts - GET method fix
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await checkProposalAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      { error: authCheck.error || 'Unauthorized access' },
      { status: 403 }
    );
  }

  const client = await pool.connect();
 
  try {
    // Await params before accessing its properties
    const resolvedParams = await params;
    const proposalId = parseInt(resolvedParams.id);
   
    if (isNaN(proposalId)) {
      return NextResponse.json(
        { error: 'Invalid proposal ID' },
        { status: 400 }
      );
    }

    // First, let's check if the proposal exists
    const proposalCheckResult = await client.query(`
      SELECT proposal_id FROM crm_proposals WHERE proposal_id = $1
    `, [proposalId]);
    const proposalCheck = proposalCheckResult.rows;

    if (proposalCheck.length === 0) {
      return NextResponse.json(
        { error: 'Proposal not found' },
        { status: 404 }
      );
    }

    // Fetch proposal details with proper joins
    const proposalResult = await client.query(`
      SELECT
        p.*,
        e.enquiry_name,
        e.enquiry_id as enquiry_number,
        TO_CHAR(e.enquiry_created_on, 'YYYY-MM-DD') as enquiry_date,
        o.organization_company_name,
        b.branch_short_name,
        b.branch_address_line1,
        b.branch_address_line2,
        b.branch_city,
        b.branch_state,
        b.branch_country,
        b.branch_postal_code,
        b.branch_phone,
        b.branch_email,
        b.branch_gst_number
      FROM crm_proposals p
      LEFT JOIN crm_enquiry e ON p.enquiry_id = e.enquiry_id
      LEFT JOIN crm_organization_info o ON p.organization_id = o.organization_id
      LEFT JOIN crm_branch b ON p.proposal_branch_id = b.branch_id
      WHERE p.proposal_id = $1
    `, [proposalId]);

    const proposals = proposalResult.rows;
   
    if (proposals.length === 0) {
      return NextResponse.json(
        { error: 'Proposal not found' },
        { status: 404 }
      );
    }

    const proposal = proposals[0];

    // Fetch proposal products with error handling
    // Join with enquiry_product to get customer_description
    const productResult = await client.query(`
      SELECT
        pp.*,
        cp.product_name,
        cp.product_type,
        cp.product_model_number as product_model_num,
        cp.product_uom,
        ep.customer_description
      FROM crm_proposal_products pp
      LEFT JOIN crm_product cp ON pp.product_id = cp.product_id
      LEFT JOIN crm_proposals p ON pp.proposal_id = p.proposal_id
      LEFT JOIN crm_enquiry_product ep ON ep.enquiry_id = p.enquiry_id AND ep.product_id = pp.product_id
      WHERE pp.proposal_id = $1
      ORDER BY pp.proposal_product_id
    `, [proposalId]);
    const productRows = productResult.rows;

    // Fetch attachments
    const attachmentResult = await client.query(`
      SELECT *
      FROM crm_proposal_attachments
      WHERE proposal_id = $1
      ORDER BY proposal_uploaded_on
    `, [proposalId]);
    const attachmentRows = attachmentResult.rows;

    // Format response with safe data handling
    const response = {
      proposal: {
        proposal_id: proposal.proposal_id,
        enquiry_number: proposal.enquiry_id?.toString() || '',
        organization_id: proposal.organization_id,
        organization_company_name: proposal.organization_company_name || '',
        proposal_branch_id: proposal.proposal_branch_id || null,
        branch_short_name: proposal.branch_short_name || '',
        branch_address_line1: proposal.branch_address_line1 || '',
        branch_address_line2: proposal.branch_address_line2 || '',
        branch_city: proposal.branch_city || '',
        branch_state: proposal.branch_state || '',
        branch_country: proposal.branch_country || '',
        branch_postal_code: proposal.branch_postal_code || '',
        branch_phone: proposal.branch_phone || '',
        branch_email: proposal.branch_email || '',
        branch_gst_number: proposal.branch_gst_number || '',
        proposal_authority: proposal.proposal_authority || '',
        proposal_salutation: proposal.proposal_salutation || '',
        proposal_enquiry_date: proposal.enquiry_date || '',
        proposal_num: proposal.proposal_num || '',
        proposal_date: proposal.proposal_date ? new Date(proposal.proposal_date).toISOString().split('T')[0]  : '',
        proposal_organization_name: proposal.proposal_organization_name || '',
        proposal_contact_name: proposal.proposal_contact_name || '',
        proposal_validity_date: proposal.proposal_validity_date ? new Date(proposal.proposal_validity_date).toISOString().split('T')[0]  : '',
        proposal_delivery_terms: proposal.proposal_delivery_terms || '',
        proposal_payment_terms: proposal.proposal_payment_terms || '',
        proposal_remarks: proposal.proposal_remarks || '',
        proposal_tax_rate: parseFloat(proposal.proposal_tax_rate) || 0,
        proposal_tax_amount: parseFloat(proposal.proposal_tax_amount) || 0,
        proposal_subtotal: parseFloat(proposal.proposal_subtotal) || 0,
        proposal_grand_total: parseFloat(proposal.proposal_grand_total) || 0,
        proposal_validity_of_quotation: proposal.proposal_validity_of_quotation || '',
        proposal_rights: proposal.proposal_rights || '',
        proposal_licensing: proposal.proposal_licensing || '',
        proposal_order_cancellation: proposal.proposal_order_cancellation || '',
        proposal_techfluent_support: proposal.proposal_techfluent_support || '',
        proposal_payment_mode: proposal.proposal_payment_mode || '',
        proposal_validity_period: proposal.proposal_validity_period || '',
        proposal_installation: proposal.proposal_installation || '',
        proposal_warranty: proposal.proposal_warranty || '',
        proposal_cancellation_policy: proposal.proposal_cancellation_policy || '',
        proposal_status: proposal.proposal_status || '',
      },
      products: (productRows as any[]).map(product => ({
        ...product,
        // Ensure numeric fields are properly parsed
        proposal_product_qty: parseFloat(product.proposal_product_qty) || 0,
        proposal_unit_price: parseFloat(product.proposal_unit_price) || 0,
        proposal_subtotal: parseFloat(product.proposal_subtotal) || 0,
        proposal_gst_rate: parseFloat(product.proposal_gst_rate) || 18,
        proposal_gst_amount: parseFloat(product.proposal_gst_amount) || 0,
        proposal_total_price: parseFloat(product.proposal_total_price) || 0,
      })),
      attachments: attachmentRows
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Error fetching proposal:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch proposal',
        details: error instanceof Error ? error.message  : 'Unknown error',
        stack: process.env.NODE_ENV === 'development' ? (error instanceof Error ? error.stack : '') : undefined
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

// PUT - Update proposal
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Check authorization - only Marketing and Top Management can edit proposals
  const authCheck = await checkProposalAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      { error: authCheck.error || 'Unauthorized access' },
      { status: 403 }
    );
  }

  const client = await pool.connect();
 
  try {
    // Await params before accessing its properties
    const resolvedParams = await params;
    const proposalId = parseInt(resolvedParams.id);
   
    if (isNaN(proposalId)) {
      return NextResponse.json(
        { error: 'Invalid proposal ID' },
        { status: 400 }
      );
    }

    // Parse FormData
    const formData = await request.formData();
   
    // Extract proposal data from FormData
    const proposalDataString = formData.get('proposalData') as string;
    if (!proposalDataString) {
      return NextResponse.json(
        { error: 'Proposal data is missing' },
        { status: 400 }
      );
    }
   
    const payload: ProposalPayload = JSON.parse(proposalDataString);
   
    // Validate required fields
    if (!payload.enquiry_number || !payload.proposal_num || !payload.products?.length) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const newEnquiryId = parseInt(String(payload.enquiry_number), 10);
    if (Number.isNaN(newEnquiryId) || newEnquiryId < 1) {
      return NextResponse.json({ error: 'Invalid enquiry' }, { status: 400 });
    }

    const existingRow = await client.query(
      `SELECT proposal_status, enquiry_id FROM crm_proposals WHERE proposal_id = $1`,
      [proposalId]
    );
    if (existingRow.rows.length === 0) {
      return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
    }
    const currentStatus = existingRow.rows[0].proposal_status as string;
    const previousEnquiryId = existingRow.rows[0].enquiry_id as number | null;
    const enquiryChanged =
      previousEnquiryId != null && Number(previousEnquiryId) !== newEnquiryId;

    if (authCheck.fsn_bypass_allowed !== true && enquiryChanged) {
      const fsnResult = await pool.query(
        `SELECT EXISTS (
        SELECT 1
        FROM crm_fsn f
        INNER JOIN crm_fsn_product fp ON fp.fsn_id = f.fsn_id
        WHERE f.enquiry_id = $1
          AND fp.fsn_status = 'approved'
          AND fp.fsn_product_feasibility::text IN ('feasible', 'feasible_with_deviations')
      ) AS ok`,
        [newEnquiryId]
      );
      if (!fsnResult.rows[0]?.ok) {
        return NextResponse.json(
          {
            error:
              'This enquiry requires an approved FSN with at least one feasible product before it can be linked to a proposal.',
          },
          { status: 400 }
        );
      }
    }

    if (payload.send_to_customer && currentStatus === 'pending_ceo_approval') {
      return NextResponse.json(
        {
          error:
            'This proposal is waiting for CEO approval. It cannot be sent to the customer until the CEO approves it.',
        },
        { status: 400 }
      );
    }

    /** Saving after CEO approval (without emailing customer) resubmits the revised proposal for CEO approval */
    const resubmitsForCeoApproval =
      currentStatus === 'ceo_approved' && !payload.send_to_customer;

    let status: string;
    if (payload.send_to_customer) {
      status = 'sent';
    } else if (currentStatus === 'pending_ceo_approval') {
      status = 'pending_ceo_approval';
    } else if (resubmitsForCeoApproval) {
      status = 'pending_ceo_approval';
    } else if (
      currentStatus === 'sent' ||
      currentStatus === 'accepted' ||
      currentStatus === 'rejected' ||
      currentStatus === 'expired'
    ) {
      status = currentStatus;
    } else {
      status = 'draft';
    }
    const sentAt = payload.send_to_customer ? new Date() : null;

    await client.query('BEGIN');
   
    // Update proposal
    const proposalQuery = `
      UPDATE crm_proposals SET
        enquiry_id = $1,
        organization_id = $2,
        proposal_num = $3,
        proposal_date = $4,
        proposal_validity_date = $5,
        proposal_organization_name = $6,
        proposal_contact_name = $7,
        proposal_delivery_terms = $8,
        proposal_payment_terms = $9,
        proposal_remarks = $10,
        proposal_authority = $11,
        proposal_salutation = $12,
        proposal_total_value = $13,
        proposal_subtotal = $14,
        proposal_tax_rate = $15,
        proposal_tax_amount = $16,
        proposal_grand_total = $17,
        proposal_validity_period = $18,
        proposal_installation = $19,
        proposal_warranty = $20,
        proposal_cancellation_policy = $21,
        proposal_validity_of_quotation = $22,
        proposal_rights = $23,
        proposal_licensing = $24,
        proposal_order_cancellation = $25,
        proposal_techfluent_support = $26,
        proposal_payment_mode = $27,
        proposal_status = $28,
        proposal_sent_to_customer = $29,
        proposal_sent_at = $30,
        proposal_modified_by = $31,
        proposal_modified_on = CURRENT_TIMESTAMP
      WHERE proposal_id = $32
    `;
   
    await client.query(proposalQuery, [
      parseInt(payload.enquiry_number),
      payload.organization_id || null,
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
      authCheck.employee_id, // proposal_modified_by - use authenticated employee ID
      proposalId
    ]);
   
    // Delete existing products
    await client.query(`
      DELETE FROM crm_proposal_products WHERE proposal_id = $1
    `, [proposalId]);
   
    // Insert updated products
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
        product.proposal_extra_information || null,
        product.proposal_comments || null
      ]);
    }
   
    // Handle file attachments (only add new ones)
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
    if (resubmitsForCeoApproval) {
      try {
        const emailClient = await pool.connect();
        try {
          ceoEmailNotification = await sendProposalCeoApprovalRequestEmail(emailClient, proposalId, baseUrl, {
            revised: true,
          });
        } finally {
          emailClient.release();
        }
      } catch (ceoEmailErr) {
        console.error('CEO revised proposal notification email:', ceoEmailErr);
        ceoEmailNotification = { ok: false, reason: 'send_failed', detail: String(ceoEmailErr) };
      }
    }
   
    // If send_to_customer is true, send email to customer
    let emailSent = false;
    let emailError = null;
   
    if (payload.send_to_customer) {
      try {
        // Call the send-email API internally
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
    const ceoFailHint =
      resubmitsForCeoApproval && !ceoOk
        ? ceoEmailNotification?.reason === 'no_ceo_recipient'
          ? ' (CEO not found in DB — set designation or CEO_NOTIFICATION_EMAIL.)'
          : ceoEmailNotification?.reason === 'smtp_not_configured'
            ? ' (Configure SMTP_USER / SMTP_PASSWORD.)'
            : ceoEmailNotification?.detail
              ? ` (${ceoEmailNotification.detail})`
              : ''
        : '';

    return NextResponse.json({
      success: true,
      proposalId,
      emailSent,
      emailError,
      resubmittedForCeoApproval: resubmitsForCeoApproval,
      ceoEmailNotification: resubmitsForCeoApproval ? ceoEmailNotification : undefined,
      message: payload.send_to_customer
        ? emailSent
          ? 'Proposal updated and sent to customer successfully'
          : `Proposal updated but email sending failed: ${emailError || 'Unknown error'}`
        : resubmitsForCeoApproval
          ? ceoOk
            ? 'Proposal updated and resubmitted for CEO approval; the CEO has been notified by email.'
            : `Proposal updated and resubmitted for CEO approval, but the CEO email was not sent.${ceoFailHint}`
          : 'Proposal updated successfully',
    });
   
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating proposal:', error);
    return NextResponse.json(
      { error: 'Failed to update proposal', details: error instanceof Error ? error.message  : 'Unknown error' },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

// DELETE - Delete attachment
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await checkProposalAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      { error: authCheck.error || 'Unauthorized access' },
      { status: 403 }
    );
  }

  const client = await pool.connect();
 
  try {
    // Await params before accessing its properties
    const resolvedParams = await params;
    const proposalId = parseInt(resolvedParams.id);
   
    const url = new URL(request.url);
    const attachmentId = url.searchParams.get('attachmentId');
   
    if (!attachmentId) {
      return NextResponse.json(
        { error: 'Attachment ID is required' },
        { status: 400 }
      );
    }
   
    await client.query(`
      DELETE FROM crm_proposal_attachments
      WHERE proposal_attachment_id = $1 AND proposal_id = $2
    `, [parseInt(attachmentId), proposalId]);
   
    return NextResponse.json({
      success: true,
      message: 'Attachment deleted successfully'
    });
   
  } catch (error) {
    console.error('Error deleting attachment:', error);
    return NextResponse.json(
      { error: 'Failed to delete attachment' },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
