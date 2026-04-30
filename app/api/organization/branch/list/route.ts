// app/api/organization/branch/list/route.ts
import { NextResponse } from "next/server";
import pool from "../../../../lib/db";

export async function GET() {
  try {
    const result = await pool.query(
      `SELECT 
         branch_id,
         branch_short_name,
         branch_address_line1,
         branch_address_line2,
         branch_city,
         branch_state,
         branch_postal_code,
         branch_country,
         branch_phone,
         branch_email,
         branch_gst_number,
         branch_created_on,
         branch_modified_on,
         branch_created_by,
         branch_modified_by
       FROM crm_branch
       ORDER BY branch_short_name ASC`
    );

    return NextResponse.json({ success: true, branches: result.rows });
  } catch (error: any) {
    console.error("Error fetching branches:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
