import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

import { ensureEnquiryAccess } from '../_utils/access';

type EnquiryRow = {
  enquiry_id: number;
  enquiry_number: string;
  enquiry_name: string;
  enquiry_contact_name?: string;
  enquiry_type?: string;
  enquiry_source?: string;
  enquiry_sales_stage?: string;
  enquiry_probability?: number;
  enquiry_amount?: number;
  enquiry_expected_close_date?: string;
  enquiry_customer_name?: string;
  enquiry_organization_name?: string;
  branch_short_name?: string;
  enquiry_next_step?: string;
};

export async function GET(request: NextRequest) {
  try {
    const access = await ensureEnquiryAccess();
    if (!access.allowed) {
      return access.response;
    }

    const result = await pool.query<EnquiryRow>(
      `
      SELECT 
        e.enquiry_id,
        e.enquiry_number,
        e.enquiry_name,
        e.enquiry_contact_name,
        e.enquiry_type,
        e.enquiry_source,
        e.enquiry_sales_stage,
        e.enquiry_probability,
        e.enquiry_next_step,
        e.enquiry_amount,
        TO_CHAR(e.enquiry_expected_close_date, 'YYYY-MM-DD') AS enquiry_expected_close_date,
        e.enquiry_customer_name,
        e.enquiry_organization_name,
        b.branch_short_name
      FROM crm_enquiry e
      LEFT JOIN crm_branch b ON e.enquiry_branch_id = b.branch_id
      WHERE e.enquiry_assigned_to = $1
      ORDER BY e.enquiry_id DESC
      `,
      [access.employeeId]
    );

    const enquiries = result.rows.map(row => ({
      enquiryId: row.enquiry_id,
      enquiryNumber: row.enquiry_number,
      enquiryName: row.enquiry_name,
      contactName: row.enquiry_contact_name || '—',
      type: row.enquiry_type || '—',
      leadSource: row.enquiry_source || '—',
      salesStage: row.enquiry_sales_stage || '—',
      probability: row.enquiry_probability || 0,
      nextStep: row.enquiry_next_step || '',
      amount: row.enquiry_amount || 0,
      expectedCloseDate: row.enquiry_expected_close_date || '—',
      customerName: row.enquiry_customer_name || '—',
      organizationName: row.enquiry_organization_name || '—',
      branchName: row.branch_short_name || '—',
    }));

    return NextResponse.json(enquiries);
  } catch (error) {
    console.error('Error fetching assigned enquiries:', error);
    return NextResponse.json(
      { error: 'Error fetching assigned enquiries' },
      { status: 500 }
    );
  }
}
