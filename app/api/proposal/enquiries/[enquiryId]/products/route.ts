//app/api/proposal/enquiries/[enquiryId]/products/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../../lib/db';
import { checkProposalAuthorization } from '../../../_utils/auth';

// Returns all products linked to the enquiry with full product and enquiry-product information.
// FSN feasibility and BOM cost are included when available (from latest approved FSN).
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
      SELECT DISTINCT ON (ep.enquiry_product_id)
        ep.enquiry_product_id,
        ep.product_id AS crmtf_product_id,
        p.product_name,
        p.product_code,
        p.product_short_name,
        p.product_type,
        p.product_model_number AS product_model_num,
        p.product_uom,
        ep.enquiry_product_quantity AS crm_quantity,
        ep.enquiry_product_price AS enquiry_product_price,
        ep.customer_description,
        fp.fsn_product_feasibility,
        fp.fsn_product_bom_cost
      FROM crm_enquiry_product ep
      INNER JOIN crm_product p ON ep.product_id = p.product_id
      LEFT JOIN LATERAL (
        SELECT fp2.fsn_product_feasibility, fp2.fsn_product_bom_cost
        FROM crm_fsn f2
        INNER JOIN crm_fsn_product fp2 ON f2.fsn_id = fp2.fsn_id AND fp2.product_id = ep.product_id
        WHERE f2.enquiry_id = ep.enquiry_id
          AND fp2.fsn_status = 'approved'
        ORDER BY f2.fsn_created_on DESC
        LIMIT 1
      ) fp ON true
      WHERE ep.enquiry_id = $1
      ORDER BY ep.enquiry_product_id, fp.fsn_product_bom_cost DESC NULLS LAST
    `;

    const result = await pool.query(query, [enquiryId]);
    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Error fetching enquiry products:', error);
    return NextResponse.json(
      { error: 'Failed to fetch enquiry products' },
      { status: 500 }
    );
  }
}