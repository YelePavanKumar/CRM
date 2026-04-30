// app/api/enquiry/add/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { ensureEnquiryAccess } from '../_utils/access';
import nodemailer from 'nodemailer';

export async function POST(request: NextRequest) {
  try {
    const access = await ensureEnquiryAccess();
    if (!access.allowed) {
      return access.response;
    }

    const formData = await request.formData();

    // 🔍 DEBUG: Log all incoming form data
    console.log('=== INCOMING FORM DATA ===');
    for (const [key, value] of formData.entries()) {
      if (value instanceof File) {
        console.log(`${key}: [File] ${value.name} (${value.size} bytes)`);
      } else {
        console.log(`${key}:`, value);
      }
    }
    console.log('========================\n');

    const data = {
      opportunityName: formData.get('opportunityName') as string,
      contactName: formData.get('contactName') as string | null,
      type: formData.get('type') as string | null,
      leadSource: formData.get('leadSource') as string | null,
      assignedTo: formData.get('assignedTo') ? Number(formData.get('assignedTo')) : null,
      campaignSource: formData.get('campaignSource') as string | null,
      weightedRevenue: formData.get('weightedRevenue') ? Number(formData.get('weightedRevenue')) : null,
      organizationName: formData.get('organizationName') as string | null,
      customerId: formData.get('customerId') ? Number(formData.get('customerId')) : null,
      customerName: formData.get('customerName') as string | null, // ✅ Added
      branchId: formData.get('branchId') ? Number(formData.get('branchId')) : null,
      amount: formData.get('amount') ? Number(formData.get('amount')) : null,
      expectedCloseDate: formData.get('expectedCloseDate') as string | null,
      nextStep: formData.get('nextStep') as string | null,
      salesStage: formData.get('salesStage') as string | null,
      probability: formData.get('probability') ? Number(formData.get('probability')) : null,
      description: formData.get('description') as string | null,
      comment: formData.get('comment') as string | null,
      createdBy: formData.get('createdBy') ? Number(formData.get('createdBy')) : null,
      technicalDemoRequired: formData.get('technicalDemoRequired') as string | null,
      securityDepositRequired: formData.get('securityDepositRequired') === '1' ? 1 : 0,
      securityDepositAmount: formData.get('securityDepositAmount') ? Number(formData.get('securityDepositAmount')) : null,
      tenderFeeRequired: formData.get('tenderFeeRequired') === '1' ? 1 : 0,
      tenderFeeAmount: formData.get('tenderFeeAmount') ? Number(formData.get('tenderFeeAmount')) : null,
    };

    // 🔍 DEBUG: Log parsed data object
    console.log('=== PARSED DATA OBJECT ===');
    console.log(JSON.stringify(data, null, 2));
    console.log('Technical Demo Required:', data.technicalDemoRequired);
    console.log('========================\n');

    const productsJson = formData.get('products') as string;
    
    // 🔍 DEBUG: Log products data
    console.log('=== PRODUCTS DATA ===');
    console.log('Raw products JSON:', productsJson);
    const products = productsJson ? JSON.parse(productsJson) : [];
    console.log('Parsed products:', JSON.stringify(products, null, 2));
    console.log('Products count:', products.length);
    console.log('========================\n');

    // 🔍 DEBUG: Log attachments
    const files = formData.getAll('attachments') as File[];
    console.log('=== ATTACHMENTS ===');
    console.log('Number of files:', files.length);
    files.forEach((file, index) => {
      console.log(`File ${index + 1}:`, {
        name: file.name,
        size: file.size,
        type: file.type
      });
    });
    console.log('========================\n');

    // 🔍 DEBUG: Check for missing required fields
    console.log('=== VALIDATION CHECK ===');
    console.log('opportunityName exists:', !!data.opportunityName);
    console.log('opportunityName value:', data.opportunityName);
    console.log('========================\n');

    if (!data.opportunityName) {
      console.error('❌ Validation failed: Opportunity Name is missing');
      return NextResponse.json({ error: 'Opportunity Name is required' }, { status: 400 });
    }

    // Get a client from the pool for transactions
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // 🔍 DEBUG: Log SQL values before insertion
      const leadValues = [
        data.opportunityName,
        data.contactName,
        data.type,
        data.leadSource,
        data.assignedTo,
        data.campaignSource,
        data.weightedRevenue,
        data.organizationName,
        data.customerId,
        data.customerName,
        data.branchId,
        data.amount,
        data.expectedCloseDate && data.expectedCloseDate.trim() !== '' ? data.expectedCloseDate : null,
        data.nextStep,
        data.salesStage,
        data.probability,
        data.description,
        data.technicalDemoRequired || 'Not Required',
        data.securityDepositRequired,
        data.securityDepositAmount,
        data.tenderFeeRequired,
        data.tenderFeeAmount,
        data.createdBy,
      ];

      console.log('=== SQL INSERT VALUES ===');
      console.log(JSON.stringify(leadValues, null, 2));
      console.log('========================\n');

      const insertLeadSQL = `
        INSERT INTO crm_enquiry
          (enquiry_name, enquiry_contact_name, enquiry_type, enquiry_source, enquiry_assigned_to, enquiry_campaign_source,
           enquiry_weighted_revenue, enquiry_organization_name, enquiry_customer_id, enquiry_customer_name, enquiry_branch_id, 
           enquiry_amount, enquiry_expected_close_date, enquiry_next_step, enquiry_sales_stage, enquiry_probability, 
           enquiry_description, enquiry_technical_demo_required, enquiry_security_deposit_required, enquiry_security_deposit_amount,
           enquiry_tender_fee_required, enquiry_tender_fee_amount, enquiry_created_by, enquiry_modified_on, enquiry_modified_by)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, NULL, NULL)
        RETURNING enquiry_id
      `;

      const leadResult = await client.query(insertLeadSQL, leadValues);
      const enquiryId = leadResult.rows[0].enquiry_id;

      console.log('✅ Enquiry inserted successfully with ID:', enquiryId);

      // Comment
      if (data.comment) {
        console.log('📝 Inserting comment...');
        await client.query(
          `INSERT INTO crm_enquiry_comment (enquiry_id, enquiry_comment_text, enquiry_comment_commented_by)
           VALUES ($1, $2, $3)`,
          [enquiryId, data.comment, data.createdBy]
        );
        console.log('✅ Comment inserted');
      }

      // Attachments
      if (files.length > 0) {
        console.log(`📎 Processing ${files.length} attachments...`);
        const uploadDir = path.join(process.cwd(), 'public', 'uploads');
        await mkdir(uploadDir, { recursive: true });

        for (const file of files) {
          const arrayBuffer = await file.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);

          const fileName = `${Date.now()}-${file.name}`;
          const filePath = path.join(uploadDir, fileName);

          await writeFile(filePath, buffer);
          console.log(`✅ File saved: ${fileName}`);

          await client.query(
            `INSERT INTO crm_enquiry_attachment (enquiry_id, enquiry_attachment_file_name, enquiry_attachment_file_path, enquiry_attachment_uploaded_on, enquiry_attachment_uploaded_by)
             VALUES ($1, $2, $3, CURRENT_TIMESTAMP, $4)`,
            [enquiryId, file.name, `/uploads/${fileName}`, data.createdBy]
          );
        }
        console.log('✅ All attachments processed');
      }

      // Products
      if (products && products.length > 0) {
        console.log(`🛒 Processing ${products.length} products...`);
        for (const product of products) {
          const productId = product.product_id;
          const quantity = product.enquiry_product_quantity;
          const price = product.enquiry_product_price;
          const customerDescription = product.customer_description || null;

          console.log('Product:', { productId, quantity, price, customerDescription });

          if (productId === undefined || quantity === undefined || price === undefined) {
            throw new Error('Product data is incomplete - contains undefined values');
          }

          await client.query(
            `INSERT INTO crm_enquiry_product 
              (enquiry_id, product_id, enquiry_product_quantity, enquiry_product_price, customer_description, enquiry_product_created_on, enquiry_product_modified_on)
             VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, NULL)`,
            [enquiryId, productId, quantity, price, customerDescription]
          );
        }
        console.log('✅ All products inserted');
      }

      await client.query('COMMIT');

      console.log('✅ Transaction committed successfully\n');

      

      // Send email notifications and create in-app notification asynchronously in the background (non-blocking)
      if (data.assignedTo) {
        // Don't await - let it run in the background
        sendAssignmentEmails({
          enquiryId,
          enquiryName: data.opportunityName,
          assignedToEmployeeId: data.assignedTo,
          createdByEmployeeId: data.createdBy,
        }).catch((emailError: any) => {
          console.error('❌ Failed to send assignment emails:', emailError);
          console.error('❌ Email error details:', emailError);
          // Don't fail the request if email fails, just log the error
        });

        // Create in-app notification for the assigned employee
        createEnquiryAssignmentNotification({
          enquiryId,
          enquiryName: data.opportunityName,
          assignedToEmployeeId: data.assignedTo,
        }).catch((notifError: any) => {
          console.error('❌ Failed to create assignment notification:', notifError);
          // Don't fail the request if notification fails, just log the error
        });
      }

      return NextResponse.json({
        message: 'Enquiry created successfully',
        leadId: enquiryId,
      });
    } catch (err) {
      await client.query('ROLLBACK');
      
      console.error('❌ Transaction failed:', err);
      return NextResponse.json({ error: 'Failed to create lead' }, { status: 500 });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('❌ Error handling request:', error);
    return NextResponse.json({ error: 'Unexpected server error' }, { status: 500 });
  }
}

// Helper function to send assignment emails
async function sendAssignmentEmails(
  data: {
    enquiryId: number;
    enquiryName: string;
    assignedToEmployeeId: number;
    createdByEmployeeId: number | null;
  }
) {
  // Get a new connection for email queries
  
  try {
    console.log('📧 Starting email notification process...');
    console.log('📧 Enquiry ID:', data.enquiryId);
    console.log('📧 Assigned To Employee ID:', data.assignedToEmployeeId);
    console.log('📧 Created By Employee ID:', data.createdByEmployeeId);

    // Get assigned employee details
    const assignedEmployeeResult = await pool.query(
      `SELECT 
        employee_id,
        employee_first_name || ' ' || employee_last_name as full_name,
        employee_email
      FROM crm_employee
      WHERE employee_id = $1 AND employee_date_of_reliving IS NULL`,
      [data.assignedToEmployeeId]
    );

    if (assignedEmployeeResult.rows.length === 0) {
      console.log('⚠️ Assigned employee not found, skipping email');
      return;
    }

    const assignedEmployee = assignedEmployeeResult.rows[0];
    console.log('📧 Assigned Employee:', assignedEmployee.full_name, assignedEmployee.employee_email);
    
    if (!assignedEmployee.employee_email) {
      console.log('⚠️ Assigned employee has no email, skipping email');
      return;
    }

    // Get creator employee details (name and email)
    let creatorName = 'System';
    let creatorEmail: string | null = null;
    if (data.createdByEmployeeId) {
      const creatorResult = await pool.query(
        `SELECT 
          employee_first_name || ' ' || employee_last_name as full_name,
          employee_email
        FROM crm_employee
        WHERE employee_id = $1`,
        [data.createdByEmployeeId]
      );
      if (creatorResult.rows.length > 0) {
        creatorName = creatorResult.rows[0].full_name || 'System';
        creatorEmail = creatorResult.rows[0].employee_email || null;
        console.log('📧 Creator:', creatorName, creatorEmail);
      }
    }

    // Use system email as fallback if creator doesn't have email
    const fromEmail = creatorEmail || process.env.SMTP_USER || '';
    const fromName = creatorName || 'CRM System';
    
    if (!fromEmail) {
      console.log('⚠️ No email address available (creator or system), skipping email notification');
      return;
    }

    console.log('📧 Using email from:', fromName, '<' + fromEmail + '>');

    // Get CEO email - DISABLED: No longer sending emails to CEO
    // const ceoResult = await pool.query(
    //   `SELECT employee_email, employee_first_name || ' ' || employee_last_name as full_name
    //   FROM crm_employee
    //   WHERE LOWER(employee_designation) = 'ceo' 
    //     AND employee_date_of_reliving IS NULL
    //     AND employee_email IS NOT NULL
    //   LIMIT 1`
    // );

    // Get Business Head email (in Marketing department) - DISABLED: No longer sending emails to Business Head
    // const businessHeadResult = await pool.query(
    //   `SELECT employee_email, employee_first_name || ' ' || employee_last_name as full_name
    //   FROM crm_employee
    //   WHERE department_id = 3 
    //     AND LOWER(employee_designation) LIKE '%business head%'
    //     AND employee_date_of_reliving IS NULL
    //     AND employee_email IS NOT NULL
    //   LIMIT 1`
    // );

    // Configure email transport
    const smtpHost = process.env.SMTP_HOST || 'mx-s3.vivawebhost.com';
    const smtpPort = parseInt(process.env.SMTP_PORT || '587');
    const smtpUser = process.env.SMTP_USER;
    const smtpPassword = process.env.SMTP_PASSWORD;

    console.log('📧 SMTP Config:', {
      host: smtpHost,
      port: smtpPort,
      user: smtpUser ? smtpUser.substring(0, 3) + '***'  : 'NOT SET',
      hasPassword: !!smtpPassword
    });

    if (!smtpUser || !smtpPassword) {
      console.error('❌ SMTP credentials not configured. Please set SMTP_USER and SMTP_PASSWORD environment variables.');
      return;
    }

    const transportConfig = {
      host: smtpHost,
      port: smtpPort,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: smtpUser,
        pass: smtpPassword,
      },
      tls: {
        rejectUnauthorized: false
      }
    };

    const transporter = nodemailer.createTransport(transportConfig);

    // Verify SMTP connection
    try {
      await transporter.verify();
      console.log('✅ SMTP connection verified successfully');
    } catch (verifyError: any) {
      console.error('❌ SMTP verification failed:', verifyError.message);
      throw new Error(`SMTP connection failed: ${verifyError.message}`);
    }

    // Helper function to generate email HTML
    const generateEmailHTML = (recipientName: string, recipientType: 'assigned' | 'ceo' | 'businessHead') => {
      let headerText = 'Enquiry Assignment Notification';
      let greeting = `Dear ${recipientName},`;
      let mainContent = '';
      
      if (recipientType === 'assigned') {
        mainContent = `
          <div class="info-box">
            <p><strong>${creatorName}</strong> has assigned the following enquiry to you:</p>
            <p><strong>Enquiry Name:</strong> ${data.enquiryName}</p>
            <p><strong>Enquiry ID:</strong> ${data.enquiryId}</p>
          </div>
          <p>Please review and take necessary action on this enquiry.</p>
          <p>You can access the enquiry details in the CRM system.</p>
        `;
      } else if (recipientType === 'ceo') {
        headerText = 'Enquiry Assignment Notification - For Your Information';
        mainContent = `
          <div class="info-box">
            <p>This is to inform you that <strong>${creatorName}</strong> has assigned an enquiry to <strong>${assignedEmployee.full_name}</strong>:</p>
            <p><strong>Enquiry Name:</strong> ${data.enquiryName}</p>
            <p><strong>Enquiry ID:</strong> ${data.enquiryId}</p>
            <p><strong>Assigned To:</strong> ${assignedEmployee.full_name}</p>
          </div>
          <p>This notification is for your information and oversight.</p>
        `;
      } else if (recipientType === 'businessHead') {
        headerText = 'Enquiry Assignment Notification - For Your Information';
        mainContent = `
          <div class="info-box">
            <p>This is to inform you that <strong>${creatorName}</strong> has assigned an enquiry to <strong>${assignedEmployee.full_name}</strong>:</p>
            <p><strong>Enquiry Name:</strong> ${data.enquiryName}</p>
            <p><strong>Enquiry ID:</strong> ${data.enquiryId}</p>
            <p><strong>Assigned To:</strong> ${assignedEmployee.full_name}</p>
          </div>
          <p>This notification is for your information and oversight.</p>
        `;
      }

      return `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #2563eb; color: white; padding: 20px; text-align: center; }
            .content { background-color: #f9fafb; padding: 20px; margin-top: 20px; }
            .info-box { background-color: white; padding: 15px; margin: 10px 0; border-left: 4px solid #2563eb; }
            .footer { text-align: center; margin-top: 20px; color: #6b7280; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h2>${headerText}</h2>
            </div>
            <div class="content">
              <p>${greeting}</p>
              ${mainContent}
            </div>
            <div class="footer">
              <p>This email was sent by ${creatorName} through the CRM System.</p>
              <p>You can reply directly to this email to contact ${creatorName}.</p>
            </div>
          </div>
        </body>
        </html>
      `;
    };

    // Helper function to generate email text
    const generateEmailText = (recipientName: string, recipientType: 'assigned' | 'ceo' | 'businessHead') => {
      let subjectText = 'Enquiry Assignment Notification';
      let mainContent = '';
      
      if (recipientType === 'assigned') {
        mainContent = `
${creatorName} has assigned the following enquiry to you:

Enquiry Name: ${data.enquiryName}
Enquiry ID: ${data.enquiryId}

Please review and take necessary action on this enquiry.

You can access the enquiry details in the CRM system.
        `;
      } else if (recipientType === 'ceo' || recipientType === 'businessHead') {
        subjectText = 'Enquiry Assignment Notification - For Your Information';
        mainContent = `
This is to inform you that ${creatorName} has assigned an enquiry to ${assignedEmployee.full_name}:

Enquiry Name: ${data.enquiryName}
Enquiry ID: ${data.enquiryId}
Assigned To: ${assignedEmployee.full_name}

This notification is for your information and oversight.
        `;
      }

      return `
${subjectText}

Dear ${recipientName},

${mainContent}

---
This email was sent by ${creatorName} through the CRM System.
You can reply directly to this email to contact ${creatorName}.
      `;
    };

    // Send email to assigned employee
    const assignedEmailSubject = `Enquiry Assignment: ${data.enquiryName}`;
    const assignedMailOptions = {
      from: `"${fromName}" <${fromEmail}>`,
      to: assignedEmployee.employee_email,
      subject: assignedEmailSubject,
      html: generateEmailHTML(assignedEmployee.full_name, 'assigned'),
      text: generateEmailText(assignedEmployee.full_name, 'assigned'),
      replyTo: creatorEmail || fromEmail,
    };

    try {
      console.log('📧 Attempting to send email to assigned employee:', assignedEmployee.employee_email);
      const assignedInfo = await transporter.sendMail(assignedMailOptions);
      console.log('✅ Assignment email sent to assigned employee successfully!');
      console.log('📧 Message ID:', assignedInfo.messageId);
      console.log('📧 Sent to:', assignedEmployee.employee_email);
    } catch (error: any) {
      console.error('❌ Failed to send email to assigned employee:', error.message);
      console.error('❌ Error details:', error);
      throw error;
    }

    // DISABLED: No longer sending emails to CEO when creating enquiry
    // Send separate email to CEO if exists
    // if (ceoResult.rows.length > 0 && ceoResult.rows[0].employee_email) {
    //   const ceoEmailSubject = `Enquiry Assignment Notification: ${data.enquiryName}`;
    //   const ceoMailOptions = {
    //     from: `"${fromName}" <${fromEmail}>`,
    //     to: ceoResult.rows[0].employee_email,
    //     subject: ceoEmailSubject,
    //     html: generateEmailHTML(ceoResult.rows[0].full_name || 'CEO', 'ceo'),
    //     text: generateEmailText(ceoResult.rows[0].full_name || 'CEO', 'ceo'),
    //     replyTo: creatorEmail || fromEmail,
    //   };

    //   try {
    //     console.log('📧 Attempting to send email to CEO:', ceoResult.rows[0].employee_email);
    //     const ceoInfo = await transporter.sendMail(ceoMailOptions);
    //     console.log('✅ Assignment email sent to CEO successfully!');
    //     console.log('📧 Message ID:', ceoInfo.messageId);
    //     console.log('📧 Sent to CEO:', ceoResult.rows[0].employee_email);
    //   } catch (error: any) {
    //     console.error('❌ Failed to send email to CEO:', error.message);
    //     // Continue with other emails even if CEO email fails
    //   }
    // } else {
    //   console.log('⚠️ CEO not found or has no email, skipping CEO notification');
    // }

    // DISABLED: No longer sending emails to Business Head when creating enquiry
    // Send separate email to Business Head if exists
    // if (businessHeadResult.rows.length > 0 && businessHeadResult.rows[0].employee_email) {
    //   const businessHeadEmailSubject = `Enquiry Assignment Notification: ${data.enquiryName}`;
    //   const businessHeadMailOptions = {
    //     from: `"${fromName}" <${fromEmail}>`,
    //     to: businessHeadResult.rows[0].employee_email,
    //     subject: businessHeadEmailSubject,
    //     html: generateEmailHTML(businessHeadResult.rows[0].full_name || 'Business Head', 'businessHead'),
    //     text: generateEmailText(businessHeadResult.rows[0].full_name || 'Business Head', 'businessHead'),
    //     replyTo: creatorEmail || fromEmail,
    //   };

    //   try {
    //     console.log('📧 Attempting to send email to Business Head:', businessHeadResult.rows[0].employee_email);
    //     const businessHeadInfo = await transporter.sendMail(businessHeadMailOptions);
    //     console.log('✅ Assignment email sent to Business Head successfully!');
    //     console.log('📧 Message ID:', businessHeadInfo.messageId);
    //     console.log('📧 Sent to Business Head:', businessHeadResult.rows[0].employee_email);
    //   } catch (error: any) {
    //     console.error('❌ Failed to send email to Business Head:', error.message);
    //     // Continue even if Business Head email fails
    //   }
    // } else {
    //   console.log('⚠️ Business Head not found or has no email, skipping Business Head notification');
    // }

    console.log('✅ Email notification process completed');
  } catch (error: any) {
    console.error('❌ Error sending assignment emails:');
    console.error('❌ Error message:', error.message);
    console.error('❌ Error stack:', error.stack);
    console.error('❌ Full error:', JSON.stringify(error, null, 2));
    // Don't throw - this is background processing
  } finally {
    
  }
}

// Helper function to create in-app notification when enquiry is assigned
async function createEnquiryAssignmentNotification(
  data: {
    enquiryId: number;
    enquiryName: string;
    assignedToEmployeeId: number;
  }
) {
  try {
    console.log('🔔 Creating enquiry assignment notification...');
    console.log('🔔 Enquiry ID:', data.enquiryId);
    console.log('🔔 Assigned To Employee ID:', data.assignedToEmployeeId);

    
    try {
      // Insert notification into database
      await pool.query(
        `INSERT INTO crm_notifications (
          employee_id,
          notification_type,
          notification_title,
          notification_message,
          notification_link_url
        ) VALUES ($1, $2, $3, $4, $5)`,
        [
          data.assignedToEmployeeId,
          'enquiry',
          'Enquiry Assigned to You',
          `The enquiry "${data.enquiryName}" has been assigned to you.`,
          `/enquiry/view/${data.enquiryId}`
        ]
      );

      console.log('✅ Notification created successfully');
    } finally {
      
    }
  } catch (error) {
    console.error('❌ Error creating notification:', error);
    throw error;
  }
}