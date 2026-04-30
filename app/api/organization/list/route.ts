// app/api/organization/list/route.ts
import { NextResponse, NextRequest } from "next/server";
import pool from '../../../lib/db';

export async function GET() {
  try {
    // Get organizations with their 1:1 branch
    const result = await pool.query(`
      SELECT 
        o.organization_id,
        o.organization_company_name,
        o.branch_id,
        b.branch_short_name,
        b.branch_address_line1,
        b.branch_address_line2,
        b.branch_city,
        b.branch_state,
        b.branch_postal_code,
        b.branch_country,
        b.branch_phone,
        b.branch_email,
        b.branch_gst_number
      FROM crm_organization_info o
      LEFT JOIN crm_branch b ON o.branch_id = b.branch_id
      ORDER BY o.organization_company_name ASC
    `);

    // Transform rows to a consistent format
    const organizations = result.rows.map(row => ({
      organization_id: row.organization_id,
      organization_company_name: row.organization_company_name,
      branch: row.branch_id ? {
            branch_id : row.branch_id,
            branch_short_name: row.branch_short_name,
            branch_address_line1: row.branch_address_line1,
            branch_address_line2: row.branch_address_line2,
            branch_city: row.branch_city,
            branch_state: row.branch_state,
            branch_postal_code: row.branch_postal_code,
            branch_country: row.branch_country,
            branch_phone: row.branch_phone,
            branch_email: row.branch_email,
            branch_gst_number: row.branch_gst_number,
          }
        : null,
    }));

    return NextResponse.json({ success: true, organizations });
  } catch (error: any) {
    console.error("Error fetching organizations:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const orgId = searchParams.get("organization_id");

    if (!orgId) {
      return NextResponse.json({ success: false, error: "organization_id is required" }, { status: 400 });
    }

    // Optionally: set branch_id to NULL first to avoid foreign key constraint
    await pool.query(`UPDATE crm_organization_info SET branch_id = NULL WHERE organization_id = $1`, [orgId]);

    // Delete the organization
    await pool.query(`DELETE FROM crm_organization_info WHERE organization_id = $1`, [orgId]);

    return NextResponse.json({ success: true, message: "Organization deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting organization:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
