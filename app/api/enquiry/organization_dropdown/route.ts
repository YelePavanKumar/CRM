// app/api/enquiry/organization_dropdown/route.ts
import { NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function GET() {
  try {
    const result = await pool.query(
      `
        SELECT 
          o.organization_id,
          o.organization_company_name,
          o.branch_id,
          b.branch_short_name
        FROM crm_organization_info o
        LEFT JOIN crm_branch b ON b.branch_id = o.branch_id
        ORDER BY o.organization_company_name ASC
      `
    );

    return NextResponse.json({
      success: true,
      organizations: result.rows,
    });
  } catch (error: any) {
    console.error('Error fetching organizations for enquiry dropdown:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

