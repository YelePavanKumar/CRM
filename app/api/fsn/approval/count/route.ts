// app/api/fsn/approval/count/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const departmentIdParam = searchParams.get('departmentId');
    const departmentId = departmentIdParam ? parseInt(departmentIdParam, 10) : null;

    if (departmentIdParam && (Number.isNaN(departmentId!) || departmentId! <= 0)) {
      return NextResponse.json(
        { success: false, error: 'Invalid department ID' },
        { status: 400 }
      );
    }

    // Build query to count FSNs waiting for approval
    // FSNs are considered "waiting for approval" when fsn_flag_status = 2
    // and they have products assigned to the department (if departmentId is provided)
    let countQuery: string;
    let queryParams: any[] = [];

    if (departmentId) {
      countQuery = `
        SELECT COUNT(DISTINCT f.fsn_id) as count
        FROM crm_fsn f
        WHERE f.fsn_flag_status = 2
          AND EXISTS (
            SELECT 1 FROM crm_fsn_product fp_assign
            WHERE fp_assign.fsn_id = f.fsn_id
              AND fp_assign.fsn_department_id = $1
              AND fp_assign.fsn_product_assign_to IS NOT NULL
              AND fp_assign.fsn_status IN ('waiting for approval', 'approved', 'rejected')
          )
      `;
      queryParams.push(departmentId);
    } else {
      // For HR and Top Management, count all FSNs waiting for approval
      countQuery = `
        SELECT COUNT(DISTINCT f.fsn_id) as count
        FROM crm_fsn f
        WHERE f.fsn_flag_status = 2
          AND EXISTS (
            SELECT 1 FROM crm_fsn_product fp_assign
            WHERE fp_assign.fsn_id = f.fsn_id
              AND fp_assign.fsn_product_assign_to IS NOT NULL
              AND fp_assign.fsn_status IN ('waiting for approval', 'approved', 'rejected')
          )
      `;
    }

    const countResult = await pool.query(countQuery, queryParams);
    const count = countResult.rows[0]?.count || 0;

    return NextResponse.json({ 
      success: true,
      count: Number(count) 
    });

  } catch (error) {
    console.error('Error fetching FSN approval count:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch FSN approval count',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

