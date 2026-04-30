import { NextResponse } from "next/server";
import pool from '../../../../../lib/db';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const client = await pool.connect();
  
  try {
    // Await the params object before using its properties
    const { id } = await params;
    
    // Validate id parameter
    if (!id || isNaN(Number(id))) {
      return NextResponse.json(
        { error: "Invalid proposal ID" },
        { status: 400 }
      );
    }

    const proposalResult = await client.query(
      `SELECT 
         p.*, 
         e.enquiry_number,
         e.enquiry_name,
         o.organization_company_name,
         b.branch_address_line1 as organization_address_line1,
         b.branch_city as organization_city,
         b.branch_state as organization_state,
         b.branch_country as organization_country
       FROM crm_proposals p
       LEFT JOIN crm_enquiry e ON p.enquiry_id = e.enquiry_id
       LEFT JOIN crm_organization_info o ON p.organization_id = o.organization_id
       LEFT JOIN crm_branch b ON o.branch_id = b.branch_id
       WHERE p.proposal_id = $1`,
      [id]
    );
    const proposalRows = proposalResult.rows;

    if (proposalRows.length === 0) {
      return NextResponse.json({ error: "Proposal not found" }, { status: 404 });
    }

    const proposal = proposalRows[0];

    const productResult = await client.query(
      `SELECT pp.*, pr.product_name
       FROM crm_proposal_products pp
       LEFT JOIN crm_product pr ON pp.product_id = pr.product_id
       WHERE pp.proposal_id = $1
       ORDER BY pp.proposal_product_id`,
      [id]
    );
    const products = productResult.rows;

    const attachmentResult = await client.query(
      `SELECT * FROM crm_proposal_attachments WHERE proposal_id = $1
       ORDER BY proposal_uploaded_on`,
      [id]
    );
    const attachments = attachmentResult.rows;

    return NextResponse.json({
      proposal: {
        ...proposal,
        enquiry_number: proposal.enquiry_number || ''
      },
      products: products,
      attachments: attachments,
    });
  } catch (error) {
    console.error("Error fetching proposal:", error);
    return NextResponse.json(
      { 
        error: "Failed to fetch proposal",
        details: error instanceof Error ? error.message : "Unknown error"
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}