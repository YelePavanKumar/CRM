// app/api/fsn/enquiries/[id]/route.ts
import { NextResponse } from 'next/server';
import pool from '../../../../lib/db';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: enquiryId } = await params;
    
    const result = await pool.query(`
      SELECT 
        e.enquiry_id as crm_enquiry_id,
        e.enquiry_number as crm_enquiry_number,
        e.enquiry_name as crm_opportunity_name,
        e.enquiry_organization_name as crm_organization_name,
        COALESCE(c.customer_name, e.enquiry_organization_name) as crm_customer_name,
        e.enquiry_contact_name as crm_contact_name,
        e.enquiry_created_on as created_on,
        e.enquiry_branch_id,
        b.branch_short_name as branch_name
      FROM crm_enquiry e
      LEFT JOIN crm_branch b ON e.enquiry_branch_id = b.branch_id
      LEFT JOIN crm_customer c ON e.enquiry_customer_id = c.customer_id
      WHERE e.enquiry_id = $1
    `, [enquiryId]);
    
    if (result.rows && result.rows.length > 0) {
      return NextResponse.json(result.rows[0]);
    } else {
      return new NextResponse('Enquiry not found', { status: 404 });
    }
  } catch (error) {
    console.error('Database error:', error);
    return new NextResponse('Failed to fetch enquiry', { status: 500 });
  }
}