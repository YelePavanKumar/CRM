import { NextRequest, NextResponse } from "next/server";
import pool from '../../../../lib/db';
import { checkProposalAuthorization } from '../../_utils/auth';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  // Check authorization - only Marketing and Top Management can view proposals
  const authCheck = await checkProposalAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      { error: authCheck.error || 'Unauthorized access' },
      { status: 403 }
    );
  }

  const { id } = await context.params; // ✅ FIXED
  const proposalId = id;

  const client = await pool.connect();
  
  try {
    const proposalResult = await client.query(
      `
      SELECT 
        p.*, 
        e.enquiry_name,
        e.enquiry_number,
        o.organization_company_name,
        c.customer_mail_id,
        c.customer_contact_number,
        b.branch_short_name,
        b.branch_city,
        b.branch_phone,
        b.branch_email
      FROM crm_proposals p
      LEFT JOIN crm_enquiry e ON p.enquiry_id = e.enquiry_id
      LEFT JOIN crm_organization_info o ON p.organization_id = o.organization_id
      LEFT JOIN crm_customer c ON p.proposal_customer_id = c.customer_id
      LEFT JOIN crm_branch b ON p.proposal_branch_id = b.branch_id
      WHERE p.proposal_id = $1
      `,
      [proposalId]
    );
    const proposalRows = proposalResult.rows;

    if (proposalRows.length === 0) {
      return NextResponse.json({ error: "Proposal not found" }, { status: 404 });
    }

    const proposal = proposalRows[0];

    const productResult = await client.query(
      `
      SELECT 
        pp.*,
        pr.product_name,
        pr.product_code,
        pr.product_description,
        pr.product_uom
      FROM crm_proposal_products pp
      LEFT JOIN crm_product pr ON pp.product_id = pr.product_id
      WHERE pp.proposal_id = $1
      ORDER BY pp.proposal_product_id
      `,
      [proposalId]
    );
    const productRows = productResult.rows;

    const attachmentResult = await client.query(
      `SELECT * FROM crm_proposal_attachments WHERE proposal_id = $1`,
      [proposalId]
    );
    const attachmentRows = attachmentResult.rows;

    return NextResponse.json({
      proposal,
      products: productRows,
      attachments: attachmentRows,
    });
  } catch (error: any) {
    console.error("Error fetching proposal:", error);
    return NextResponse.json(
      { error: "Internal server error", details: error.message },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
