// app/api/fsn/add/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { ensureFsnAccess } from '../_utils/access';
import nodemailer from 'nodemailer';
import { getCeoNotificationRecipient } from '../../_utils/resolveCeoRecipient';

/**
 * Generate FSN number within a transaction (thread-safe)
 * This function must be called within an active transaction
 */
async function generateFSNNumberInTransaction(client: any): Promise<string> {
  const year = new Date().getFullYear();
  const month = String(new Date().getMonth() + 1).padStart(2, '0');
  const pattern = `FSN${year}${month}%`;

  // Use SELECT FOR UPDATE to lock rows and prevent concurrent access
  let result: any;
  try {
    result = await client.query(
      `SELECT fsn_num FROM crm_fsn 
       WHERE fsn_num LIKE $1 
       ORDER BY fsn_num DESC 
       LIMIT 1
       FOR UPDATE`,
      [pattern]
    );
  } catch (lockError: any) {
    // If FOR UPDATE fails, try without it (fallback)
    console.warn('FOR UPDATE failed, using fallback method:', lockError.message);
    result = await client.query(
      `SELECT fsn_num FROM crm_fsn 
       WHERE fsn_num LIKE $1 
       ORDER BY fsn_num DESC 
       LIMIT 1`,
      [pattern]
    );
  }

  let nextNumber = 1;
  if (result.rows && Array.isArray(result.rows) && result.rows.length > 0) {
    const rowData = result.rows[0] as { fsn_num: string };
    if (rowData && rowData.fsn_num) {
      const lastFsnNo = rowData.fsn_num;
      // Extract the last 4 digits (the sequential number part)
      const lastNumber = parseInt(lastFsnNo.slice(-4));
      if (!isNaN(lastNumber) && lastNumber > 0) {
        nextNumber = lastNumber + 1;
      }
    }
  }

  // Generate the new FSN number
  let fsnNum = `FSN${year}${month}${String(nextNumber).padStart(4, '0')}`;

  // Retry logic: if number exists, increment until we find a free one
  let attempts = 0;
  const maxAttempts = 100; // Safety limit
  
  while (attempts < maxAttempts) {
    // Check if the number already exists
    const checkResult = await client.query(
      `SELECT fsn_id FROM crm_fsn WHERE fsn_num = $1 LIMIT 1`,
      [fsnNum]
    );

    if (!checkResult.rows || !Array.isArray(checkResult.rows) || checkResult.rows.length === 0) {
      // Number is available, return it
      return fsnNum;
    }

    // Number exists, try next number
    nextNumber += 1;
    fsnNum = `FSN${year}${month}${String(nextNumber).padStart(4, '0')}`;
    attempts += 1;
  }

  // If we exhausted all attempts, throw error
  throw new Error('Failed to generate unique FSN number after maximum attempts');
}

export async function POST(req: NextRequest) {
  try {
    const access = await ensureFsnAccess();
    if (!access.allowed) {
      return access.response;
    }

    const body = await req.json();
    const {
      enquiry_number,
      fsn_enquiry_date,
      fsn_num,
      fsn_date,
      fsn_customer_name,
      fsn_organization_name, // Keep for backward compatibility
      fsn_contact_name,
      fsn_target_date,
      fsn_required_delivery_schedules,
      fsn_test_procedures,
      fsn_branch_id, // Add this to destructuring
      fsn_payment_terms,
      fsn_delivery_schedules,
      fsn_statutory_remarks,
      fsn_other_info,
      products,
      send_to_technical = false,
      send_to_nishanth_sham = false,
      proposal_price,
      is_draft = false
    } = body;

    // Use customer_name if provided, otherwise fall back to organization_name for backward compatibility
    const fsn_organization_name_value = fsn_customer_name || fsn_organization_name;

    // Validate required fields
    if (!enquiry_number) {
      return NextResponse.json(
        { error: 'Enquiry number is required' },
        { status: 400 }
      );
    }

    // FSN number will be auto-generated if not provided

    if (!products || products.length === 0) {
      return NextResponse.json(
        { error: 'At least one product is required' },
        { status: 400 }
      );
    }

    // Check if this is a commercial FSN (not technical)
    // Commercial FSN: when products don't have departments OR when sending to nishanth_sham
    // Technical FSN: when products have departments AND sending to technical
    const isCommercialFSN = send_to_nishanth_sham || 
      (!send_to_technical && products.every((product: any) => !product.department_id));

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

    // Validate that all products have department assignments for technical FSN
    // Skip this validation when sending to nishanth and sham or when saving as draft
    if (!send_to_nishanth_sham && !is_draft && !isCommercialFSN) {
      for (const product of products) {
        if (!product.department_id) {
          return NextResponse.json(
            { error: 'Department is required for all products' },
            { status: 400 }
          );
        }
      }
    }

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Auto-generate FSN number if not provided
      let finalFsnNum = fsn_num;
      if (!finalFsnNum || finalFsnNum.trim() === '') {
        finalFsnNum = await generateFSNNumberInTransaction(client);
        console.log('📝 Auto-generated FSN number:', finalFsnNum);
      }

      // Parse proposal price to decimal if provided (legacy single field)
      const fsnProposalPrice = proposal_price && proposal_price.trim() 
        ? parseFloat(proposal_price.trim()) 
        : null;

      // Check if any product has a proposal price
      const hasProductProposalPrice = products && Array.isArray(products) && 
        products.some((product: any) => 
          product.proposal_price && product.proposal_price.trim() && 
          !isNaN(parseFloat(product.proposal_price.trim()))
        );

      // Determine flag_status based on send_to_technical and send_to_nishanth_sham
      // If sending to nishanth and sham with proposal price, set status to 2 (waiting for approval)
      let fsn_flag_status = send_to_technical ? 1 : 0; // 0 = Marketing, 1 = Technical in progress
      if (send_to_nishanth_sham && (fsnProposalPrice !== null || hasProductProposalPrice)) {
        fsn_flag_status = 2; // 2 = Waiting for approval (nishanth and sham)
      }

      const marketingDepartments = ['marketing', 'hr', 'sales'];
      const normalize = (value?: string | null) => (value ?? '').toString().toLowerCase();

      // 1. Insert into FSN main table - NOW INCLUDING fsn_branch_id and commercial fields
      const fsnResult = await client.query(
        `INSERT INTO crm_fsn (
          enquiry_id,
          enquiry_date,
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
          fsn_flag_status,
          fsn_created_on,
          fsn_modified_on,
          fsn_created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, CURRENT_TIMESTAMP, NULL, $16)
        RETURNING fsn_id`,
        [
          enquiry_number,
          fsn_enquiry_date || null,
          finalFsnNum,
          fsn_date || null,
          fsn_organization_name_value || null,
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
          access.employeeId || null // Use actual logged-in user ID from access check
        ]
      );

      const fsnId = fsnResult.rows[0].fsn_id;

      // 2. Insert products with department and employee fields
      // When a department is selected for a product, it goes to that department's HOD unassigned list
      // For Application department, the HOD is the Associate Director
      // The HOD will then assign the product to employees from their own department
      for (const product of products) {
        const departmentName =
          typeof product.department_name === 'string' ? product.department_name : '';
        const isMarketingDept = marketingDepartments.includes(normalize(departmentName));
        const productFlagStatus = isMarketingDept ? 0  : fsn_flag_status;
        
        // Parse proposal price if provided - handle both string and number types
        const proposalPriceStr = product.proposal_price ? String(product.proposal_price).trim()  : '';
        const proposalPrice = proposalPriceStr && proposalPriceStr !== '' && !isNaN(parseFloat(proposalPriceStr))
          ? parseFloat(proposalPriceStr)
          : null;
        
        // Check if proposal price is valid (not null and not NaN)
        const hasValidProposalPrice = proposalPrice !== null && !isNaN(proposalPrice);
        
        // Determine product status - prioritize send_to_nishanth_sham over is_draft
        let productStatus = 'draft';
        if (send_to_technical && !isMarketingDept) {
          productStatus = 'assign employee';
        } else if (send_to_nishanth_sham) {
          // When sending to nishanth and sham, check if we have valid proposal price
          if (hasValidProposalPrice) {
            productStatus = 'waiting for approval';
          } else {
            // If sending to nishanth and sham but no valid proposal price, keep as draft
            productStatus = 'draft';
          }
        } else if (is_draft) {
          productStatus = 'draft';
        }
        
        // Debug logging (can be removed in production)
        if (send_to_nishanth_sham) {
          console.log(`Product ${product.crmtf_product_id}: proposal_price="${product.proposal_price}", parsed=${proposalPrice}, hasValid=${hasValidProposalPrice}, status=${productStatus}`);
        }

        // Parse proposal comments if provided
        const proposalComments = product.proposal_comments && product.proposal_comments.trim() 
          ? product.proposal_comments.trim() 
          : null;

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
            fsn_product_assign_to,
            fsn_proposal_price,
            fsn_proposal_price_comments
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          RETURNING fsn_product_id`,
          [
            fsnId,
            product.crmtf_product_id || null,
            product.fsn_product_qty || 0,
            product.feasibility || null,
            product.fsn_bom_cost || null,
            product.fsn_comments || null,
            productStatus,
            productFlagStatus,
            product.department_id ?? null, // Convert undefined to null - This department's HOD will receive this product in their unassigned list
            null, // Set as unassigned - Product goes to the selected department's HOD unassigned list
            // For Application department, HOD is Associate Director
            // HOD will assign to employees from their own department later
            proposalPrice,
            proposalComments
          ]
        );

        // Get the inserted product ID from RETURNING clause
        const fsnProductId = productResult.rows[0]?.fsn_product_id;

        // Handle attachments if any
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
                fsnProductId,
                attachment.name || null,
                attachment.size || null,
                attachment.type || null,
                attachment.url || null,
                access.employeeId || null // Use actual logged-in user ID from access check
              ]
            );
          }
        }
      }

      await client.query('COMMIT');

      // Get creator's email and name for email notifications
      let creatorEmail: string | null = null;
      let creatorName: string = 'CRM System';
      
      if (access.employeeId) {
        try {
          const creatorResult = await client.query(
            `SELECT 
              employee_email,
              employee_first_name || ' ' || employee_last_name as full_name
            FROM crm_employee
            WHERE employee_id = $1`,
            [access.employeeId]
          );
          
          if (creatorResult.rows.length > 0) {
            creatorEmail = creatorResult.rows[0].employee_email || null;
            creatorName = creatorResult.rows[0].full_name || 'CRM System';
          }
        } catch (error) {
          console.error('❌ Error fetching creator information:', error);
        }
      }

      // Track unassigned products for notifications
      const unassignedProducts: Array<{ fsnProductId: number; departmentId: number; departmentName: string; productName: string }> = [];

      // Collect unassigned products as they're created
      for (const product of products) {
        if (!product.employee_id && product.department_id) {
          // Product is unassigned and has a department
          // We need to get the fsn_product_id - it should be stored when we insert
          // Since we're in a loop, we'll collect them after all inserts
        }
      }

      // Send email notifications to department HODs after successful FSN creation
      try {
        await sendFSNCreationNotifications(
          {
            fsnId,
            fsnNum: finalFsnNum,
            enquiryNumber: enquiry_number,
            customerName: fsn_organization_name_value,
            contactName: fsn_contact_name,
            creatorEmail,
            creatorName,
            products: products.map((p: any) => ({
              productId: p.crmtf_product_id,
              departmentId: p.department_id,
              departmentName: p.department_name || ''
            }))
          }
        );
      } catch (emailError) {
        // Log error but don't fail the FSN creation
        console.error('❌ Error sending FSN creation notifications:', emailError);
      }

      // Send email notification to CEO (Sham) if send_to_nishanth_sham is true
      if (send_to_nishanth_sham && fsnProposalPrice !== null) {
        try {
          await sendFSNApprovalNotifications(fsnId);
        } catch (emailError: any) {
          console.error('Error sending approval emails:', emailError);
          // Don't fail the request if email fails
        }
      }

      // Create notifications for unassigned FSN products after commit
      // Get all unassigned products that were just created
      try {
        const unassignedResult = await client.query(
          `SELECT 
            fp.fsn_product_id,
            fp.fsn_department_id,
            d.department_name,
            p.product_name
          FROM crm_fsn_product fp
          LEFT JOIN crm_department d ON fp.fsn_department_id = d.department_id
          LEFT JOIN crm_product p ON fp.product_id = p.product_id
          WHERE fp.fsn_id = $1 
            AND fp.fsn_product_assign_to IS NULL
            AND fp.fsn_department_id IS NOT NULL`,
          [fsnId]
        );

        // Group by department and create notifications for HODs
        const productsByDepartment = new Map<number, Array<{ fsnProductId: number; productName: string; departmentName: string }>>();
        
        for (const row of unassignedResult.rows) {
          const deptId = row.fsn_department_id;
          if (!productsByDepartment.has(deptId)) {
            productsByDepartment.set(deptId, []);
          }
          productsByDepartment.get(deptId)!.push({
            fsnProductId: row.fsn_product_id,
            productName: row.product_name || 'Unknown Product',
            departmentName: row.department_name || 'Unknown Department'
          });
        }

        // Create notifications for each department's HOD
        for (const [deptId, productList] of productsByDepartment) {
          await createUnassignedFSNNotifications({
            fsnId,
            fsnNum: finalFsnNum,
            departmentId: deptId,
            products: productList
          });
        }
      } catch (notificationError) {
        // Log error but don't fail the FSN creation
        console.error('❌ Error creating unassigned FSN notifications:', notificationError);
      }
      
      return NextResponse.json({ 
        message: send_to_technical ? 'FSN submitted to technical department successfully' 
           : 'FSN saved as draft successfully',
        fsnId: fsnId,
        fsn_num: finalFsnNum,
        status: send_to_technical ? 'assign employee'  : 'draft',
        flag_status: fsn_flag_status
      });
      
      return NextResponse.json({ 
        message: send_to_technical ? 'FSN submitted to technical department successfully' 
           : 'FSN saved as draft successfully',
        fsnId: fsnId,
        fsn_num: finalFsnNum,
        status: send_to_technical ? 'assign employee'  : 'draft',
        flag_status: fsn_flag_status
      });
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('FSN creation failed:', error);
    return NextResponse.json(
      { error: 'Failed to create FSN', details: error instanceof Error ? error.message  : 'Unknown error' },
      { status: 500 }
    );
  }
}

/**
 * Send email notifications to department HODs when FSN is created
 * Finds HOD for each department based on common HOD designations:
 * Priority: Director > Associate Director > Business Head > Senior Manager > HOD > Head > Manager
 */
async function sendFSNCreationNotifications(
  data: {
    fsnId: number;
    fsnNum: string;
    enquiryNumber: string;
    customerName: string;
    contactName: string;
    creatorEmail: string | null;
    creatorName: string;
    products: Array<{ productId: number; departmentId: number; departmentName: string }>;
  }
) {
  try {
    console.log('📧 Starting FSN creation email notification process...');
    console.log('📧 FSN ID:', data.fsnId);
    console.log('📧 FSN Number:', data.fsnNum);

    // Group products by department
    const productsByDepartment = new Map<number, Array<{ productId: number; departmentName: string }>>();
    
    for (const product of data.products) {
      const deptId = product.departmentId;
      // Notify for all departments that have products assigned
      if (deptId) {
        if (!productsByDepartment.has(deptId)) {
          productsByDepartment.set(deptId, []);
        }
        productsByDepartment.get(deptId)!.push({
          productId: product.productId,
          departmentName: product.departmentName
        });
      }
    }

    if (productsByDepartment.size === 0) {
      console.log('⚠️ No products assigned to any department');
      return;
    }

    // Configure email transport
    const smtpHost = process.env.SMTP_HOST || 'mx-s3.vivawebhost.com';
    const smtpPort = parseInt(process.env.SMTP_PORT || '587');
    const smtpUser = process.env.SMTP_USER;
    const smtpPassword = process.env.SMTP_PASSWORD;

    if (!smtpUser || !smtpPassword) {
      console.error('❌ SMTP credentials not configured. Skipping email notifications.');
      return;
    }

    // Use creator's email as from address, fallback to system email
    const fromEmail = data.creatorEmail || smtpUser;
    const fromName = data.creatorName || 'CRM System';
    
    console.log('📧 Email will be sent from:', fromName, '<' + fromEmail + '>');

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

    // Find and notify HODs for each department
    for (const [deptId, products] of productsByDepartment.entries()) {
      try {
        // Get department name
        const deptResult = await pool.query(
          `SELECT department_name FROM crm_department WHERE department_id = $1`,
          [deptId]
        );
        const departmentName = deptResult.rows.length > 0 ? deptResult.rows[0].department_name  : `Department ${deptId}`;

        // Generic HOD query - looks for common HOD designations
        // Priority order: Director, Associate Director, Business Head, Senior Manager, HOD, Head, Manager
        const hodQuery = `
          SELECT 
            employee_id,
            employee_email,
            employee_first_name || ' ' || employee_last_name as employee_name,
            department_id,
            employee_designation
          FROM crm_employee
          WHERE department_id = $1
            AND employee_date_of_reliving IS NULL
            AND employee_email IS NOT NULL
            AND (
              LOWER(employee_designation) LIKE '%director%'
              OR LOWER(employee_designation) LIKE '%associate director%'
              OR LOWER(employee_designation) LIKE '%business head%'
              OR LOWER(employee_designation) LIKE '%senior manager%'
              OR LOWER(employee_designation) LIKE '%hod%'
              OR LOWER(employee_designation) LIKE '%head of department%'
              OR LOWER(employee_designation) LIKE '%department head%'
              OR LOWER(employee_designation) LIKE '%head%'
              OR LOWER(employee_designation) LIKE '%manager%'
            )
          ORDER BY 
            CASE 
              WHEN LOWER(employee_designation) LIKE '%director%' THEN 1
              WHEN LOWER(employee_designation) LIKE '%associate director%' THEN 2
              WHEN LOWER(employee_designation) LIKE '%business head%' THEN 3
              WHEN LOWER(employee_designation) LIKE '%senior manager%' THEN 4
              WHEN LOWER(employee_designation) LIKE '%hod%' OR LOWER(employee_designation) LIKE '%head of department%' THEN 5
              WHEN LOWER(employee_designation) LIKE '%head%' THEN 6
              ELSE 7
            END
          LIMIT 1
        `;

        const hodResult = await pool.query(hodQuery, [deptId]);

        if (hodResult.rows.length === 0) {
          console.log(`⚠️ No HOD found for ${departmentName} department (ID: ${deptId})`);
          continue;
        }

        const hod = hodResult.rows[0];
        console.log(`📧 Found HOD for ${departmentName}: ${hod.employee_name} (${hod.employee_email})`);

        // Generate email content
        const emailHTML = generateFSNEmailHTML(hod.employee_name, departmentName, data, products.length);
        const emailText = generateFSNEmailText(hod.employee_name, departmentName, data, products.length);

        const mailOptions = {
          from: `"${fromName}" <${fromEmail}>`,
          to: hod.employee_email,
          subject: `New FSN Created: ${data.fsnNum} - ${data.customerName}`,
          html: emailHTML,
          text: emailText,
          replyTo: data.creatorEmail || fromEmail,
        };

        await transporter.sendMail(mailOptions);
        console.log(`✅ Email sent successfully to ${departmentName} HOD: ${hod.employee_email}`);

      } catch (error: any) {
        console.error(`❌ Error sending email to department ${deptId}:`, error);
        // Continue with other departments even if one fails
      }
    }

    console.log('✅ FSN creation email notification process completed');
  } catch (error: any) {
    console.error('❌ Error in FSN creation email notification:', error);
    // Don't throw - email failures shouldn't break FSN creation
  }
}

/**
 * Generate HTML email content for FSN creation notification
 */
function generateFSNEmailHTML(
  hodName: string,
  departmentName: string,
  fsnData: {
    fsnId: number;
    fsnNum: string;
    enquiryNumber: string;
    customerName: string;
    contactName: string;
    creatorName: string;
  },
  productCount: number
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
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h2>New FSN Created - Action Required</h2>
        </div>
        <div class="content">
          <p>Dear ${hodName},</p>
          
          <div class="info-box">
            <p>A new Feasibility Study Note (FSN) has been created with <strong>${productCount}</strong> product(s) assigned to the <strong>${departmentName}</strong> department.</p>
          </div>

          <div class="highlight">
            <p><strong>FSN Details:</strong></p>
            <ul style="margin: 10px 0; padding-left: 20px;">
              <li><strong>FSN Number:</strong> ${fsnData.fsnNum}</li>
              <li><strong>FSN ID:</strong> ${fsnData.fsnId}</li>
              <li><strong>Enquiry Number:</strong> ${fsnData.enquiryNumber}</li>
              <li><strong>Customer Name:</strong> ${fsnData.customerName}</li>
              ${fsnData.contactName ? `<li><strong>Contact Name:</strong> ${fsnData.contactName}</li>` : ''}
              <li><strong>Products Assigned:</strong> ${productCount}</li>
            </ul>
          </div>

          <div class="info-box">
            <p><strong>Action Required:</strong></p>
            <p>Please review the FSN and assign the products to appropriate employees in your department. The products are currently in your unassigned FSN list.</p>
            <p>You can access the FSN details in the CRM system.</p>
          </div>

          <p>Thank you for your attention.</p>
        </div>
        <div class="footer">
          <p>This email was sent by ${fsnData.creatorName} through the CRM System.</p>
          <p>You can reply directly to this email to contact ${fsnData.creatorName}.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Generate plain text email content for FSN creation notification
 */
function generateFSNEmailText(
  hodName: string,
  departmentName: string,
  fsnData: {
    fsnId: number;
    fsnNum: string;
    enquiryNumber: string;
    customerName: string;
    contactName: string;
    creatorName: string;
  },
  productCount: number
): string {
  return `
New FSN Created - Action Required

Dear ${hodName},

A new Feasibility Study Note (FSN) has been created with ${productCount} product(s) assigned to the ${departmentName} department.

FSN Details:
- FSN Number: ${fsnData.fsnNum}
- FSN ID: ${fsnData.fsnId}
- Enquiry Number: ${fsnData.enquiryNumber}
- Customer Name: ${fsnData.customerName}
${fsnData.contactName ? `- Contact Name: ${fsnData.contactName}` : ''}
- Products Assigned: ${productCount}

Action Required:
Please review the FSN and assign the products to appropriate employees in your department. The products are currently in your unassigned FSN list.

You can access the FSN details in the CRM system.

Thank you for your attention.

---
This email was sent by ${fsnData.creatorName} through the CRM System.
You can reply directly to this email to contact ${fsnData.creatorName}.
  `.trim();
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

    // Get FSN details
    const fsnResult = await pool.query(
      `SELECT 
        f.fsn_id,
        f.fsn_num,
        f.fsn_organization_name,
        f.fsn_contact_name,
        f.fsn_created_by,
        e.employee_first_name || ' ' || e.employee_last_name as creator_name,
        e.employee_email as creator_email
      FROM crm_fsn f
      LEFT JOIN crm_employee e ON f.fsn_created_by = e.employee_id
      WHERE f.fsn_id = $1`,
      [fsnId]
    );

    if (fsnResult.rows.length === 0) {
      console.log('⚠️ FSN not found');
      return;
    }

    const fsnData = fsnResult.rows[0];

    // Calculate total proposal price from products
    const productPriceResult = await pool.query(
      `SELECT SUM(fsn_proposal_price) as total_price
      FROM crm_fsn_product
      WHERE fsn_id = $1 AND fsn_proposal_price IS NOT NULL`,
      [fsnId]
    );
    
    const totalProposalPrice = productPriceResult.rows.length > 0 && productPriceResult.rows[0].total_price ? productPriceResult.rows[0].total_price 
       : null;
    
    // Add proposal price to fsnData for email generation
    fsnData.fsn_proposal_price = totalProposalPrice;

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

/**
 * Create notifications for department HODs when FSN products are unassigned
 */
async function createUnassignedFSNNotifications(
  data: {
    fsnId: number;
    fsnNum: string;
    departmentId: number;
    products: Array<{ fsnProductId: number; productName: string; departmentName: string }>;
  }
) {
  try {
    console.log('🔔 Creating unassigned FSN notifications...');
    console.log('🔔 FSN ID:', data.fsnId);
    console.log('🔔 Department ID:', data.departmentId);
    console.log('🔔 Products count:', data.products.length);

    // Find HODs for this department
    // Priority: Director > Associate Director > Business Head > Manager
    const hodResult = await pool.query(
      `SELECT 
        employee_id,
        employee_first_name,
        employee_last_name,
        employee_designation
      FROM crm_employee
      WHERE department_id = $1
        AND (employee_date_of_reliving IS NULL OR employee_date_of_reliving > CURRENT_DATE)
        AND (
          LOWER(employee_designation) LIKE '%director%' OR
          LOWER(employee_designation) LIKE '%associate director%' OR
          LOWER(employee_designation) LIKE '%business head%' OR
          LOWER(employee_designation) = 'manager'
        )
      ORDER BY 
        CASE 
          WHEN LOWER(employee_designation) LIKE '%director%' THEN 1
          WHEN LOWER(employee_designation) LIKE '%associate director%' THEN 2
          WHEN LOWER(employee_designation) LIKE '%business head%' THEN 3
          WHEN LOWER(employee_designation) = 'manager' THEN 4
          ELSE 5
        END
      LIMIT 3`,
      [data.departmentId]
    );

    if (!hodResult.rows || hodResult.rows.length === 0) {
      console.log('⚠️ No HOD found for department ID:', data.departmentId);
      return;
    }

    // Create notification for each HOD
    const productNames = data.products.map(p => p.productName).join(', ');
    const productCount = data.products.length;
    const notificationTitle = `Unassigned FSN Products (${productCount})`;
    const notificationMessage = `${productCount} product(s) from FSN ${data.fsnNum} ${productCount === 1 ? 'is' : 'are'} waiting for assignment in ${data.products[0].departmentName} department.`;

    for (const hod of hodResult.rows) {
      try {
        await pool.query(
          `INSERT INTO crm_notifications (
            employee_id,
            notification_type,
            notification_title,
            notification_message,
            notification_link_url
          ) VALUES ($1, $2, $3, $4, $5)`,
          [
            hod.employee_id,
            'fsn_unassigned',
            notificationTitle,
            notificationMessage,
            `/fsn/unassigned`
          ]
        );
        console.log(`✅ Notification created for HOD ${hod.employee_id} (${hod.employee_first_name} ${hod.employee_last_name})`);
      } catch (error) {
        console.error(`❌ Error creating notification for HOD ${hod.employee_id}:`, error);
      }
    }

    console.log('✅ Unassigned FSN notifications created successfully');
  } catch (error) {
    console.error('❌ Error creating unassigned FSN notifications:', error);
    throw error;
  }
}