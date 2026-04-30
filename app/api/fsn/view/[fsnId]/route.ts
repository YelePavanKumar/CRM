import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ fsnId: string }> }
) {
  try {
    const { fsnId } = await params;
    const fsnIdNumber = parseInt(fsnId);
    const departmentIdParam = request.nextUrl.searchParams.get('departmentId');
    const departmentId = departmentIdParam ? parseInt(departmentIdParam, 10) : null;

    if (isNaN(fsnIdNumber)) {
      return NextResponse.json(
        { success: false, error: 'Invalid FSN ID' },
        { status: 400 }
      );
    }

    if (departmentIdParam && (Number.isNaN(departmentId!) || departmentId! <= 0)) {
      return NextResponse.json(
        { success: false, error: 'Invalid department ID' },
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
          WHEN EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = cf.fsn_id
              AND fp_stage.fsn_status = 'waiting for approval'
          ) THEN 'waiting for approval'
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
        emp.employee_first_name || ' ' || emp.employee_last_name as crm_assigned_to,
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
      WHERE cf.fsn_id = $1
    `;

    const fsnResult = await pool.query(fsnQuery, [fsnIdNumber]);
    
    if (!fsnResult.rows || fsnResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'FSN record not found' },
        { status: 404 }
      );
    }

    const fsnRecord = fsnResult.rows[0];

    // Get FSN products with proper column mapping
    // When departmentId is provided, show products that match the department OR have no department assigned
    // When departmentId is NOT provided, show ALL products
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
        cfp.fsn_department_id,
        cfp.fsn_product_assign_to,
        cfp.fsn_status,
        cfp.fsn_proposal_price,
        cfp.fsn_proposal_price_comments,
        d.department_name,
        e.employee_first_name || ' ' || e.employee_last_name as assigned_employee_name,
        p.product_name,
        p.product_code,
        p.product_type as product_category,
        p.product_model_number as product_description,
        0 as product_price,
        p.product_model_number as specifications
      FROM crm_fsn_product cfp
      LEFT JOIN crm_product p ON p.product_id = cfp.product_id
      LEFT JOIN crm_department d ON cfp.fsn_department_id = d.department_id
      LEFT JOIN crm_employee e ON cfp.fsn_product_assign_to = e.employee_id
      WHERE cfp.fsn_id = $1
      ${departmentId ? 'AND (cfp.fsn_department_id = $2 OR cfp.fsn_department_id IS NULL)' : ''}
      ORDER BY cfp.fsn_product_id
    `;

    const productParams = departmentId ? [fsnIdNumber, departmentId]  : [fsnIdNumber];
    const productsResult = await pool.query(productsQuery, productParams);
    
    // Ensure productsResult is an array
    const products = Array.isArray(productsResult.rows) ? productsResult.rows : [];

    // Get FSN attachments with proper column mapping
    const attachmentsQuery = `
      SELECT 
        fsn_attachment_id,
        fsn_id,
        fsn_attachment_file_name as attachment_name,
        fsn_attachment_file_path as attachment_path,
        fsn_attachment_file_size as attachment_size,
        fsn_attachment_file_type as attachment_type,
        fsn_attachment_uploaded_at as attachment_created_on
      FROM crm_fsn_attachment
      WHERE fsn_id = $1
      ORDER BY fsn_attachment_uploaded_at DESC
    `;

    const attachmentsResult = await pool.query(attachmentsQuery, [fsnIdNumber]);

    return NextResponse.json({
      success: true,
      data: {
        fsn: fsnRecord,
        products: products,
        attachments: Array.isArray(attachmentsResult.rows) ? attachmentsResult.rows : []
      }
    });

  } catch (error) {
    console.error('Error fetching FSN record:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch FSN record' },
      { status: 500 }
    );
  }
}