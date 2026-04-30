//app/api/fsn/list/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db'; // MySQL connection
import { ensureFsnAccess } from '../_utils/access';

// ================== GET ALL FSN RECORDS ==================
export async function GET(request: NextRequest) {
  try {
    const access = await ensureFsnAccess();
    if (!access.allowed) {
      return access.response;
    }

    const { searchParams } = new URL(request.url);

    // Get query parameters
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || '';
    const dateFrom = searchParams.get('dateFrom') || '';
    const dateTo = searchParams.get('dateTo') || '';
    const organization = searchParams.get('organization') || '';

    const offset = (page - 1) * limit;

    // Build where conditions with proper parameter numbering
    let whereConditions = [];
    let queryParams: any[] = [];
    let paramIndex = 1;

    if (search) {
      whereConditions.push(`(
        cf.fsn_num LIKE $${paramIndex} OR
        ce.enquiry_number LIKE $${paramIndex + 1} OR
        cf.fsn_organization_name LIKE $${paramIndex + 2} OR
        cf.fsn_contact_name LIKE $${paramIndex + 3}
      )`);
      queryParams.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
      paramIndex += 4;
    }

    if (status) {
      if (status === 'waiting for approval') {
        whereConditions.push(`cf.fsn_flag_status = 2`);
      } else if (status === 'technical approved') {
        whereConditions.push(`cf.fsn_flag_status = 4`);
      } else if (status === 'approved') {
        whereConditions.push(`cf.fsn_flag_status = 3`);
      } else if (status === 'draft') {
        whereConditions.push(`cf.fsn_flag_status = 0`);
      } else if (status === 'feasibility analysis' || status === 'assign employee' || status === 'submitted to technical') {
        whereConditions.push(`cf.fsn_flag_status = 1`);
      } else if (status === 'rejected') {
        whereConditions.push(`EXISTS (
          SELECT 1 FROM crm_fsn_product fp_rej
          WHERE fp_rej.fsn_id = cf.fsn_id
            AND fp_rej.fsn_status = 'rejected'
        )`);
      }
    }

    if (dateFrom) {
      whereConditions.push(`cf.fsn_date >= $${paramIndex}`);
      queryParams.push(dateFrom);
      paramIndex++;
    }

    if (dateTo) {
      whereConditions.push(`cf.fsn_date <= $${paramIndex}`);
      queryParams.push(dateTo);
      paramIndex++;
    }

    if (organization) {
      whereConditions.push(`cf.fsn_organization_name LIKE $${paramIndex}`);
      queryParams.push(`%${organization}%`);
      paramIndex++;
    }

    const whereClause =
      whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM crm_fsn cf
      LEFT JOIN crm_enquiry ce ON cf.enquiry_id = ce.enquiry_id
      ${whereClause}
    `;
    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0].total);

    // Get FSN records with product names instead of product count
   const recordsQuery = `
  SELECT 
    cf.fsn_id,
    cf.enquiry_id AS fsn_enquiry_id,
    ce.enquiry_number AS crm_enquiry_number,
    cf.enquiry_date AS fsn_enquiry_date,
    cf.fsn_num,
    cf.fsn_date,
    cf.fsn_organization_name,
    cf.fsn_contact_name,
    cf.fsn_target_date,
    cf.fsn_required_delivery_schedules,
    cf.fsn_test_procedures,
    cf.fsn_created_on AS created_on,
    cf.fsn_modified_on AS modified_on,
    cf.fsn_created_by,
    CASE
      -- Technical approved: flag_status = 4 (highest priority - always show as technical approved)
      WHEN cf.fsn_flag_status = 4 THEN 'technical approved'
      -- Technical approved: if products have 'technical approved' status (even if flag_status is not 4)
      WHEN EXISTS (
        SELECT 1 FROM crm_fsn_product fp_tech
        WHERE fp_tech.fsn_id = cf.fsn_id
          AND fp_tech.fsn_status = 'technical approved'
      ) THEN 'technical approved'
      -- Approved: flag_status = 3
      WHEN cf.fsn_flag_status = 3 THEN 'approved'
      -- Waiting for tech approval: flag_status = 1 AND products have 'waiting for Tech Approval'
      WHEN cf.fsn_flag_status = 1 AND EXISTS (
        SELECT 1 FROM crm_fsn_product fp_stage
        WHERE fp_stage.fsn_id = cf.fsn_id
          AND fp_stage.fsn_status = 'waiting for Tech Approval'
      ) THEN 'waiting for tech approval'
      -- Waiting for approval: flag_status = 2 (but only if no products are technical approved)
      WHEN cf.fsn_flag_status = 2 THEN 'waiting for approval'
      -- Feasibility analysis: flag_status = 1 AND products have 'feasibility analysis'
      WHEN cf.fsn_flag_status = 1 AND EXISTS (
        SELECT 1 FROM crm_fsn_product fp_stage
        WHERE fp_stage.fsn_id = cf.fsn_id
          AND fp_stage.fsn_status = 'feasibility analysis'
      ) THEN 'feasibility analysis'
      -- Assign employee: flag_status = 1 AND products have 'assign employee'
      WHEN cf.fsn_flag_status = 1 AND EXISTS (
        SELECT 1 FROM crm_fsn_product fp_stage
        WHERE fp_stage.fsn_id = cf.fsn_id
          AND fp_stage.fsn_status = 'assign employee'
      ) THEN 'assign employee'
      -- Submitted to technical: flag_status = 1
      WHEN cf.fsn_flag_status = 1 THEN 'submitted to technical'
      -- Draft: default
      ELSE 'draft'
    END AS status,
    cf.fsn_flag_status,
    (
      SELECT COUNT(*) 
      FROM crm_fsn_product cfp
      WHERE cfp.fsn_id = cf.fsn_id
    ) AS products_count,
    (
      SELECT STRING_AGG(p.product_name, ', ' ORDER BY p.product_name)
      FROM crm_fsn_product cfp
      LEFT JOIN crm_product p ON p.product_id = cfp.product_id
      WHERE cfp.fsn_id = cf.fsn_id
    ) AS product_names
  FROM crm_fsn cf
  LEFT JOIN crm_enquiry ce ON cf.enquiry_id = ce.enquiry_id
  ${whereClause}
  ORDER BY cf.fsn_created_on ASC
  LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
`;

    const finalParams = [...queryParams, limit, offset];
    const result = await pool.query(recordsQuery, finalParams);

    return NextResponse.json({
      success: true,
      data: result.rows,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching FSN records:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch FSN records'
      },
      { status: 500 }
    );
  }
}

// ================== DELETE FSN RECORDS ==================
export async function DELETE(request: NextRequest) {
  try {
    const access = await ensureFsnAccess();
    if (!access.allowed) {
      return access.response;
    }

    const { ids } = await request.json();

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No IDs provided' },
        { status: 400 }
      );
    }

    const placeholders = ids.map((_, index) => `$${index + 1}`).join(',');

    // Check if flagged records exist
    const checkQuery = `
      SELECT fsn_id FROM crm_fsn
      WHERE fsn_id IN (${placeholders}) AND fsn_flag_status IN (1, 2, 3)
    `;
    const flaggedResult = await pool.query(checkQuery, ids);

    if (flaggedResult.rows.length > 0) {
      return NextResponse.json(
        { success: false, error: 'Cannot delete flagged records' },
        { status: 400 }
      );
    }

    // Delete attachments & products first
    await pool.query(
      `DELETE FROM crm_fsn_attachment WHERE fsn_id IN (${placeholders})`,
      ids
    );

    await pool.query(
      `DELETE FROM crm_fsn_product WHERE fsn_id IN (${placeholders})`,
      ids
    );

    // Delete FSN records
    const result = await pool.query(
      `DELETE FROM crm_fsn WHERE fsn_id IN (${placeholders})`,
      ids
    );

    return NextResponse.json({
      success: true,
      message: `${result.rowCount} records deleted successfully`
    });
  } catch (error) {
    console.error('Error deleting FSN records:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to delete FSN records'
      },
      { status: 500 }
    );
  }
}
