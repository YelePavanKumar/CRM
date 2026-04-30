// app/api/customerorder/proposal_dropdown/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';


// Define complete Proposal type for dropdown
interface ProposalDropdown {
  proposal_id: number;
  proposal_num: string;
  proposal_date: string;
  proposal_organization_name: string;
  proposal_contact_name: string;
  proposal_grand_total: number;
  proposal_subtotal: number;
  proposal_tax_rate: number;
  proposal_tax_amount: number;
  proposal_delivery_terms: string;
  proposal_payment_terms: string;
  proposal_remarks: string;
  customer_name: string;
  customer_address_line1: string;
  customer_address_line2: string;
  customer_city: string;
  customer_state: string;
  customer_postal_code: string;
  customer_country: string;
  customer_gst_number: string;
  branch_short_name: string;
}

export async function GET(req: NextRequest) {
  try {
    // Fetch proposals with complete details for dropdown
    const result = await pool.query<ProposalDropdown[]>(`
      SELECT 
        p.proposal_id,
        p.proposal_num,
        TO_CHAR(p.proposal_date, 'YYYY-MM-DD') AS proposal_date,
        
        -- Proposal financial details
        p.proposal_subtotal,
        p.proposal_tax_rate,
        p.proposal_tax_amount,
        p.proposal_grand_total,
        
        -- Proposal terms
        p.proposal_delivery_terms,
        p.proposal_payment_terms,
        p.proposal_remarks,
        
        -- Organization details
        COALESCE(p.proposal_organization_name, o.organization_company_name, '') AS proposal_organization_name,
        COALESCE(p.proposal_contact_name, '') AS proposal_contact_name,
        
        -- Customer details
        COALESCE(c.customer_name, '') AS customer_name,
        COALESCE(c.customer_address, '') AS customer_address_line1,
        '' AS customer_address_line2,
        '' AS customer_city,
        '' AS customer_state,
        '' AS customer_postal_code,
        COALESCE(c.customer_country, 'India') AS customer_country,
        COALESCE(c.customer_gst_num, '') AS customer_gst_number,
        
        -- Branch details
        COALESCE(b.branch_short_name, '') AS branch_short_name
        
      FROM crm_proposals p
      LEFT JOIN crm_customer c ON p.proposal_customer_id = c.customer_id
      LEFT JOIN crm_organization_info o ON p.organization_id = o.organization_id
      LEFT JOIN crm_branch b ON p.proposal_branch_id = b.branch_id
      LEFT JOIN crm_customerorder co ON p.proposal_id = co.proposal_id
      WHERE p.proposal_status IN ('sent', 'accepted', 'ceo_approved')
        AND co.customerorder_id IS NULL
      ORDER BY p.proposal_date DESC
    `);

    return NextResponse.json({
      success: true,
      proposals: result.rows || [],
    });

  } catch (error) {
    console.error('❌ Error fetching proposal dropdown:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch proposals for dropdown',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}