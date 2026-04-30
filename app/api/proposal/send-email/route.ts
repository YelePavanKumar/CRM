// app/api/proposal/send-email/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from '../../../lib/db';
import nodemailer from 'nodemailer';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { checkProposalAuthorization } from '../_utils/auth';

interface EmailRequest {
  proposalId: number;
  employeeEmail?: string;
}

/** Load all email inline images in parallel for faster send */
async function loadEmailAttachmentImages(proposal: any): Promise<any[]> {
  const fs = require('fs').promises;
  const path = require('path');
  const base = path.join(process.cwd(), 'public');
  const read = (p: string) => fs.readFile(p).then((buf: Buffer) => buf).catch(() => null);

  const sigPath = proposal.creator_digital_signature
    ? (proposal.creator_digital_signature.startsWith('/')
        ? path.join(process.cwd(), 'public', proposal.creator_digital_signature)
        : path.join(process.cwd(), 'public', 'uploads', 'employees', proposal.creator_digital_signature))
    : null;

  const [logo, strap, qr, nsic, iso, stamp, sig] = await Promise.all([
    read(path.join(base, 'techfluent-logo.png')),
    read(path.join(base, 'blue-line.png')),
    read(path.join(base, 'qr.png')),
    read(path.join(base, 'nsic.png')),
    read(path.join(base, 'iso.png')),
    read(path.join(base, 'Stamp.png')),
    sigPath ? read(sigPath) : Promise.resolve(null),
  ]);

  const attachments: any[] = [];
  const specs: { buf: Buffer | null; cid: string; filename: string }[] = [
    { buf: logo, cid: 'techfluent-logo', filename: 'techfluent-logo.png' },
    { buf: strap, cid: 'blue-line', filename: 'blue-line.png' },
    { buf: qr, cid: 'qr-code', filename: 'qr.png' },
    { buf: nsic, cid: 'nsic-cert', filename: 'nsic.png' },
    { buf: iso, cid: 'iso-cert', filename: 'iso.png' },
    { buf: stamp, cid: 'stamp', filename: 'Stamp.png' },
  ];
  for (const s of specs) {
    if (s.buf) attachments.push({ filename: s.filename, content: s.buf, cid: s.cid, contentType: 'image/png' });
  }
  if (sig) attachments.push({ filename: 'creator-signature.png', content: sig, cid: 'creator-signature', contentType: 'image/png' });
  return attachments;
}

export async function POST(req: NextRequest) {
  // Check authorization - only Marketing and Top Management can send proposal emails
  const authCheck = await checkProposalAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      { success: false, error: authCheck.error || 'Unauthorized access' },
      { status: 403 }
    );
  }

  const client = await pool.connect();
  
  try {
    const body: EmailRequest = await req.json();
    const { proposalId, employeeEmail } = body;

    if (!proposalId) {
      return NextResponse.json(
        { error: "Proposal ID is required" },
        { status: 400 }
      );
    }

    // Use employee email if provided, otherwise fall back to system email
    const fromEmail = employeeEmail || process.env.SMTP_USER;
    
    if (!fromEmail) {
      return NextResponse.json(
        { error: "Email address not configured. Please contact administrator." },
        { status: 500 }
      );
    }

    // Fetch proposal details with customer email, organization, and branch
    const query = `
      SELECT 
    p.proposal_id,
    p.enquiry_id,
    p.organization_id,
    p.proposal_customer_id,
    p.proposal_branch_id,
    p.proposal_num,
    p.proposal_date,
    p.proposal_validity_date,
    p.proposal_organization_name,
    p.proposal_contact_name,
    p.proposal_delivery_terms,
    p.proposal_payment_terms,
    p.proposal_remarks,
    p.proposal_authority,
    p.proposal_salutation,
    p.proposal_total_value,
    p.proposal_subtotal,
    p.proposal_tax_rate,
    p.proposal_tax_amount,
    p.proposal_grand_total,
    p.proposal_validity_period,
    p.proposal_validity_of_quotation,
    p.proposal_rights,
    p.proposal_licensing,
    p.proposal_order_cancellation,
    p.proposal_techfluent_support,
    p.proposal_payment_mode,
    p.proposal_installation,
    p.proposal_warranty,
    p.proposal_cancellation_policy,
    p.proposal_status,
    p.proposal_sent_to_customer,
    p.proposal_sent_at,
    p.proposal_created_on,
    p.proposal_modified_on,
    p.proposal_created_by,
    p.proposal_modified_by,

    c.customer_mail_id,
    c.customer_name,
    c.customer_contact_person,
    c.customer_contact_number,
    c.customer_address,
    c.customer_pin_code,
    c.customer_country,
    
    e.enquiry_name,
    e.enquiry_organization_name,
    
    o.organization_company_name,
    
    b.branch_short_name,
    b.branch_address_line1,
    b.branch_address_line2,
    b.branch_city,
    b.branch_state,
    b.branch_postal_code,
    b.branch_country,
    b.branch_phone,
    b.branch_email,
    b.branch_gst_number,
    creator.employee_first_name AS creator_first_name,
    creator.employee_last_name AS creator_last_name,
    creator.employee_designation AS creator_designation,
    creator.employee_digital_signature AS creator_digital_signature,
    creator.employee_email AS creator_email,
    creator.employee_contact_number AS creator_contact_number

FROM crm_proposals p
LEFT JOIN crm_customer c ON p.proposal_customer_id = c.customer_id
LEFT JOIN crm_enquiry e ON p.enquiry_id = e.enquiry_id
LEFT JOIN crm_organization_info o ON p.organization_id = o.organization_id
LEFT JOIN crm_branch b ON p.proposal_branch_id = b.branch_id
LEFT JOIN crm_employee creator ON p.proposal_created_by = creator.employee_id
WHERE p.proposal_id = $1;

    `;

    const proposalResult = await client.query(query, [proposalId]);
    const proposalRows = proposalResult.rows;
    
    if (proposalRows.length === 0) {
      return NextResponse.json(
        { error: "Proposal not found" },
        { status: 404 }
      );
    }

    const proposal = proposalRows[0] as any;

    if (proposal.proposal_status === 'pending_ceo_approval') {
      return NextResponse.json(
        {
          success: false,
          error: 'CEO approval required',
          message:
            'This proposal is waiting for CEO approval and cannot be emailed to the customer yet.',
        },
        { status: 400 }
      );
    }

    if (proposal.proposal_status === 'rejected') {
      return NextResponse.json(
        {
          success: false,
          error: 'Proposal rejected',
          message: 'This proposal was rejected. Revise it and resubmit for approval before sending.',
        },
        { status: 400 }
      );
    }

    // Validate customer email
    if (!proposal.customer_mail_id || proposal.customer_mail_id.trim() === '') {
      return NextResponse.json(
        { 
          error: "Customer email address not found", 
          message: `The customer linked to this proposal (${proposal.customer_name || 'Unknown'}) does not have an email address. Please update the customer details first.`,
          customerName: proposal.customer_name,
          customerId: proposal.proposal_customer_id
        },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(proposal.customer_mail_id)) {
      return NextResponse.json(
        { 
          error: "Invalid email format", 
          message: `The customer email address "${proposal.customer_mail_id}" is not valid. Please update the customer email address.`,
          customerEmail: proposal.customer_mail_id
        },
        { status: 400 }
      );
    }

    // Fetch proposal products with product details
    const productResult = await client.query(
      `SELECT 
        pp.*,
        p.product_name,
        p.product_code,
        p.product_short_name,
        p.product_type,
        p.product_model_number,
        p.product_uom
      FROM crm_proposal_products pp
      LEFT JOIN crm_product p ON pp.product_id = p.product_id
      WHERE pp.proposal_id = $1`,
      [proposalId]
    );
    const products = productResult.rows;

    // Prepare company and branch info
    const companyInfo = {
      organization_company_name: proposal.organization_company_name || "TECHFLUENT SOLUTIONS PRIVATE LIMITED",
      branch_short_name: proposal.branch_short_name || "Head Office",
      branch_address_line1: proposal.branch_address_line1 || "12-1-2/3, 2nd Floor, Srinivasa Colony",
      branch_address_line2: proposal.branch_address_line2 || "Opp: PMR Convention, Nagole - Bandlaguda Main Road",
      branch_city: proposal.branch_city || "Hyderabad",
      branch_state: proposal.branch_state || "Telangana",
      branch_postal_code: proposal.branch_postal_code || "500068",
      branch_country: proposal.branch_country || "India",
      branch_phone: proposal.branch_phone || "040-24228229",
      branch_email: proposal.branch_email || "sales@techfluent.in",
      branch_gst_number: proposal.branch_gst_number || "",
      website: "www.techfluent.in"
    };

    // Configure email transport
    const transportConfig = {
      host: process.env.SMTP_HOST || 'mx-s3.vivawebhost.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
      tls: {
        rejectUnauthorized: false
      }
    };

    const transporter = nodemailer.createTransport(transportConfig);

    const creatorInfo = {
      name: [proposal.creator_first_name, proposal.creator_last_name].filter(Boolean).join(' ').trim() || 'Authorized Signatory',
      designation: proposal.creator_designation || '',
      digital_signature_path: proposal.creator_digital_signature || null,
      email: proposal.creator_email || '',
      mobile: proposal.creator_contact_number || '',
    };

    // Run PDF generation and email images in parallel (skip verify to save time; sendMail will fail if SMTP is down)
    const [pdfBuffer, emailImageAttachments] = await Promise.all([
      generateProposalPDF(proposal, products as any[], companyInfo, creatorInfo),
      loadEmailAttachmentImages(proposal),
    ]);

    const attachments: any[] = [
      { filename: `Quotation_${String(proposal.proposal_num ?? '').replace(/\//g, '_')}.pdf`, content: pdfBuffer, contentType: 'application/pdf' },
      ...(Array.isArray(emailImageAttachments) ? emailImageAttachments : []),
    ];

    // Generate email HTML content with CID references
    const emailHTML = generateEmailHTML(proposal, products as any[], companyInfo);

    // Email options - use employee email if provided
    const mailOptions = {
      from: `"${companyInfo.organization_company_name}" <${fromEmail}>`,
      to: proposal.customer_mail_id,
      cc: process.env.SMTP_CC_EMAIL || '',
      subject: `Quotation ${proposal.proposal_num} - ${proposal.enquiry_name || 'Product Quote'}`,
      html: emailHTML,
      attachments: attachments
    };

    // Send email
    const info = await transporter.sendMail(mailOptions);

    // Update proposal status to 'sent'
    await client.query(
      `UPDATE crm_proposals 
       SET proposal_status = 'sent'
       WHERE proposal_id = $1`,
      [proposalId]
    );

    return NextResponse.json({
      success: true,
      message: `Proposal sent successfully to ${proposal.customer_mail_id}`,
      messageId: info.messageId,
      recipientEmail: proposal.customer_mail_id
    });

  } catch (error: any) {
    console.error("Send Email API Error:", error);
    const msg = error?.message ?? (error instanceof Error ? error.message : "Unknown error");
    if (error?.code === 'EAUTH' || /smtp|connection|authentication/i.test(String(msg))) {
      return NextResponse.json(
        { error: "SMTP failed", message: "Could not send email. Check server/credentials.", details: msg },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: "Failed to send email", message: "An unexpected error occurred.", details: msg },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

// Helper function to generate professional email HTML
// Update the generateEmailHTML function with this improved customer details section

function generateEmailHTML(proposal: any, products: any[], companyInfo: any): string {
  const productsHTML = products.map((product, index) => {
    const qty = Number(product.proposal_product_qty) || 1;
    const unitPrice = Number(product.proposal_unit_price) || 0;
    const basicPrice = qty * unitPrice;
    const gstRate = Number(product.proposal_gst_rate) || 18;
    const uom = product.product_uom || '';
    const qtyWithUom = uom ? `${qty.toFixed(2)} ${uom}`  : qty.toFixed(2);
    
    return `
    <tr>
      <td style="border: 1px solid #ddd; padding: 12px; text-align: center;">${index + 1}</td>
      <td style="border: 1px solid #ddd; padding: 12px;">
        <strong>${product.product_name || 'Product'}</strong>
        ${product.proposal_extra_information && product.proposal_extra_information.trim() !== '' 
          ? `<br><small style="color: #666;">${product.proposal_extra_information}</small>` 
          : ''}
      </td>
      <td style="border: 1px solid #ddd; padding: 12px; text-align: center;">${qtyWithUom}</td>
      <td style="border: 1px solid #ddd; padding: 12px; text-align: right;">${unitPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
      <td style="border: 1px solid #ddd; padding: 12px; text-align: right;">${basicPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
      <td style="border: 1px solid #ddd; padding: 12px; text-align: center;">${gstRate.toFixed(2)}%</td>
      <td style="border: 1px solid #ddd; padding: 12px; text-align: right; font-weight: bold;">${Number(product.proposal_total_price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
    </tr>
  `;
  }).join('');

  const issueDate = new Date(proposal.proposal_date).toLocaleDateString('en-IN', { 
    day: '2-digit', 
    month: '2-digit', 
    year: 'numeric' 
  });
  
  const validTillDate = new Date(proposal.proposal_validity_date).toLocaleDateString('en-IN', { 
    day: '2-digit', 
    month: '2-digit', 
    year: 'numeric' 
  });

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Quotation ${proposal.proposal_num}</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; padding: 0; background: #f5f5f5;">
      
      <!-- Header with Blue Line and Logo -->
      <div style="background: white; padding: 0; margin-bottom: 20px;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="width: 50%; vertical-align: top; padding: 0;">
              <img src="cid:blue-line" alt="Blue Strap" style="width: 100%; max-width: 400px; height: auto; display: block;" />
            </td>
            <td style="width: 50%; text-align: right; vertical-align: top; padding: 20px 30px 10px 10px;">
              <img src="cid:techfluent-logo" alt="TechFluent Solutions" style="height: 60px; max-height: 80px; width: auto;" />
            </td>
          </tr>
        </table>
      </div>

      <div style="background: white; padding: 30px; margin: 0 0 20px 0;">
        
        <!-- Customer Details and Quote Info in Same Row -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
          <tr>
            <!-- Customer Details Box (Left Side) -->
            <td style="width: 48%; vertical-align: top; padding-right: 2%;">
              <div style="border: 2px solid #ccc; background: white; height: 100%;">
                <!-- Customer Details Header -->
                <div style="background: #f5f5f5; border-bottom: 2px solid #ccc; padding: 8px 15px;">
                  <p style="margin: 0; font-weight: bold; font-size: 13px; color: #333;">Customer Details</p>
                </div>
                
                <!-- Customer Details Content -->
                <div style="padding: 15px; line-height: 1.8;">
                  <p style="margin: 0 0 8px 0; font-size: 13px;"><strong>To,</strong></p>
                  <p style="margin: 0; font-size: 13px; color: #333; line-height: 1.7;">
                    ${proposal.proposal_authority || ''}<br>
                    ${proposal.customer_name || ''}<br>
                    ${proposal.customer_address ? proposal.customer_address.split('\n').join('<br>') : ''}<br>
                    ${[proposal.customer_country, proposal.customer_pin_code ? `${proposal.customer_pin_code}` : ''].filter(Boolean).join(' - ')}
                  </p>
                </div>
              </div>
            </td>

            <!-- Quote Reference, Issue Date, Valid Till, Kind Attention (Right Side) -->
            <td style="width: 48%; vertical-align: top; padding-left: 2%;">
              <!-- Quote Reference Box -->
              <div style="border: 2px solid #ccc; background: white; margin-bottom: 10px;">
                <div style="background: #f5f5f5; border-bottom: 2px solid #ccc; padding: 8px 15px;">
                  <p style="margin: 0; font-weight: bold; font-size: 13px; color: #333;">Quote Reference: ${proposal.proposal_num}</p>
                </div>
              </div>

              <!-- Issue Date Box -->
              <div style="border: 2px solid #ccc; background: white; margin-bottom: 10px;">
                <div style="background: #f5f5f5; border-bottom: 2px solid #ccc; padding: 8px 15px;">
                  <p style="margin: 0; font-weight: bold; font-size: 13px; color: #333;">Issue Date: ${issueDate}</p>
                </div>
              </div>

              <!-- Valid Till Box -->
              <div style="border: 2px solid #ccc; background: white; margin-bottom: 10px;">
                <div style="background: #f5f5f5; border-bottom: 2px solid #ccc; padding: 8px 15px;">
                  <p style="margin: 0; font-weight: bold; font-size: 13px; color: #333;">Valid Till: ${validTillDate}</p>
                </div>
              </div>

              <!-- Kind Attention Box -->
              ${proposal.customer_contact_person ? `
              <div style="border: 2px solid #ccc; background: white;">
                <div style="background: #f5f5f5; border-bottom: 2px solid #ccc; padding: 8px 15px;">
                  <p style="margin: 0; font-weight: bold; font-size: 13px; color: #333;">Kind Attention:</p>
                </div>
                <div style="padding: 10px 15px;">
                  <p style="margin: 0; font-size: 13px; color: #333;">${proposal.customer_contact_person}</p>
                </div>
              </div>
              ` : ''}
            </td>
          </tr>
        </table>

        <!-- Greeting and Subject -->
        <div style="margin-bottom: 25px;">
          <p style="font-size: 14px; margin: 0 0 15px 0;">Dear ${proposal.proposal_salutation || 'Sir/Madam'},</p>
          
          <!-- Subject Box -->
          <div style="border: 2px solid #ccc; background: white; margin-bottom: 15px;">
            <div style="background: #f5f5f5; border-bottom: 2px solid #ccc; padding: 8px 15px;">
              <p style="margin: 0; font-weight: bold; font-size: 13px; color: #333;">
                Sub: Submission of Quotation for ${proposal.enquiry_name || 'Products'}
              </p>
            </div>
          </div>

          <p style="margin: 15px 0 0 0; color: #555; font-size: 13px; line-height: 1.8;">
            We thank you very much for your valuable time and interest in our range of products and services. We herewith pleased to submit our best offer for your requirement as mentioned below. Should you require any more information/clarification please feel free to contact us.
          </p>
        </div>

        <!-- Products Table -->
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
          <thead>
            <tr style="background: #4A6FA5; color: white;">
              <th style="border: 1px solid #4A6FA5; padding: 12px; text-align: center; font-size: 13px;">S.No</th>
              <th style="border: 1px solid #4A6FA5; padding: 12px; text-align: left; font-size: 13px;">Description</th>
              <th style="border: 1px solid #4A6FA5; padding: 12px; text-align: center; font-size: 13px;">Qty</th>
              <th style="border: 1px solid #4A6FA5; padding: 12px; text-align: right; font-size: 13px;">Unit Price (Rs)</th>
              <th style="border: 1px solid #4A6FA5; padding: 12px; text-align: right; font-size: 13px;">Basic Price (Rs)</th>
              <th style="border: 1px solid #4A6FA5; padding: 12px; text-align: center; font-size: 13px;">GST (%)</th>
              <th style="border: 1px solid #4A6FA5; padding: 12px; text-align: right; font-size: 13px;">Total (Rs)</th>
            </tr>
          </thead>
          <tbody>
            ${productsHTML}
          </tbody>
          <tfoot>
            <tr style="background: #f8f9fa;">
              <td colspan="6" style="border: 1px solid #ddd; padding: 12px; text-align: right; font-weight: bold; font-size: 13px;">Net Price without TAX</td>
              <td style="border: 1px solid #ddd; padding: 12px; text-align: right; font-weight: bold; font-size: 13px;">${Number(proposal.proposal_subtotal || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            </tr>
            <tr style="background: #f8f9fa;">
              <td colspan="6" style="border: 1px solid #ddd; padding: 12px; text-align: right; font-weight: bold; font-size: 13px;">Total GST</td>
              <td style="border: 1px solid #ddd; padding: 12px; text-align: right; font-weight: bold; font-size: 13px;">${Number(proposal.proposal_tax_amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            </tr>
            <tr style="background: #4A6FA5; color: white;">
              <td colspan="6" style="border: 1px solid #4A6FA5; padding: 12px; text-align: right; font-size: 14px; font-weight: bold;">Grand Total</td>
              <td style="border: 1px solid #4A6FA5; padding: 12px; text-align: right; font-size: 16px; font-weight: bold;">${Number(proposal.proposal_grand_total || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            </tr>
          </tfoot>
        </table>

        <!-- Terms & Conditions Box -->
        <div style="border: 2px solid #ccc; margin-bottom: 25px; background: white;">
          <div style="background: #f5f5f5; border-bottom: 2px solid #ccc; padding: 8px 15px;">
            <p style="margin: 0; font-weight: bold; font-size: 14px; color: #333;">Terms & Conditions</p>
          </div>
          
          <div style="padding: 15px;">
            <div style="margin-bottom: 12px;">
              <p style="margin: 0 0 5px 0; font-weight: bold; font-size: 13px; color: #333;">Pre-requisite for placing PO:</p>
              <p style="margin: 0; font-size: 12px; color: #555; line-height: 1.6;">
                Your purchase order has to be placed in the name of <strong>${companyInfo.organization_company_name}</strong>, 
                ${companyInfo.branch_address_line1}, ${companyInfo.branch_address_line2}, 
                ${companyInfo.branch_city} - ${companyInfo.branch_postal_code}, ${companyInfo.branch_state}
              </p>
            </div>

            ${companyInfo.branch_gst_number ? `
              <div style="margin-bottom: 12px;">
                <p style="margin: 0; font-size: 12px; color: #555;">
                  <strong style="color: #333;">GST Number:</strong> ${companyInfo.branch_gst_number}
                </p>
              </div>
              ` : ''}

            <div style="margin-bottom: 12px;">
              <p style="margin: 0; font-size: 12px; color: #555;">
                <strong style="color: #333;">Validity of Quotation:</strong> Quote shall remain valid for 60 Days from the date of issue.
              </p>
            </div>

            <div style="margin-bottom: 12px;">
              <p style="margin: 0; font-size: 12px; color: #555;">
                <strong style="color: #333;">Payment Terms:</strong> ${proposal.proposal_payment_terms || 'As per standard terms'}
              </p>
            </div>

            <div style="margin-bottom: 12px;">
              <p style="margin: 0; font-size: 12px; color: #555;">
                <strong style="color: #333;">GST:</strong> GST Included in the above Prices
              </p>
            </div>

            

            <div style="margin-bottom: 12px;">
              <p style="margin: 0; font-size: 12px; color: #555;">
                <strong style="color: #333;">Delivery:</strong> ${proposal.proposal_delivery_terms || '03 - 04 Weeks from the date of Receipt of PO'}
              </p>
            </div>

            <div style="margin-bottom: 12px;">
              <p style="margin: 0; font-size: 12px; color: #555;">
                <strong style="color: #333;">Order cancellation:</strong> Purchase order once placed cannot be cancelled
              </p>
            </div>

            ${proposal.proposal_warranty ? `
            <div style="margin-bottom: 12px;">
              <p style="margin: 0; font-size: 12px; color: #555;">
                <strong style="color: #333;">Warranty:</strong> ${proposal.proposal_warranty}
              </p>
            </div>
            ` : ''}

            <div style="margin-bottom: 12px;">
              <p style="margin: 0; font-size: 12px; color: #555;">
                <strong style="color: #333;">Payment Mode:</strong> Through DD/Cheques (OR) Wire transfer NEFT/RTGS payment can be sent in the name and account of ${companyInfo.organization_company_name}
              </p>
            </div>
          </div>
        </div>

        
        <!-- Signature -->
        <div style="margin-bottom: 25px;">
          <p style="margin: 5px 0; font-size: 13px;"><strong>Best Regards,</strong></p>
          <p style="margin: 5px 0; font-size: 13px;"><strong>For ${companyInfo.organization_company_name}</strong></p>
          <table style="margin: 12px 0; border: none;"><tr>
            ${proposal.creator_digital_signature ? `<td style="vertical-align: top; padding-right: 8px;"><img src="cid:creator-signature" alt="Signature" style="height: 50px; width: auto; max-width: 140px;" /></td>` : ''}
            <td style="vertical-align: top;"><img src="cid:stamp" alt="Stamp" style="height: 45px; width: 45px;" /></td>
          </tr></table>
          <p style="margin: 5px 0; font-size: 13px;"><strong>${(proposal.creator_first_name && proposal.creator_last_name) ? (proposal.creator_first_name + ' ' + proposal.creator_last_name).replace(/,$/, '') + ',' : 'Authorized Signatory,'}</strong></p>
          ${proposal.creator_designation ? `<p style="margin: 5px 0; font-size: 13px;">${proposal.creator_designation.replace(/\.$/, '')}.</p>` : ''}
          ${proposal.creator_contact_number ? `<p style="margin: 5px 0; font-size: 12px;">Mobile: ${String(proposal.creator_contact_number).trim().startsWith('+91') ? proposal.creator_contact_number : '+91-' + proposal.creator_contact_number}</p>` : ''}
          ${proposal.creator_email ? `<p style="margin: 5px 0; font-size: 12px;">Email: ${proposal.creator_email}</p>` : ''}
        </div>
      </div>

      <!-- System Generated Quote Note -->
      <div style="text-align: center; padding: 0px;">
        <p style="margin: 10px 0 0 0; font-size: 11px; color: #666; font-style: italic;">
          *** This is a System Generated Quote ***
        </p>
      </div>

      <!-- Footer -->
      <div style="background: white; padding: 0; margin-top: 20px;">
        <table style="width: 100%; border-collapse: collapse; background: #f5f5f5;">
          <tr>
            <td style="width: 15%; padding: 20px; vertical-align: middle; background: #8B7D6B;">
              <div style="width: 100px; height: 100px; background: white; border: 2px solid #333; display: flex; align-items: center; justify-content: center; margin: 0 auto;">
                <img src="cid:qr-code" alt="QR Code" style="width: 90px; height: 90px;" />
              </div>
            </td>
            <td style="width: 70%; padding: 20px; vertical-align: middle; background: #E8E8E8; text-align: center;">
              <p style="margin: 0 0 5px 0; font-size: 16px; color: #333; font-weight: bold; text-align: center;">
                TECHFLUENT SOLUTIONS PRIVATE LIMITED
              </p>
              <p style="margin: 0 0 5px 0; font-size: 12px; color: #666; line-height: 1.5; text-align: center;">
                12-1-2/3, 2nd Floor, Srinivasa Colony, Opp: PMR Convention, Nagole – Bandlaguda Main Road<br>
                Hyderabad - 500068, Telangana, India
              </p>
              <p style="margin: 5px 0; font-size: 11px; color: #666; text-align: center;">
                ☎ +91-9876543210 &nbsp;&nbsp; 🌐 www.techfluent.in &nbsp;&nbsp; ✉ sales@techfluentHyd.in
              </p>
            </td>
            <td style="width: 15%; padding: 20px; text-align: center; vertical-align: middle; background: #E8E8E8;">
              <img src="cid:nsic-cert" alt="NSIC Certified" style="max-width: 60px; height: auto; margin-bottom: 8px; display: block; margin-left: auto; margin-right: auto;" />
              <img src="cid:iso-cert" alt="ISO 9001:2015 Certified" style="max-width: 60px; height: auto; display: block; margin-left: auto; margin-right: auto;" />
            </td>
          </tr>
        </table>
        
        <div style="background: #4A6FA5; color: white; padding: 12px 20px;">
          <p style="margin: 0; font-size: 13px; font-weight: 500; text-align: center;">
            ◆ Embedded &nbsp;&nbsp; ◆ Dataloggers &nbsp;&nbsp; ◆ RF Design &nbsp;&nbsp; ◆ VLSI &nbsp;&nbsp; ◆ Trainings
          </p>
        </div>
      </div>

    </body>
    </html>
  `;
}

interface CreatorInfo {
  name: string;
  designation: string;
  digital_signature_path: string | null;
  email: string;
  mobile: string;
}

// Helper function to generate PDF with proper number formatting
async function generateProposalPDF(proposal: any, products: any[], companyInfo: any, creatorInfo: CreatorInfo): Promise<Buffer> {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;
  let currentY = 20;

  // Helper function to format currency properly for PDF
  const formatINR = (amount: number): string => {
    const num = Math.round(amount * 100) / 100;
    const parts = num.toFixed(2).split('.');
    const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return intPart + '.' + parts[1];
  };

  // Load images
  const fs = require('fs').promises;
  const path = require('path');
  
  let logoDataUrl: string | null = null;
  let blueStrapDataUrl: string | null = null;
  let qrCodeDataUrl: string | null = null;
  let nsicDataUrl: string | null = null;
  let isoDataUrl: string | null = null;
  let stampDataUrl: string | null = null;
  let creatorSignatureDataUrl: string | null = null;

  const base = path.join(process.cwd(), 'public');
  const readB64 = (p: string) => fs.readFile(p).then((b: Buffer) => 'data:image/png;base64,' + b.toString('base64')).catch(() => null);
  const sigPath = creatorInfo.digital_signature_path
    ? (creatorInfo.digital_signature_path.startsWith('/')
        ? path.join(process.cwd(), 'public', creatorInfo.digital_signature_path)
        : path.join(process.cwd(), 'public', 'uploads', 'employees', creatorInfo.digital_signature_path))
    : null;
  const [logo, strap, qr, nsic, iso, stamp, sig] = await Promise.all([
    readB64(path.join(base, 'techfluent-logo.png')),
    readB64(path.join(base, 'blue-line.png')),
    readB64(path.join(base, 'qr.png')),
    readB64(path.join(base, 'nsic.png')),
    readB64(path.join(base, 'iso.png')),
    readB64(path.join(base, 'Stamp.png')),
    sigPath ? readB64(sigPath) : Promise.resolve(null),
  ]);
  logoDataUrl = logo;
  blueStrapDataUrl = strap;
  qrCodeDataUrl = qr;
  nsicDataUrl = nsic;
  isoDataUrl = iso;
  stampDataUrl = stamp;
  creatorSignatureDataUrl = sig;

  // Add header function
  const addHeader = () => {
    if (blueStrapDataUrl) {
      try {
       doc.addImage(blueStrapDataUrl, 'PNG', 0, 0, 140, 7);

      } catch (err) {
        doc.setFillColor(74, 111, 165);
        doc.rect(0, 0, 100, 3, 'F');
      }
    }
    
    if (logoDataUrl) {
      try {
        doc.addImage(logoDataUrl, 'PNG', pageWidth - 55, 5, 50, 15);
      } catch (err) {
        doc.setFontSize(14);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(74, 111, 165);
        doc.text("TechFLUENT", pageWidth - 50, 10, { align: 'right' });
      }
    }
  };

  // Add footer function
// Replace the addFooter function in your send-email/route.ts file with this:

  // Add footer function
  const addFooter = (pageNum: number) => {
    const footerY = pageHeight - 30;
    
    doc.setFillColor(139, 125, 107);
    doc.rect(0, footerY, 40, 23, 'F');
    
    doc.setFillColor(232, 232, 232);
    doc.rect(40, footerY, pageWidth - 75, 23, 'F');
    
    doc.setFillColor(232, 232, 232);
    doc.rect(pageWidth - 35, footerY, 35, 23, 'F');

    if (qrCodeDataUrl) {
      try {
        doc.addImage(qrCodeDataUrl, 'PNG', 10, footerY + 2, 18, 18);
      } catch (err) {
        console.warn('Could not add QR code');
      }
    }

    doc.setFontSize(9);
    doc.setTextColor(51, 51, 51);
    doc.setFont("helvetica", "bold");
    doc.text(companyInfo.organization_company_name, pageWidth / 2, footerY + 4, { align: 'center' });
    
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(102, 102, 102);
    const addressLine1 = companyInfo.branch_address_line1 + ', ' + companyInfo.branch_address_line2;
    const addressLine2 = companyInfo.branch_city + ' - ' + companyInfo.branch_postal_code + ', ' + companyInfo.branch_state + ', ' + companyInfo.branch_country;
    doc.text(addressLine1, pageWidth / 2, footerY + 9, { align: 'center' });
    doc.text(addressLine2, pageWidth / 2, footerY + 12.5, { align: 'center' });
    doc.text('Phone: ' + companyInfo.branch_phone + '  Web: ' + companyInfo.website + '  Email: ' + companyInfo.branch_email, pageWidth / 2, footerY + 16, { align: 'center' });

    if (isoDataUrl) {
      try {
        doc.addImage(isoDataUrl, 'PNG', pageWidth - 32, footerY + 2, 25, 9);
      } catch (err) {
        console.warn('Could not add ISO cert');
      }
    }

    if (nsicDataUrl) {
      try {
        doc.addImage(nsicDataUrl, 'PNG', pageWidth - 32, footerY + 12, 25, 9);
      } catch (err) {
        console.warn('Could not add NSIC cert');
      }
    }

    doc.setFillColor(74, 111, 165);
    doc.rect(0, footerY + 23, pageWidth, 7, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.text("Embedded  |  Dataloggers  |  RF Design  |  VLSI  |  Trainings", pageWidth / 2, footerY + 27.5, { align: 'center' });
  };

  // First page header
  addHeader();

  currentY = 30;

  // Customer Details and Quote Info Side by Side
  const leftBoxX = 14;
  const leftBoxWidth = (pageWidth - 28 - 4) / 2; // 4 is gap between boxes
  const rightBoxX = leftBoxX + leftBoxWidth + 4;
  const rightBoxWidth = leftBoxWidth;
  const boxStartY = currentY;

  // LEFT SIDE - Customer Details Box
  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  
  // Customer Details Header
  doc.setFillColor(245, 245, 245);
  doc.rect(leftBoxX, currentY, leftBoxWidth, 8, 'FD');
  
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(51, 51, 51);
  doc.text("Customer Details", leftBoxX + 3, currentY + 5);
  
  currentY += 8;
  
  const customerBoxHeight = 36;
  const customerContentStartY = currentY;
  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  doc.rect(leftBoxX, currentY, leftBoxWidth, customerBoxHeight, 'D');
  
  currentY += 4;
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0, 0, 0);
  doc.text("To,", leftBoxX + 3, currentY);
  
  currentY += 4;
  doc.setFont("helvetica", "normal");
  
  if (proposal.proposal_authority) {
    const authorityLines = doc.splitTextToSize(proposal.proposal_authority, leftBoxWidth - 6);
    doc.text(authorityLines, leftBoxX + 3, currentY);
    currentY += authorityLines.length * 3.5;
  }
  
  currentY += 1;
  
  if (proposal.customer_name) {
    const nameLines = doc.splitTextToSize(proposal.customer_name, leftBoxWidth - 6);
    doc.text(nameLines, leftBoxX + 3, currentY);
    currentY += nameLines.length * 3.5;
  }
  
  if (proposal.customer_address) {
    const addressLines = doc.splitTextToSize(proposal.customer_address, leftBoxWidth - 6);
    doc.text(addressLines, leftBoxX + 3, currentY);
    currentY += addressLines.length * 3.5;
  }
  
  if (proposal.customer_country) {
    const locationParts = [proposal.customer_country, proposal.customer_pin_code ? `Pin: ${proposal.customer_pin_code}` : null]
      .filter(Boolean)
      .join(' - ');
    doc.text(locationParts, leftBoxX + 3, currentY);
  }

  // RIGHT SIDE - Quote Reference, Issue Date, Valid Till, Kind Attention
  let rightCurrentY = boxStartY;

// Quote Reference Box - Fully shaded
doc.setDrawColor(204, 204, 204);
doc.setLineWidth(0.5);
doc.setFillColor(245, 245, 245);  // Light gray background
doc.rect(rightBoxX, rightCurrentY, rightBoxWidth, 8, 'FD');  // Fill and Draw

doc.setFontSize(9);
doc.setFont("helvetica", "bold");
doc.setTextColor(51, 51, 51);
doc.text("Quote Reference: " + proposal.proposal_num, rightBoxX + 3, rightCurrentY + 5);

rightCurrentY += 8 + 2;  // Add small gap after quote reference

  // Issue Date Box
  doc.setFillColor(245, 245, 245);
  doc.rect(rightBoxX, rightCurrentY, rightBoxWidth, 8, 'FD');
  
  const issueDate = new Date(proposal.proposal_date);
  const issueDateStr = issueDate.getDate().toString().padStart(2, '0') + '/' + 
                       (issueDate.getMonth() + 1).toString().padStart(2, '0') + '/' + 
                       issueDate.getFullYear();
  
  doc.text("Issue Date: " + issueDateStr, rightBoxX + 3, rightCurrentY + 5);
  
  rightCurrentY += 8;


  // Valid Till Box
doc.setDrawColor(204, 204, 204);
doc.setLineWidth(0.5);
doc.setFillColor(245, 245, 245);
doc.rect(rightBoxX, rightCurrentY, rightBoxWidth, 8, 'FD');

const validDate = new Date(proposal.proposal_validity_date);
const validDateStr = validDate.getDate().toString().padStart(2, '0') + '/' + 
                     (validDate.getMonth() + 1).toString().padStart(2, '0') + '/' + 
                     validDate.getFullYear();

doc.setFontSize(9);
doc.setFont("helvetica", "bold");
doc.setTextColor(51, 51, 51);
doc.text("Valid Till: " + validDateStr, rightBoxX + 3, rightCurrentY + 5);

rightCurrentY += 8 + 4;  // Added extra space (changed from +8 to +8+4)

  // Kind Attention Box (if exists)
  if (proposal.customer_contact_person) {
    doc.setFillColor(245, 245, 245);
    doc.rect(rightBoxX, rightCurrentY, rightBoxWidth, 8, 'FD');
    
    doc.text("Kind Attention:", rightBoxX + 3, rightCurrentY + 5);
    rightCurrentY += 8;
    
    // Kind Attention Content
    doc.setDrawColor(204, 204, 204);
    doc.rect(rightBoxX, rightCurrentY, rightBoxWidth, 10, 'D');
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(proposal.customer_contact_person, rightBoxX + 3, rightCurrentY + 6);
    
    rightCurrentY += 10;
  }

  currentY = Math.max(customerContentStartY + customerBoxHeight, rightCurrentY) + 5;

  // Greeting
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  const salutation = proposal.proposal_salutation ? `Dear ${proposal.proposal_salutation},`  : "Dear Sir/Madam,";
  doc.text(salutation, 14, currentY);
  currentY += 7;

  // Subject Box
  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  doc.setFillColor(245, 245, 245);
  doc.rect(14, currentY, pageWidth - 28, 8, 'FD');
  
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(51, 51, 51);
  const subjectText = 'Sub: Submission of Quotation for ' + (proposal.enquiry_name || 'Products');
  const subjectLines = doc.splitTextToSize(subjectText, pageWidth - 34);
  doc.text(subjectLines, 17, currentY + 5);
  
  currentY += 8 + 5;

  // Introduction Box
  const introBoxX = 14;
  const introBoxWidth = pageWidth - 28;
  
  // Calculate intro text height
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  const introText = doc.splitTextToSize("We thank you very much for your valuable time and interest in our range of products and services. We herewith pleased to submit our best offer for your requirement as mentioned below. Should you require any more information/clarification please feel free to contact us.", introBoxWidth - 6);
  const introTextHeight = introText.length * 4 + 6;

  
  // Draw intro box border
  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  doc.rect(introBoxX, currentY, introBoxWidth, introTextHeight, 'D');
  
  // Add intro text inside box
  currentY += 5;
  doc.setTextColor(85, 85, 85);
  doc.text(introText, introBoxX + 3, currentY);
  currentY += introText.length * 5 + 8;

  // Products Table
  const tableData = products.map((product, index) => {
    const description = product.product_name + 
      (product.proposal_extra_information ? '\n' + product.proposal_extra_information  : '');
    
    const qty = product.proposal_product_qty || 1;
    const unitPrice = product.proposal_unit_price || 0;
    const basicPrice = qty * unitPrice;
    const uom = product.product_uom || '';
    const qtyWithUom = uom ? `${qty.toString()} ${uom}`  : qty.toString();
    
    return [
      (index + 1).toString(),
      description,
      qtyWithUom,
      formatINR(unitPrice),
      formatINR(basicPrice),
      (product.proposal_gst_rate || 18).toString() + '%',
      formatINR(product.proposal_total_price || 0)
    ];
  });

  // Calculate table width and center it
  const tableWidth = 15 + 50 + 18 + 25 + 25 + 18 + 28; // Sum of all column widths
  const leftMargin = (pageWidth - tableWidth) / 2;
  const rightMargin = leftMargin;

  autoTable(doc, {
    head: [['S.No', 'Description', 'Qty', 'Unit Price (Rs)','Basic Price (Rs)', 'GST (%)', 'Total (Rs)']],
    body: tableData,
    startY: currentY,
    styles: { 
      fontSize: 8, 
      cellPadding: 3,
      lineColor: [221, 221, 221],
      lineWidth: 0.1
    },
    headStyles: { 
      fillColor: [74, 111, 165],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
      fontSize: 8
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 15 },
      1: { cellWidth: 50 },
      2: { halign: 'center', cellWidth: 18 },
      3: { halign: 'right', cellWidth: 25 },
      4: { halign: 'right', cellWidth: 25 },
      5: { halign: 'center', cellWidth: 18 },
      6: { halign: 'right', cellWidth: 28, fontStyle: 'bold' }
    },
    foot: [
      [
        { content: 'Net Price without TAX', colSpan: 6, styles: { halign: 'right' } },
        { content: formatINR(proposal.proposal_subtotal || 0), styles: { halign: 'right' } }
      ],
      [
        { content: 'Total GST', colSpan: 6, styles: { halign: 'right' } },
        { content: formatINR(proposal.proposal_tax_amount || 0), styles: { halign: 'right' } }
      ],
      [
        { content: 'Grand Total', colSpan: 6, styles: { halign: 'right', fontStyle: 'bold' } },
        { content: formatINR(proposal.proposal_grand_total || 0), styles: { halign: 'right', fontStyle: 'bold' } }
      ]
    ],
    footStyles: {
      fillColor: [248, 249, 250],
      textColor: [0, 0, 0],
      fontStyle: 'bold'
    },
    margin: { left: leftMargin, right: rightMargin, bottom: 45 },
    didDrawPage: function(data) {
      currentY = data.cursor?.y || currentY;
      addFooter(doc.internal.getCurrentPageInfo().pageNumber);
    }
  });

  currentY = (doc as any).lastAutoTable.finalY + 10;

// Terms & Conditions - NEW PAGE
  doc.addPage();
  addHeader();
  currentY = 30;

  // Terms & Conditions Box with Header
  const termsBoxX = 14;
  const termsBoxWidth = pageWidth - 28;
  const termsHeaderHeight = 8;
  
  // Draw header box
  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  doc.setFillColor(245, 245, 245);
  doc.rect(termsBoxX, currentY, termsBoxWidth, termsHeaderHeight, 'FD');
  
  // Header text
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(51, 51, 51);
  doc.text("Terms & Conditions", termsBoxX + 3, currentY + 5.5);
  
  currentY += termsHeaderHeight;
  
  // Draw content box border
  const termsContentStartY = currentY;
  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  
  // We'll draw the bottom border after all content
  currentY += 5;
  
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(0, 0, 0);

  // Pre-requisite for placing PO
  doc.setFont("helvetica", "bold");
  const poLabel = "Pre-requisite for placing PO: ";
  const poLabelWidth = doc.getTextWidth(poLabel);
  doc.text(poLabel, termsBoxX + 3, currentY);
  
 doc.setFont("helvetica", "normal");
const poContent = 'Your purchase order has to be placed in the name of ' + 
  companyInfo.organization_company_name + ', ' + proposal.branch_short_name + ', ' +
  proposal.branch_address_line1 + ', ' + proposal.branch_address_line2 + ', ' +
  proposal.branch_city + ' - ' + proposal.branch_postal_code + ', ' + proposal.branch_state;

const poText = doc.splitTextToSize(poContent, termsBoxWidth - 10 - poLabelWidth);
doc.text(poText[0], termsBoxX + 3 + poLabelWidth, currentY);

if (poText.length > 1) {
  for (let i = 1; i < poText.length; i++) {
    currentY += 4;
    doc.text(poText[i], termsBoxX + 3, currentY);
  }
}
currentY += 8; 

  // Validity
  doc.setFont("helvetica", "bold");
  const validityLabel = "Validity of Quotation: ";
  const validityLabelWidth = doc.getTextWidth(validityLabel);
  doc.text(validityLabel, termsBoxX + 3, currentY);
  
  doc.setFont("helvetica", "normal");
  const validityText = proposal.proposal_validity_of_quotation
    ? proposal.proposal_validity_of_quotation
    : "Quote shall remain valid for 60 Days from the date of issue.";
  const validityLines = doc.splitTextToSize(validityText, termsBoxWidth - 10 - validityLabelWidth);
  doc.text(validityLines[0], termsBoxX + 3 + validityLabelWidth, currentY);
  
  if (validityLines.length > 1) {
    currentY += 4.5;
    for (let i = 1; i < validityLines.length; i++) {
      doc.text(validityLines[i], termsBoxX + 3, currentY);
      currentY += 4.5;
    }
  }
  currentY += 8;

  // Payment Terms
  doc.setFont("helvetica", "bold");
  const paymentLabel = "Payment Terms: ";
  const paymentLabelWidth = doc.getTextWidth(paymentLabel);
  doc.text(paymentLabel, termsBoxX + 3, currentY);
  
  doc.setFont("helvetica", "normal");
  const paymentTerms = proposal.proposal_payment_terms || 'As per standard terms';
  const paymentLines = doc.splitTextToSize(paymentTerms, termsBoxWidth - 10 - paymentLabelWidth);
  doc.text(paymentLines[0], termsBoxX + 3 + paymentLabelWidth, currentY);
  
  if (paymentLines.length > 1) {
    currentY += 4.5;
    for (let i = 1; i < paymentLines.length; i++) {
      doc.text(paymentLines[i], termsBoxX + 3, currentY);
      currentY += 4.5;
    }
  }
  currentY += 8;

  // GST
  doc.setFont("helvetica", "bold");
  const gstLabel = "GST: ";
  const gstLabelWidth = doc.getTextWidth(gstLabel);
  doc.text(gstLabel, termsBoxX + 3, currentY);
  
  doc.setFont("helvetica", "normal");
  doc.text("GST Included in the above Prices", termsBoxX + 3 + gstLabelWidth, currentY);
  currentY += 8;

  // GST Number
  if (companyInfo.branch_gst_number) {
    doc.setFont("helvetica", "bold");
    const gstNumLabel = "GST Number: ";
    const gstNumLabelWidth = doc.getTextWidth(gstNumLabel);
    doc.text(gstNumLabel, termsBoxX + 3, currentY);
    
    doc.setFont("helvetica", "normal");
    doc.text(companyInfo.branch_gst_number, termsBoxX + 3 + gstNumLabelWidth, currentY);
    currentY += 8;
  }

  // Delivery
  doc.setFont("helvetica", "bold");
  const deliveryLabel = "Delivery: ";
  const deliveryLabelWidth = doc.getTextWidth(deliveryLabel);
  doc.text(deliveryLabel, termsBoxX + 3, currentY);
  
  doc.setFont("helvetica", "normal");
  const deliveryTerms = proposal.proposal_delivery_terms || '03 - 04 Weeks from the date of Receipt of PO';
  const deliveryLines = doc.splitTextToSize(deliveryTerms, termsBoxWidth - 10 - deliveryLabelWidth);
  doc.text(deliveryLines[0], termsBoxX + 3 + deliveryLabelWidth, currentY);
  
  if (deliveryLines.length > 1) {
    currentY += 4.5;
    for (let i = 1; i < deliveryLines.length; i++) {
      doc.text(deliveryLines[i], termsBoxX + 3, currentY);
      currentY += 4.5;
    }
  }
  currentY += 8;

  // Order Cancellation
  doc.setFont("helvetica", "bold");
  const cancellationLabel = "Order cancellation: ";
  const cancellationLabelWidth = doc.getTextWidth(cancellationLabel);
  doc.text(cancellationLabel, termsBoxX + 3, currentY);
  
  doc.setFont("helvetica", "normal");
  const cancellationText = proposal.proposal_order_cancellation
    ? proposal.proposal_order_cancellation
    : "Purchase order once placed cannot be cancelled";
  const cancellationLines = doc.splitTextToSize(cancellationText, termsBoxWidth - 10 - cancellationLabelWidth);
  doc.text(cancellationLines[0], termsBoxX + 3 + cancellationLabelWidth, currentY);
  
  if (cancellationLines.length > 1) {
    currentY += 4.5;
    for (let i = 1; i < cancellationLines.length; i++) {
      doc.text(cancellationLines[i], termsBoxX + 3, currentY);
      currentY += 4.5;
    }
  }
  currentY += 8;

  // Warranty
  if (proposal.proposal_warranty) {
    doc.setFont("helvetica", "bold");
    const warrantyLabel = "Warranty: ";
    const warrantyLabelWidth = doc.getTextWidth(warrantyLabel);
    doc.text(warrantyLabel, termsBoxX + 3, currentY);
    
    doc.setFont("helvetica", "normal");
    const warrantyLines = doc.splitTextToSize(proposal.proposal_warranty, termsBoxWidth - 10 - warrantyLabelWidth);
    doc.text(warrantyLines[0], termsBoxX + 3 + warrantyLabelWidth, currentY);
    
    if (warrantyLines.length > 1) {
      currentY += 4.5;
      for (let i = 1; i < warrantyLines.length; i++) {
        doc.text(warrantyLines[i], termsBoxX + 3, currentY);
        currentY += 4.5;
      }
    }
    currentY += 8;
  }

  // Payment Mode
  doc.setFont("helvetica", "bold");
  const paymentModeLabel = "Payment Mode: ";
  const paymentModeLabelWidth = doc.getTextWidth(paymentModeLabel);
  doc.text(paymentModeLabel, termsBoxX + 3, currentY);
  
  doc.setFont("helvetica", "normal");
  const paymentModeText = 'Through DD/Cheques (OR) Wire transfer NEFT/RTGS payment can be sent in the name and account of ' + 
    companyInfo.organization_company_name;
  const paymentModeLines = doc.splitTextToSize(paymentModeText, termsBoxWidth - 10 - paymentModeLabelWidth);
  doc.text(paymentModeLines[0], termsBoxX + 3 + paymentModeLabelWidth, currentY);
  
  if (paymentModeLines.length > 1) {
    currentY += 4.5;
    for (let i = 1; i < paymentModeLines.length; i++) {
      doc.text(paymentModeLines[i], termsBoxX + 3, currentY);
      currentY += 4.5;
    }
  }
  currentY += 5;
  
  // Draw the bottom border of the terms box
  const termsBoxHeight = currentY - termsContentStartY;
  doc.setDrawColor(204, 204, 204);
  doc.setLineWidth(0.5);
  doc.rect(termsBoxX, termsContentStartY, termsBoxWidth, termsBoxHeight, 'D');
  
  currentY += 30;

//   // Bank Details
//   doc.setFillColor(255, 243, 205);
//   doc.roundedRect(14, currentY, pageWidth - 28, 40, 3, 3, 'F');
//   doc.setDrawColor(255, 193, 7);
//   doc.setLineWidth(1);
//   doc.line(14, currentY, 14, currentY + 40);

// doc.setFontSize(11);
// doc.setFont("helvetica", "bold");
// doc.setTextColor(133, 100, 4);
// doc.text("OUR BANK DETAILS:", 18, currentY + 8);

// doc.setFontSize(9);
// doc.setFont("helvetica", "normal");
// currentY += 14;
// doc.text("Account Name: TECHFLUENT SOLUTIONS PRIVATE LIMITED", 18, currentY);
// doc.text("Bank: Bank of Baroda", 18, currentY + 5);
// doc.text("Account Number: 33260200000708", 18, currentY + 10);
// doc.text("Account Type: Current Account", 18, currentY + 15);
// doc.text("IFSC Code: BARBOTARNAK", 18, currentY + 20);
// doc.text("Branch: Tarnaka", 18, currentY + 25);


//   currentY += 32;

  // Signature block: creator's name, digital signature and stamp
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Best Regards,", 14, currentY);
  currentY += 5;
  doc.text('For ' + companyInfo.organization_company_name, 14, currentY);
  currentY += 10;

  const sigLeft = 14;
  const sigWidth = 40;
  const sigHeight = 18;
  const stampWidth = 18;
  const stampHeight = 18;
  const gap = 4;

  if (creatorSignatureDataUrl) {
    try {
      doc.addImage(creatorSignatureDataUrl, 'PNG', sigLeft, currentY, sigWidth, sigHeight);
    } catch (err) {
      console.warn('Could not add creator signature image');
    }
  }
  if (stampDataUrl) {
    try {
      doc.addImage(stampDataUrl, 'PNG', sigLeft + sigWidth + gap, currentY, stampWidth, stampHeight);
    } catch (err) {
      console.warn('Could not add stamp image');
    }
  }

  currentY += Math.max(sigHeight, stampHeight) + 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  const nameWithComma = creatorInfo.name.trim().replace(/,$/, '') + ',';
  doc.text(nameWithComma, 14, currentY);
  let textLineOffset = 5;
  if (creatorInfo.designation) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(60, 60, 60);
    const designationText = creatorInfo.designation.trim().replace(/\.$/, '') + '.';
    doc.text(designationText, 14, currentY + textLineOffset);
    textLineOffset += 5;
  }
  if (creatorInfo.mobile) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(0, 0, 0);
    const mobileDisplay = creatorInfo.mobile.trim().startsWith('+91') ? creatorInfo.mobile.trim() : '+91-' + creatorInfo.mobile.trim();
    doc.text("Mobile: " + mobileDisplay, 14, currentY + textLineOffset);
    textLineOffset += 5;
  }
  if (creatorInfo.email) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(0, 0, 0);
    doc.text("Email: " + creatorInfo.email, 14, currentY + textLineOffset);
    textLineOffset += 5;
  }
  doc.setFontSize(9);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(100);
  doc.text("*** This is a System Generated Quote ***", pageWidth / 2, currentY + textLineOffset + 12, { align: 'center' });

  // Add footer to all pages
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    if (i > 1) {
      addHeader();
    }
    addFooter(i);
  }

  return Buffer.from(doc.output('arraybuffer'));
}