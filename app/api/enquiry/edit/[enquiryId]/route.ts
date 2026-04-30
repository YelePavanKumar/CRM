// /api/enquiry/edit/[enquiryId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { unlink } from 'fs/promises';
import { ensureEnquiryAccess } from '../../_utils/access';

interface EnquiryProduct {
  id?: string | number;
  crmtf_product_id: number;
  crm_quantity: number;
  crm_price: number;
  crmtf_customer_description?: string;
  session_flag?: 'A' | 'E' | 'D' | null;
}

interface ProductOperations {
  add: EnquiryProduct[];
  edit: EnquiryProduct[];
  delete: EnquiryProduct[];
  unchanged: EnquiryProduct[];
}

// GET handler for fetching lead data for editing
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ enquiryId: string }> }
) {
  console.log('📖 === GET LEAD FOR EDIT STARTED ===');
  
  try {
    const access = await ensureEnquiryAccess();
    if (!access.allowed) {
      return access.response;
    }

    const resolvedParams = await params;
    const enquiryId = Number(resolvedParams.enquiryId);
    console.log('🔢 Parsed enquiryId:', enquiryId);
    
    if (isNaN(enquiryId) || enquiryId <= 0) {
      console.log('❌ Invalid Lead ID');
      return NextResponse.json({ message: 'Invalid Lead ID' }, { status: 400 });
    }

    
    
    try {
      // Fetch lead data with employee info
      const leadResult = await pool.query(
        `SELECT
          e.enquiry_id as crm_enquiry_id,
          e.enquiry_number as crm_enquiry_number,
          e.enquiry_name as crm_opportunity_name,
          e.enquiry_contact_name as crm_contact_name,
          e.enquiry_type as crm_type,
          e.enquiry_source as crm_lead_source,
          e.enquiry_assigned_to as crm_assigned_to,
          e.enquiry_branch_id as crm_branch_id,
          e.enquiry_campaign_source as crm_campaign_source,
          e.enquiry_weighted_revenue as crm_weighted_revenue,
          e.enquiry_organization_name as crm_organization_name,
          e.enquiry_customer_id as crm_customer_id,
          e.enquiry_customer_name as crm_customer_name,
          e.enquiry_amount as crm_amount,
          TO_CHAR(e.enquiry_expected_close_date, 'YYYY-MM-DD') as crm_expected_close_date,
          TO_CHAR(e.enquiry_close_date, 'YYYY-MM-DD') as crm_close_date,
          e.enquiry_next_step as crm_next_step,
          e.enquiry_sales_stage as crm_sales_stage,
          e.enquiry_probability as crm_probability,
          e.enquiry_description as crm_description,
          e.enquiry_technical_demo_required as crm_technical_demo_required,
          e.enquiry_security_deposit_required as crm_security_deposit_required,
          e.enquiry_security_deposit_amount as crm_security_deposit_amount,
          e.enquiry_tender_fee_required as crm_tender_fee_required,
          e.enquiry_tender_fee_amount as crm_tender_fee_amount,
          TO_CHAR(e.enquiry_created_on, 'YYYY-MM-DD') as crm_enquiry_date,
          emp.employee_first_name,
          emp.employee_last_name,
          emp.employee_first_name || ' ' || emp.employee_last_name as assignedToName
         FROM crm_enquiry e
         LEFT JOIN crm_employee emp ON e.enquiry_assigned_to = emp.employee_id
         WHERE e.enquiry_id = $1`,
        [enquiryId]
      );

      console.log('✅ Lead data fetched:', leadResult.rows.length, 'rows found');
      if (leadResult.rows.length === 0) {
        return NextResponse.json({ message: 'Lead not found' }, { status: 404 });
      }

      const lead = leadResult.rows[0];
      
      // Fetch attachments
      const attachmentResult = await pool.query(
        `SELECT 
          enquiry_attachment_id as crm_attachment_id,
          enquiry_attachment_file_name as file_name,
          enquiry_attachment_file_path as file_path,
          enquiry_attachment_uploaded_on
         FROM crm_enquiry_attachment 
         WHERE enquiry_id = $1
         ORDER BY enquiry_attachment_uploaded_on DESC`,
        [enquiryId]
      );
      console.log('✅ Attachments fetched:', attachmentResult.rows.length, 'attachments found');

      // Fetch comments
      const commentResult = await pool.query(
        `SELECT
          c.enquiry_comment_text as comment_text,
          c.enquiry_comment_commented_on as commented_on,
          emp.employee_first_name || ' ' || emp.employee_last_name as commented_by_name
         FROM crm_enquiry_comment c
         LEFT JOIN crm_employee emp ON c.enquiry_comment_commented_by = emp.employee_id
         WHERE c.enquiry_id = $1
         ORDER BY c.enquiry_comment_commented_on DESC`,
        [enquiryId]
      );

      // Fetch products - ADDED customer_description field
      const productResult = await pool.query(
        `SELECT 
          ep.enquiry_product_id,
          ep.product_id as crmtf_product_id,
          ep.enquiry_product_quantity as crm_quantity,
          ep.enquiry_product_price as crm_price,
          ep.customer_description as crmtf_customer_description,
          p.product_name as crmtf_product_name,
          p.product_code as crmtf_product_code,
          p.product_type as crmtf_product_type,
          p.product_model_number as crmtf_product_model_number,
          p.product_uom as crmtf_product_uom
         FROM crm_enquiry_product ep
         LEFT JOIN crm_product p ON ep.product_id = p.product_id
         WHERE ep.enquiry_id = $1`,
        [enquiryId]
      );
      console.log('✅ Product data fetched:', productResult.rows.length, 'products found');
      
      // Convert boolean fields to numbers (1/0) for frontend compatibility
      // PostgreSQL returns true/false, but frontend expects 1/0
      const response = {
        ...lead,
        // Override boolean fields with converted values (1/0 instead of true/false)
        crm_security_deposit_required: lead.crm_security_deposit_required === true ? 1 : (lead.crm_security_deposit_required === false ? 0 : null),
        crm_tender_fee_required: lead.crm_tender_fee_required === true ? 1 : (lead.crm_tender_fee_required === false ? 0 : null),
        // technical_demo_required is an enum ('Required'/'Not Required'), keep as is
        attachments: attachmentResult.rows,
        comments: commentResult.rows,
        products: productResult.rows
      };

      console.log('✅ Lead data fetched successfully');
      console.log('🔍 Boolean field conversions:', {
        securityDepositRequired_original: lead.crm_security_deposit_required,
        securityDepositRequired_converted: response.crm_security_deposit_required,
        tenderFeeRequired_original: lead.crm_tender_fee_required,
        tenderFeeRequired_converted: response.crm_tender_fee_required,
        technicalDemoRequired: lead.crm_technical_demo_required
      });
      return NextResponse.json(response);

    } finally {
      
    }
  } catch (error) {
    console.error('❌ Error fetching lead:', error);
    return NextResponse.json(
      { 
        message: 'Failed to fetch lead data',
        error: (error as Error).message 
      },
      { status: 500 }
    );
  }
}

// PUT handler for updating lead data
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ enquiryId: string }> }
) {
  console.log('🚀 === EDIT API HANDLER STARTED ===');
  
  try {
    const access = await ensureEnquiryAccess();
    if (!access.allowed) {
      return access.response;
    }

    const resolvedParams = await params;
    const enquiryId = Number(resolvedParams.enquiryId);
    console.log('🔢 Parsed enquiryId:', enquiryId);
    
    if (isNaN(enquiryId) || enquiryId <= 0) {
      console.log('❌ Invalid Lead ID');
      return NextResponse.json({ error: 'Invalid Lead ID' }, { status: 400 });
    }

    // Get a client from the pool for transactions
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const formData = await req.formData();

      // Get current assignment before updating (to detect changes)
      const currentEnquiryResult = await client.query(
        `SELECT enquiry_id, enquiry_name, enquiry_assigned_to FROM crm_enquiry WHERE enquiry_id = $1`,
        [enquiryId]
      );
      const currentEnquiry = currentEnquiryResult.rows.length > 0 ? currentEnquiryResult.rows[0] : null;
      const originalAssignedTo = currentEnquiry?.enquiry_assigned_to || null;
      const enquiryName = currentEnquiry?.enquiry_name || '';

      const modifiedBy = formData.get('modified_by') as string;
      const salesStage = formData.get('salesStage') as string;
      const originalSalesStage = formData.get('originalSalesStage') as string;
      const modifiedByEmployeeId = modifiedBy ? Number(modifiedBy) : null;

      const updateFields = [];
      const updateValues = [];
      let paramIndex = 1; // Start parameter index counter

      updateFields.push('enquiry_modified_on = NOW()');

      if (modifiedByEmployeeId && !isNaN(modifiedByEmployeeId) && modifiedByEmployeeId > 0) {
        updateFields.push(`enquiry_modified_by = $${paramIndex}`);
        updateValues.push(modifiedByEmployeeId);
        paramIndex++;
      }

      const fieldMappings = {
        'crm_enquiry_number': 'enquiry_number',
        'opportunityName': 'enquiry_name',
        'contactName': 'enquiry_contact_name',
        'customerId': 'enquiry_customer_id',
        'customerName': 'enquiry_customer_name',
        'type': 'enquiry_type',
        'leadSource': 'enquiry_source',
        'assignedTo': 'enquiry_assigned_to',
        'branchId': 'enquiry_branch_id',
        'campaignSource': 'enquiry_campaign_source',
        'weightedRevenue': 'enquiry_weighted_revenue',
        'organizationName': 'enquiry_organization_name',
        'amount': 'enquiry_amount',
        'expectedCloseDate': 'enquiry_expected_close_date',
        'nextStep': 'enquiry_next_step',
        'salesStage': 'enquiry_sales_stage',
        'probability': 'enquiry_probability',
        'description': 'enquiry_description',
        'technicalDemoRequired': 'enquiry_technical_demo_required',
        'securityDepositRequired': 'enquiry_security_deposit_required',
        'securityDepositAmount': 'enquiry_security_deposit_amount',
        'tenderFeeRequired': 'enquiry_tender_fee_required',
        'tenderFeeAmount': 'enquiry_tender_fee_amount'
      };

      for (const [formField, dbField] of Object.entries(fieldMappings)) {
        const value = formData.get(formField) as string | null;
        
        // Always update amount fields (enquiry_security_deposit_amount, enquiry_tender_fee_amount) 
        // to allow clearing them when checkbox is unchecked
        const isAmountField = ['enquiry_security_deposit_amount', 'enquiry_tender_fee_amount'].includes(dbField);
        // Always update customer fields to allow clearing customer selection
        const isCustomerField = ['enquiry_customer_id', 'enquiry_customer_name'].includes(dbField);
        
        // Skip expectedCloseDate and technicalDemoRequired - handle separately
        if (dbField === 'enquiry_expected_close_date' || dbField === 'enquiry_technical_demo_required') {
          continue;
        }
        
        if (value !== null && (value !== '' || isAmountField || isCustomerField)) {
          updateFields.push(`${dbField} = $${paramIndex}`);
          
          if (['enquiry_assigned_to', 'enquiry_branch_id', 'enquiry_customer_id', 'enquiry_weighted_revenue', 'enquiry_amount', 'enquiry_probability', 'enquiry_security_deposit_amount', 'enquiry_tender_fee_amount'].includes(dbField)) {
            // For amount fields, if empty string, set to null to clear the value
            if (isAmountField && (value === '' || value.trim() === '')) {
              updateValues.push(null);
              paramIndex++;
              console.log(`📝 Field mapping: ${formField} -> ${dbField} = NULL (clearing amount)`);
            } else if (dbField === 'enquiry_customer_id' && (!value || value.trim() === '')) {
              // Handle customer_id: empty string should be null
              updateValues.push(null);
              paramIndex++;
              console.log(`📝 Field mapping: ${formField} -> ${dbField} = NULL (no customer selected)`);
            } else {
              const numValue = Number(value);
              updateValues.push(isNaN(numValue) ? null : numValue);
              paramIndex++;
              console.log(`📝 Field mapping: ${formField} -> ${dbField} = ${numValue}`);
            }
          } else if (['enquiry_security_deposit_required', 'enquiry_tender_fee_required'].includes(dbField)) {
            // Handle boolean fields - convert '1'/'0'/'true'/'on' to boolean
            const boolValue = value === '1' || value === 'true' || value === 'on' || value === 'yes';
            updateValues.push(boolValue);
            paramIndex++;
            console.log(`📝 Field mapping: ${formField} -> ${dbField} = ${boolValue} (boolean)`);
            continue; // Skip to next field after processing boolean
          } else {
            // For customer_name, allow empty string to clear it
            if (dbField === 'enquiry_customer_name' && (!value || value.trim() === '')) {
              updateValues.push(null);
              paramIndex++;
              console.log(`📝 Field mapping: ${formField} -> ${dbField} = NULL (clearing customer name)`);
            } else {
              updateValues.push(value.trim());
              paramIndex++;
              console.log(`📝 Field mapping: ${formField} -> ${dbField} = ${value.trim()}`);
            }
          }
        }
      }

      // Handle expectedCloseDate separately (similar to actualCloseDate)
      const expectedCloseDate = formData.get('expectedCloseDate') as string | null;
      
      updateFields.push(`enquiry_expected_close_date = $${paramIndex}`);
      
      if (!expectedCloseDate || expectedCloseDate.trim() === '') {
        updateValues.push(null);
        paramIndex++;
        console.log('📝 Expected close date set to NULL');
      } else {
        const dateValue = expectedCloseDate.trim();
        // Check if it's a valid date format (YYYY-MM-DD)
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
          updateValues.push(dateValue);
          paramIndex++;
          console.log(`📝 Expected close date set to: ${dateValue}`);
        } else {
          // If it's a number (timestamp), try to convert it
          const numValue = Number(dateValue);
          if (!isNaN(numValue) && numValue > 0) {
            // Convert timestamp to date string
            const date = new Date(numValue);
            if (!isNaN(date.getTime())) {
              const formattedDate = date.toISOString().split('T')[0];
              updateValues.push(formattedDate);
              paramIndex++;
              console.log(`📝 Expected close date converted from timestamp ${numValue} to: ${formattedDate}`);
            } else {
              updateValues.push(null);
              paramIndex++;
              console.log('⚠️ Invalid timestamp, setting expected close date to NULL');
            }
          } else {
            updateValues.push(null);
            paramIndex++;
            console.log('⚠️ Invalid date format, setting expected close date to NULL');
          }
        }
      }

      // Enquiry date (stored as enquiry_created_on — date part editable from the form)
      const enquiryDate = formData.get('enquiryDate') as string | null;
      if (enquiryDate && enquiryDate.trim() !== '') {
        const raw = enquiryDate.trim();
        let ymd: string | null = null;
        if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
          ymd = raw;
        } else {
          const numValue = Number(raw);
          if (!isNaN(numValue) && numValue > 0) {
            const date = new Date(numValue);
            if (!isNaN(date.getTime())) {
              ymd = date.toISOString().split('T')[0];
            }
          }
        }
        if (ymd) {
          updateFields.push(`enquiry_created_on = $${paramIndex}::date`);
          updateValues.push(ymd);
          paramIndex++;
          console.log(`📝 Enquiry date (enquiry_created_on) set to: ${ymd}`);
        } else {
          console.log('⚠️ Invalid enquiry date — leaving enquiry_created_on unchanged');
        }
      }

      // Handle technicalDemoRequired separately (enum: 'Required' or 'Not Required')
      const technicalDemoRequired = formData.get('technicalDemoRequired') as string | null;
      
      updateFields.push(`enquiry_technical_demo_required = $${paramIndex}`);
      
      if (technicalDemoRequired === 'true' || technicalDemoRequired === '1' || technicalDemoRequired === 'on' || technicalDemoRequired === 'Required') {
        updateValues.push('Required');
        paramIndex++;
        console.log('📝 Technical demo required set to: Required');
      } else {
        updateValues.push('Not Required');
        paramIndex++;
        console.log('📝 Technical demo required set to: Not Required');
      }

      // Ensure boolean fields are always processed (even if not in formData)
      const securityDepositRequiredValue = formData.get('securityDepositRequired') as string | null;
      const tenderFeeRequiredValue = formData.get('tenderFeeRequired') as string | null;
      
      // Check if securityDepositRequired was already processed in the loop
      const securityDepositProcessed = updateFields.some(field => field.includes('enquiry_security_deposit_required'));
      if (!securityDepositProcessed) {
        updateFields.push(`enquiry_security_deposit_required = $${paramIndex}`);
        const boolValue = securityDepositRequiredValue === '1' || securityDepositRequiredValue === 'true' || securityDepositRequiredValue === 'on' || securityDepositRequiredValue === 'yes';
        updateValues.push(boolValue);
        paramIndex++;
        console.log(`📝 Security deposit required (fallback): ${boolValue} (raw value: ${securityDepositRequiredValue})`);
      }
      
      // Check if tenderFeeRequired was already processed in the loop
      const tenderFeeProcessed = updateFields.some(field => field.includes('enquiry_tender_fee_required'));
      if (!tenderFeeProcessed) {
        updateFields.push(`enquiry_tender_fee_required = $${paramIndex}`);
        const boolValue = tenderFeeRequiredValue === '1' || tenderFeeRequiredValue === 'true' || tenderFeeRequiredValue === 'on' || tenderFeeRequiredValue === 'yes';
        updateValues.push(boolValue);
        paramIndex++;
        console.log(`📝 Tender fee required (fallback): ${boolValue} (raw value: ${tenderFeeRequiredValue})`);
      }

      // Handle actualCloseDate separately
      const actualCloseDate = formData.get('actualCloseDate') as string | null;

      updateFields.push(`enquiry_close_date = $${paramIndex}`);
      
      if (!actualCloseDate || actualCloseDate.trim() === '') {
        updateValues.push(null);
        paramIndex++;
        console.log('📝 Close date set to NULL');
      } else {
        const dateValue = actualCloseDate.trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
          updateValues.push(dateValue);
          paramIndex++;
          console.log(`📝 Close date set to: ${dateValue}`);
        } else {
          updateValues.push(null);
          paramIndex++;
          console.log('⚠️ Invalid date format, setting to NULL');
        }
      }

      // Update the main enquiry record
      if (updateFields.length > 0) {
        console.log('💾 Updating main enquiry record...');
        
        const updateQuery = `
          UPDATE crm_enquiry 
          SET ${updateFields.join(', ')} 
          WHERE enquiry_id = $${paramIndex}
        `;
        updateValues.push(enquiryId);
        
        console.log('🔍 Update query:', updateQuery);
        console.log('🔍 Update values:', updateValues);
        console.log('🔍 Update fields count:', updateFields.length);
        console.log('🔍 Boolean fields check:', {
          securityDepositInFields: updateFields.some(f => f.includes('enquiry_security_deposit_required')),
          tenderFeeInFields: updateFields.some(f => f.includes('enquiry_tender_fee_required'))
        });
        
        const updateResult = await client.query(updateQuery, updateValues);
        console.log('✅ Main record updated:', {
          affectedRows: updateResult.rowCount || 0
        });

        if ((updateResult.rowCount || 0) === 0) {
          throw new Error('Lead not found or no changes made');
        }
      }

      // After updating the main enquiry record
      console.log('🔍 === STATUS CHANGE CHECK ===');
      console.log('salesStage from form:', salesStage);
      console.log('originalSalesStage from form:', originalSalesStage);
      console.log('Are they different?', salesStage !== originalSalesStage);
      console.log('Both truthy?', !!salesStage && !!originalSalesStage);

      if (salesStage && originalSalesStage && salesStage !== originalSalesStage) {
        console.log('📊 Sales stage changed from', originalSalesStage, 'to', salesStage);
        
        // Insert status change record
        const statusInsertQuery = `
          INSERT INTO crm_status (
            status_enquiry_id,
            status_remarks,
            status_updated_date,
            status_updated_time,
            status_user_id
          ) VALUES ($1, $2, CURRENT_DATE, CURRENT_TIME, $3)
        `;
        
        console.log('📝 Executing status insert with values:', {
          enquiryId,
          salesStage,
          modifiedByEmployeeId
        });
        
        try {
          const statusResult = await client.query(statusInsertQuery, [
            enquiryId,
            salesStage,
            modifiedByEmployeeId
          ]);
          
          console.log('✅ Status change recorded in crm_status table');
          console.log('✅ Insert result:', statusResult);
        } catch (statusError) {
          console.error('❌ Error inserting status:', statusError);
          // Don't throw - just log the error so the main update still succeeds
          console.error('⚠️ Continuing despite status insert error');
        }
      } else {
        console.log('⚠️ Status NOT recorded because:');
        if (!salesStage) console.log('  - salesStage is empty/null');
        if (!originalSalesStage) console.log('  - originalSalesStage is empty/null');
        if (salesStage === originalSalesStage) console.log('  - Values are the same');
      }
      console.log('🔍 === END STATUS CHECK ===');

      // Handle product operations - UPDATED to include customer_description
      console.log('📦 Processing product operations...');
      const productOperationsStr = formData.get('productOperations') as string;
      
      if (productOperationsStr) {
        try {
          const productOperations: ProductOperations = JSON.parse(productOperationsStr);
          console.log('📦 Parsed product operations:', {
            add: productOperations.add?.length || 0,
            edit: productOperations.edit?.length || 0,
            delete: productOperations.delete?.length || 0,
            unchanged: productOperations.unchanged?.length || 0
          });

          // Process DELETE operations first
          if (productOperations.delete && productOperations.delete.length > 0) {
            console.log('🗑️ Processing DELETE operations...');
            for (const product of productOperations.delete) {
              console.log('🗑️ Deleting product:', product);
              
              const result = await client.query(
                `DELETE FROM crm_enquiry_product 
                 WHERE enquiry_id = $1 AND product_id = $2`,
                [enquiryId, product.crmtf_product_id]
              );
              console.log('✅ Product deleted:', { 
                productId: product.crmtf_product_id, 
                affectedRows: result.rowCount || 0
              });
            }
          }

          // Process EDIT operations - ADDED customer_description
          if (productOperations.edit && productOperations.edit.length > 0) {
            console.log('✏️ Processing EDIT operations...');
            for (const product of productOperations.edit) {
              console.log('✏️ Editing product:', product);
              
              const updateResult = await client.query(
                `UPDATE crm_enquiry_product 
                 SET enquiry_product_quantity = $1, 
                     enquiry_product_price = $2,
                     customer_description = $3,
                     enquiry_product_modified_on = NOW()
                 WHERE enquiry_id = $4 AND product_id = $5`,
                [
                  product.crm_quantity || 1,
                  product.crm_price || 0,
                  product.crmtf_customer_description || null,
                  enquiryId,
                  product.crmtf_product_id
                ]
              );
              
              console.log('✅ Product updated:', {
                productId: product.crmtf_product_id,
                affectedRows: updateResult.rowCount || 0
              });
            }
          }

          // Process ADD operations - ADDED customer_description
          if (productOperations.add && productOperations.add.length > 0) {
            console.log('➕ Processing ADD operations...');
            for (const product of productOperations.add) {
              console.log('➕ Adding product:', product);
              
              const existingResult = await client.query(
                `SELECT enquiry_product_id FROM crm_enquiry_product 
                 WHERE enquiry_id = $1 AND product_id = $2`,
                [enquiryId, product.crmtf_product_id]
              );

              if (existingResult.rows.length > 0) {
                console.log('⚠️ Product already exists, updating instead of adding');
                await client.query(
                  `UPDATE crm_enquiry_product 
                   SET enquiry_product_quantity = $1, 
                       enquiry_product_price = $2,
                       customer_description = $3,
                       enquiry_product_modified_on = NOW()
                   WHERE enquiry_id = $4 AND product_id = $5`,
                  [
                    product.crm_quantity || 1,
                    product.crm_price || 0,
                    product.crmtf_customer_description || null,
                    enquiryId,
                    product.crmtf_product_id
                  ]
                );
                console.log('✅ Existing product updated instead');
                continue;
              }

              const result = await client.query(
                `INSERT INTO crm_enquiry_product 
                 (enquiry_id, product_id, enquiry_product_quantity, enquiry_product_price, customer_description, enquiry_product_created_on, enquiry_product_modified_on)
                 VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
                [
                  enquiryId,
                  product.crmtf_product_id,
                  product.crm_quantity || 1,
                  product.crm_price || 0,
                  product.crmtf_customer_description || null
                ]
              );
              
              console.log('✅ Product added:', {
                affectedRows: result.rowCount || 0
              });
            }
          }

        } catch (productParseError) {
          console.error('❌ Error parsing product operations:', productParseError);
          throw new Error('Invalid product operations data');
        }
      }

      // Handle comment if provided
      const comment = formData.get('comment') as string;
      if (comment && comment.trim()) {
        console.log('💬 Adding comment:', comment.trim());

        const commentResult = await client.query(
          `INSERT INTO crm_enquiry_comment 
           (enquiry_id, enquiry_comment_text, enquiry_comment_commented_by) 
           VALUES ($1, $2, $3)`,
          [enquiryId, comment.trim(), modifiedByEmployeeId || null]
        );

        console.log('✅ Comment added successfully:', {
          affectedRows: commentResult.rowCount || 0
        });

        await client.query(
          `UPDATE crm_enquiry 
           SET enquiry_comments = $1 
           WHERE enquiry_id = $2`,
          [comment.trim(), enquiryId]
        );

        console.log('✅ enquiry_comments field updated');
      }

      // Handle file attachments
      const attachments = formData.getAll('attachments') as File[];
      if (attachments.length > 0 && attachments[0].size > 0) {
        console.log('📎 Processing attachments:', attachments.length);
        
        const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'enquiry', enquiryId.toString());
        
        try {
          await mkdir(uploadsDir, { recursive: true });
          console.log('📁 Upload directory created/verified');
        } catch (dirError) {
          console.error('❌ Error creating upload directory:', dirError);
          throw new Error('Failed to create upload directory');
        }

        for (const file of attachments) {
          if (file.size > 0) {
            try {
              const fileExtension = path.extname(file.name);
              const baseFileName = path.basename(file.name, fileExtension)
                .replace(/[^a-zA-Z0-9._-]/g, '_')
                .substring(0, 100);
              const timestamp = Date.now();
              const uniqueFileName = `${baseFileName}_${timestamp}${fileExtension}`;
              const filePath = path.join(uploadsDir, uniqueFileName);
              
              if (file.size > 10 * 1024 * 1024) {
                throw new Error(`File ${file.name} is too large (max 10MB)`);
              }
              
              const bytes = await file.arrayBuffer();
              const buffer = Buffer.from(bytes);
              await writeFile(filePath, buffer);
              console.log('✅ File saved:', uniqueFileName);

              const relativePath = `/uploads/enquiry/${enquiryId}/${uniqueFileName}`;
              
              const attachmentResult = await client.query(
                `INSERT INTO crm_enquiry_attachment 
                 (enquiry_id, enquiry_attachment_file_name, enquiry_attachment_file_path, enquiry_attachment_uploaded_on, enquiry_attachment_uploaded_by) 
                 VALUES ($1, $2, $3, CURRENT_TIMESTAMP, $4)`,
                [enquiryId, file.name, relativePath, modifiedByEmployeeId || null]
              );

              console.log('✅ File record inserted:', {
                affectedRows: attachmentResult.rowCount || 0
              });
            } catch (fileError) {
              console.error('❌ Error processing file:', file.name, fileError);
              throw new Error(`Failed to process file: ${file.name} - ${(fileError as Error).message}`);
            }
          }
        }
      }

      // Handle deleted attachments
      const deletedAttachmentIdsStr = formData.get('deletedAttachmentIds') as string;
      if (deletedAttachmentIdsStr) {
        console.log('🗑️ Processing attachment deletions...');
        
        try {
          const deletedIds: number[] = JSON.parse(deletedAttachmentIdsStr);
          console.log('🗑️ Attachment IDs to delete:', deletedIds);
          
          for (const attachmentId of deletedIds) {
            const attachmentResult = await client.query(
              `SELECT enquiry_attachment_file_path 
               FROM crm_enquiry_attachment 
               WHERE enquiry_attachment_id = $1 AND enquiry_id = $2`,
              [attachmentId, enquiryId]
            );
            
            if (attachmentResult.rows.length > 0) {
              const filePath = attachmentResult.rows[0].enquiry_attachment_file_path;
              
              const deleteResult = await client.query(
                `DELETE FROM crm_enquiry_attachment 
                 WHERE enquiry_attachment_id = $1 AND enquiry_id = $2`,
                [attachmentId, enquiryId]
              );
              
              console.log('✅ Attachment deleted from database:', {
                attachmentId,
                affectedRows: deleteResult.rowCount || 0
              });
              
              if ((deleteResult.rowCount || 0) > 0 && filePath) {
                try {
                  const fullFilePath = path.join(process.cwd(), 'public', filePath);
                  await unlink(fullFilePath);
                  console.log('✅ Physical file deleted');
                } catch (fileDeleteError) {
                  console.warn('⚠️ Could not delete physical file (may not exist):', fileDeleteError);
                }
              }
            } else {
              console.warn('⚠️ Attachment not found or not owned by this enquiry:', attachmentId);
            }
          }
        } catch (parseError) {
          console.error('❌ Error parsing deleted attachment IDs:', parseError);
          throw new Error('Invalid deleted attachment IDs data');
        }
      }

      console.log('🔄 Committing transaction...');
      await client.query('COMMIT');
      console.log('✅ Transaction committed successfully');

      // Check if assignment changed and create notification
      const newAssignedTo = formData.get('assignedTo') ? Number(formData.get('assignedTo')) : null;
      if (newAssignedTo && newAssignedTo !== originalAssignedTo) {
        console.log('🔔 Assignment changed from', originalAssignedTo, 'to', newAssignedTo);
        // Create notification asynchronously (don't await - non-blocking)
        createEnquiryAssignmentNotification({
          enquiryId,
          enquiryName: enquiryName || formData.get('opportunityName') as string || 'Unknown Enquiry',
          assignedToEmployeeId: newAssignedTo,
        }).catch((notifError: any) => {
          console.error('❌ Failed to create assignment notification:', notifError);
          // Don't fail the request if notification fails
        });
      }
      
      return NextResponse.json({ 
        success: true, 
        message: 'Enquiry updated successfully',
        enquiryId: enquiryId,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.log('🔄 Rolling back transaction...');
      await client.query('ROLLBACK');
      console.log('❌ Transaction rolled back');
      throw error;
    } finally {
      client.release();
      console.log('🔌 Database connection released');
    }

  } catch (error) {
    console.error('❌ Error in edit API handler:', error);
    
    let errorMessage = 'Failed to update lead';
    let statusCode = 500;
    
    if (error instanceof Error) {
      if (error.message.includes('Lead not found')) {
        errorMessage = 'Lead not found';
        statusCode = 404;
      } else if (error.message.includes('Invalid')) {
        errorMessage = error.message;
        statusCode = 400;
      } else if (error.message.includes('too large')) {
        errorMessage = error.message;
        statusCode = 413;
      }
    }
    
    return NextResponse.json({ 
      error: errorMessage, 
      details: (error as Error).message,
      timestamp: new Date().toISOString()
    }, { status: statusCode });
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