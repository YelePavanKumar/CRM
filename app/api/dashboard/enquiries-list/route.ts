import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { ensureEnquiryAccess } from '../../enquiry/_utils/access';

export async function GET(req: NextRequest) {
  try {
    const access = await ensureEnquiryAccess();
    if (!access.allowed) {
      return access.response;
    }

    const result = await pool.query(
      `
      SELECT DISTINCT
        COALESCE(c.customer_name, e.enquiry_organization_name, 'Unknown') as name,
        e.enquiry_id,
        e.enquiry_number
      FROM crm_enquiry e
      LEFT JOIN crm_customer c ON e.enquiry_customer_id = c.customer_id
      WHERE e.enquiry_created_by = $1
      ORDER BY name ASC
      `,
      [access.employeeId]
    );

    return NextResponse.json({
      success: true,
      data: result.rows
    });
  } catch (error: any) {
    console.error('Error fetching enquiries list:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

