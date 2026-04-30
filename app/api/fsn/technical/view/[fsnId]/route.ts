// app/api/fsn/technical/view/[fsnId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../../lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ fsnId: string }> }
) {
  try {
    const { fsnId } = await params;
    const fsnIdNumber = parseInt(fsnId);

    if (isNaN(fsnIdNumber)) {
      return NextResponse.json(
        { success: false, error: 'Invalid FSN ID' },
        { status: 400 }
      );
    }

    // Get main FSN record with enquiry details
    const fsnQuery = `
      SELECT 
        cf.*,
        CASE
          WHEN cf.fsn_flag_status = 4 THEN 'technical approved'
          WHEN cf.fsn_flag_status = 3 THEN 'approved'
          WHEN cf.fsn_flag_status = 2 THEN 'waiting for approval'
          WHEN cf.fsn_flag_status = 1 AND EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = cf.fsn_id
              AND fp_stage.fsn_status = 'waiting for Tech Approval'
          ) THEN 'waiting for tech approval'
          WHEN cf.fsn_flag_status = 1 AND EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = cf.fsn_id
              AND fp_stage.fsn_status = 'feasibility analysis'
          ) THEN 'feasibility analysis'
          WHEN cf.fsn_flag_status = 1 AND EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = cf.fsn_id
              AND fp_stage.fsn_status = 'assign employee'
          ) THEN 'assign employee'
          WHEN cf.fsn_flag_status = 1 THEN 'submitted to technical'
          ELSE 'draft'
        END AS fsn_status,
        ce.enquiry_number as crm_enquiry_number,
        ce.enquiry_name as crm_opportunity_name,
        ce.enquiry_contact_name as crm_contact_name,
        ce.enquiry_organization_name as crm_organization_name,
        ce.enquiry_type as crm_type,
        ce.enquiry_source as crm_lead_source,
        CONCAT(emp.employee_first_name, ' ', emp.employee_last_name) as crm_assigned_to,
        ce.enquiry_campaign_source as crm_campaign_source,
        ce.enquiry_weighted_revenue as crm_weighted_revenue,
        ce.enquiry_amount as crm_amount,
        ce.enquiry_expected_close_date as crm_expected_close_date,
        ce.enquiry_next_step as crm_next_step,
        ce.enquiry_sales_stage as crm_sales_stage,
        ce.enquiry_probability as crm_probability,
        ce.enquiry_description as crm_description,
        ce.enquiry_comments as crm_comments
      FROM crm_fsn cf
      LEFT JOIN crm_enquiry ce ON cf.enquiry_id = ce.enquiry_id
      LEFT JOIN crm_employee emp ON ce.enquiry_assigned_to = emp.employee_id
      WHERE cf.fsn_id = $1 AND (cf.fsn_flag_status = 1 OR cf.fsn_flag_status = 2 OR cf.fsn_flag_status = 3)
    `;

    const [fsnResult] = await db.query(fsnQuery, [fsnIdNumber]) as any;
    
    if (!fsnResult || fsnResult.length === 0) {
      return NextResponse.json(
        { success: false, error: 'FSN record not found or not accessible in technical view' },
        { status: 404 }
      );
    }

    const fsnRecord = fsnResult[0];

    // Get FSN products with technical details and assignment info
    const productsQuery = `
      SELECT 
        cfp.fsn_product_id,
        cfp.fsn_id,
        cfp.product_id,
        cfp.fsn_product_qty as quantity,
        cfp.fsn_product_feasibility,
        cfp.fsn_product_bom_cost,
        cfp.fsn_product_comments as special_requirements,
        cfp.fsn_hod_comment,
        cfp.fsn_product_flag_status,
        cfp.fsn_product_assign_to,
        cfp.fsn_status as product_status,
        p.product_name,
        p.product_code,
        p.product_type as product_category,
        p.product_model_number as product_description,
        p.product_short_name,
        p.product_uom,
        0 as product_price,
        p.product_model_number as specifications
      FROM crm_fsn_product cfp
      LEFT JOIN crm_product p ON p.product_id = cfp.product_id
      WHERE cfp.fsn_id = $1
      ORDER BY cfp.fsn_product_id
    `;

    const [productsResult] = await db.query(productsQuery, [fsnIdNumber]) as any;

    // Get FSN attachments
    const attachmentsQuery = `
      SELECT 
        fsn_attachment_id,
        fsn_id,
        fsn_product_id,
        fsn_attachment_file_name as attachment_name,
        fsn_attachment_file_path as attachment_path,
        fsn_attachment_file_size as attachment_size,
        fsn_attachment_file_type as attachment_type,
        fsn_attachment_uploaded_at as attachment_created_on,
        fsn_attachment_uploaded_by
      FROM crm_fsn_attachment
      WHERE fsn_id = $1
      ORDER BY fsn_attachment_uploaded_at DESC
    `;

    const [attachmentsResult] = await db.query(attachmentsQuery, [fsnIdNumber]) as any;

    return NextResponse.json({
      success: true,
      data: {
        fsn: fsnRecord,
        products: productsResult || [],
        attachments: attachmentsResult || []
      }
    });

  } catch (error) {
    console.error('Error fetching technical FSN record:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch FSN record' },
      { status: 500 }
    );
  }
}

// PUT method for updating technical details
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ fsnId: string }> }
) {
  try {
    const { fsnId } = await params;
    const fsnIdNumber = parseInt(fsnId);
    const body = await request.json();

    if (isNaN(fsnIdNumber)) {
      return NextResponse.json(
        { success: false, error: 'Invalid FSN ID' },
        { status: 400 }
      );
    }

    // Update product technical details
    if (body.products && Array.isArray(body.products)) {
      for (const product of body.products) {
        const updateProductQuery = `
          UPDATE crm_fsn_product 
          SET 
            fsn_product_feasibility = $1,
            fsn_product_bom_cost = $2,
            fsn_product_comments = $3,
            fsn_product_flag_status = $4
          WHERE fsn_product_id = $5 AND fsn_id = $6
        `;
        
        await db.query(updateProductQuery, [
          product.fsn_product_feasibility || 'feasible',
          product.fsn_product_bom_cost || 0,
          product.fsn_product_comments || null,
          product.fsn_product_flag_status || null,
          product.fsn_product_id,
          fsnIdNumber
        ]);
      }
    }

    // Update FSN flag/status if provided
    if (body.fsn_status) {
      const mapStatusToFlag = (value: string): number | null => {
        switch (value) {
          case 'approved':
            return 3;
          case 'waiting for approval':
            return 2;
          case 'assign employee':
          case 'feasibility analysis':
          case 'submitted to technical':
          case 'waiting for Tech Approval':
          case 'rejected':
            return 1;
          case 'draft':
            return 0;
          default:
            return null;
        }
      };

      const flag = mapStatusToFlag(body.fsn_status);
      if (flag !== null) {
        const updateFsnQuery = `
          UPDATE crm_fsn 
          SET fsn_flag_status = $1, fsn_modified_on = CURRENT_TIMESTAMP
          WHERE fsn_id = $2
        `;
        
        await db.query(updateFsnQuery, [flag, fsnIdNumber]);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Technical details updated successfully'
    });

  } catch (error) {
    console.error('Error updating technical FSN details:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update technical details' },
      { status: 500 }
    );
  }
}