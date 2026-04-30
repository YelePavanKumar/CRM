//app/api/proposal/branch_dropdown/route.ts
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
        branch_id,
        branch_short_name,
        branch_city,
        branch_state,
        branch_address_line1,
        branch_address_line2,
        branch_postal_code,
        branch_country,
        branch_phone,
        branch_email,
        branch_gst_number
      FROM crm_branch
      ORDER BY branch_short_name ASC
    `);

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error("Database error:", error);
    return new NextResponse("Failed to fetch branches", { status: 500 });
  }
}