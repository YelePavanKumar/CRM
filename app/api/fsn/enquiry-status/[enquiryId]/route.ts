// app/api/fsn/enquiry-status/[enquiryId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ enquiryId: string }> }
) {
  try {
    const { enquiryId } = await params;
    const enquiryIdNumber = parseInt(enquiryId);

    if (isNaN(enquiryIdNumber)) {
      return NextResponse.json(
        { success: false, error: 'Invalid Enquiry ID' },
        { status: 400 }
      );
    }

    // Get FSN status for this enquiry
    const fsnQuery = `
      SELECT 
        cf.fsn_id,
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
        END AS fsn_status
      FROM crm_fsn cf
      WHERE cf.enquiry_id = $1
      ORDER BY cf.fsn_created_on DESC
      LIMIT 1
    `;

    const fsnResult = await pool.query(fsnQuery, [enquiryIdNumber]);
    const fsnRows = fsnResult.rows;

    if (!fsnRows || fsnRows.length === 0) {
      return NextResponse.json({
        success: true,
        fsnStatus: 'not created',
        message: 'No FSN found for this enquiry'
      });
    }

    return NextResponse.json({
      success: true,
      fsnStatus: fsnRows[0].fsn_status || 'not created'
    });

  } catch (error) {
    console.error('Error fetching FSN status:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch FSN status' },
      { status: 500 }
    );
  }
}

