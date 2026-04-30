//app/api/proposal/organization_dropdown/route.ts
import { NextResponse } from "next/server";
import pool from "../../../lib/db";
import { checkProposalAuthorization } from "../_utils/auth";

export async function GET() {
  try {
    const auth = await checkProposalAuthorization();
    if (!auth.authorized) {
      return NextResponse.json({ error: auth.error || "Unauthorized" }, { status: 403 });
    }

    const result = await pool.query(`
      SELECT 
        o.organization_id,
        o.organization_company_name,
        b.branch_city AS organization_city,
        b.branch_state AS organization_state,
        b.branch_country AS organization_country,
        b.branch_postal_code AS organization_postal_code,
        b.branch_address_line1 AS organization_address_line1,
        b.branch_address_line2 AS organization_address_line2
      FROM crm_organization_info o
      LEFT JOIN crm_branch b ON o.branch_id = b.branch_id
      ORDER BY o.organization_company_name ASC
    `);

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error("Database error:", error);
    return new NextResponse("Failed to fetch organizations", { status: 500 });
  }
}

