//app/api/proposal/enquiries/[enquiryId]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import { checkProposalAuthorization } from '../../_utils/auth';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ enquiryId: string }> }
) {
  try {
    const auth = await checkProposalAuthorization();
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error || 'Unauthorized' }, { status: 403 });
    }

    const { enquiryId } = await params;
    
    const query = `
      SELECT 
        e.enquiry_id as crm_enquiry_id,
        e.enquiry_number as crm_enquiry_number,
        e.enquiry_name as crm_opportunity_name,
        e.enquiry_organization_name as crm_organization_name,
        e.enquiry_contact_name as crm_contact_name,
        e.enquiry_created_on as created_on,
        
        -- ✅ Map these to the names expected by frontend
        e.enquiry_branch_id as branch_id,
        e.enquiry_customer_id as customer_id,
        
        -- Branch details
        b.branch_short_name,
        b.branch_address_line1,
        b.branch_address_line2,
        b.branch_city,
        b.branch_state,
        b.branch_postal_code,
        b.branch_country,
        b.branch_phone,
        b.branch_email,
        b.branch_gst_number,
        
        -- Organization details
        o.organization_id,
        o.organization_company_name,
        
        -- Customer details
        c.customer_name,
        c.customer_short_name,
        c.customer_type,
        c.customer_mail_id as customer_email
        
      FROM crm_enquiry e
      LEFT JOIN crm_branch b 
        ON e.enquiry_branch_id = b.branch_id
      LEFT JOIN crm_organization_info o 
        ON TRIM(LOWER(e.enquiry_organization_name)) = TRIM(LOWER(o.organization_company_name))
      LEFT JOIN crm_customer c
        ON e.enquiry_customer_id = c.customer_id
      WHERE e.enquiry_id = $1
    `;
    
    const queryResult = await pool.query(query, [enquiryId]);
    const rows = queryResult.rows;
    
    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json(
        { error: 'Enquiry not found' },
        { status: 404 }
      );
    }
    
    const result = rows[0] as any;
    
    // ✅ Add comprehensive debugging
    console.log('=== ENQUIRY API DEBUG ===');
    console.log('Enquiry ID:', enquiryId);
    console.log('Organization ID:', result.organization_id);
    console.log('Customer ID:', result.customer_id);
    console.log('Branch ID:', result.branch_id);
    console.log('Full Result:', JSON.stringify(result, null, 2));
    
    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching enquiry:', error);
    return NextResponse.json(
      { error: 'Failed to fetch enquiry', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}