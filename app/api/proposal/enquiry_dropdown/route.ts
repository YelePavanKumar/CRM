//app/api/proposal/enquiry_dropdown/route.ts
import { NextResponse } from "next/server";
import pool from "../../../lib/db";
import { checkProposalAuthorization } from "../_utils/auth";

/** Strict: approved FSN with at least one feasible product. */
const STRICT_WHERE = `
  AND EXISTS (
    SELECT 1
    FROM crm_fsn f
    INNER JOIN crm_fsn_product fp ON fp.fsn_id = f.fsn_id
    WHERE f.enquiry_id = e.enquiry_id
      AND fp.fsn_status = 'approved'
      AND fp.fsn_product_feasibility::text IN ('feasible', 'feasible_with_deviations')
  )
`;

export async function GET() {
  try {
    const auth = await checkProposalAuthorization();
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error || "Unauthorized" }, { status: 403 });
    }

    const useFsnBypass = auth.fsn_bypass_allowed === true;

    const result = await pool.query(
      `
      SELECT
        e.enquiry_id AS crm_enquiry_id,
        e.enquiry_number AS crm_enquiry_number,
        e.enquiry_name AS crm_opportunity_name,
        e.enquiry_organization_name AS crm_organization_name,
        e.enquiry_contact_name AS crm_contact_name,
        e.enquiry_created_on AS created_on
      FROM crm_enquiry e
      WHERE NOT EXISTS (
        SELECT 1 FROM crm_proposals p WHERE p.enquiry_id = e.enquiry_id
      )
      ${useFsnBypass ? "" : STRICT_WHERE}
      ORDER BY e.enquiry_created_on ASC
    `
    );

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error("Database error:", error);
    return new NextResponse("Failed to fetch enquiries", { status: 500 });
  }
}
