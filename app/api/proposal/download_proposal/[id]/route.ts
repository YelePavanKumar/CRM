// app/api/proposal/download_proposal/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from '../../../../lib/db';
import { checkProposalAuthorization } from '../../_utils/auth';

export async function GET(
  req: NextRequest, 
  { params }: { params: Promise<{ id: string }> }
) {
  // Check authorization - only Marketing and Top Management can download proposals
  const authCheck = await checkProposalAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      { error: authCheck.error || 'Unauthorized access' },
      { status: 403 }
    );
  }

  const client = await pool.connect();
  
  try {
    // Await params before accessing properties
    const { id } = await params;
    const proposalId = parseInt(id);
    
    if (isNaN(proposalId)) {
      return NextResponse.json({ error: "Invalid proposal ID" }, { status: 400 });
    }

    // Get proposal details with enquiry information
    // Fixed: Join through branch table to get address information
    const proposalResult = await client.query(`
      SELECT 
        p.*,
        e.enquiry_name,
        e.enquiry_organization_name,
        c.organization_company_name,
        b.branch_address_line1 as organization_address_line1,
        b.branch_address_line2 as organization_address_line2,
        b.branch_city as organization_city,
        b.branch_state as organization_state,
        b.branch_postal_code as organization_postal_code,
        b.branch_country as organization_country
      FROM crm_proposals p
      LEFT JOIN crm_enquiry e ON p.enquiry_id = e.enquiry_id  
      LEFT JOIN crm_organization_info c ON p.organization_id = c.organization_id
      LEFT JOIN crm_branch b ON c.branch_id = b.branch_id
      WHERE p.proposal_id = $1
    `, [proposalId]);
    const proposalRows = proposalResult.rows;

    if (proposalRows.length === 0) {
      return NextResponse.json({ error: "Proposal not found" }, { status: 404 });
    }

    const proposal = proposalRows[0] as any;

    // Get proposal products with product details
    const productResult = await client.query(`
      SELECT 
        pp.*,
        pr.product_name
      FROM crm_proposal_products pp
      LEFT JOIN crm_product pr ON pp.product_id = pr.product_id
      WHERE pp.proposal_id = $1
      ORDER BY pp.proposal_product_id
    `, [proposalId]);
    const productRows = productResult.rows;

    // Process the data with proper fallback values
    const processedProposal = {
      ...proposal,
      enquiry_name: proposal.enquiry_name,
      proposal_gst_rate: proposal.proposal_gst_rate || 18,
      proposal_payment_terms: proposal.proposal_payment_terms,
      proposal_delivery_terms: proposal.proposal_delivery_terms,
      proposal_installation: proposal.proposal_installation,
      proposal_order_cancellation: proposal.proposal_order_cancellation,
      proposal_warranty: proposal.proposal_warranty,
      proposal_techfluent_support: proposal.proposal_techfluent_support,
      proposal_licensing: proposal.proposal_licensing,
      proposal_rights: proposal.proposal_rights,
      proposal_payment_mode: proposal.proposal_payment_mode,
      company_info: {
        organization_name: proposal.organization_company_name,
        organization_address_line1: proposal.organization_address_line1,
        organization_address_line2: proposal.organization_address_line2,
        organization_city: proposal.organization_city,
        organization_state: proposal.organization_state,
        organization_postal_code: proposal.organization_postal_code,
        organization_country: proposal.organization_country
      },
      products: productRows.map(product => ({
        ...product,
        product_name: product.product_name || 'Product Name',
        proposal_gst_rate: product.proposal_gst_rate || proposal.proposal_gst_rate || 18,
        proposal_extra_information: product.proposal_extra_information || '',
        proposal_delivery_time: product.proposal_delivery_time,
        proposal_product_qty: Number(product.proposal_product_qty) || 1,
        proposal_unit_price: Number(product.proposal_unit_price) || 0,
        proposal_total_price: Number(product.proposal_total_price) || 0
      }))
    };

    return NextResponse.json(processedProposal);
    
  } catch (error) {
    console.error("Download Proposal API Error:", error);
    return NextResponse.json(
      { 
        error: "Failed to fetch proposal details",
        details: error instanceof Error ? error.message : "Unknown error"
      }, 
      { status: 500 }
    );
  } finally {
    client.release();
  }
}