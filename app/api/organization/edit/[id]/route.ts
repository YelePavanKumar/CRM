import { NextRequest, NextResponse } from "next/server";
import pool from '../../../../lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const organizationId = Number(id);
    if (!organizationId) {
      return NextResponse.json({ success: false, error: "Invalid organization id" }, { status: 400 });
    }

    const result = await pool.query(
      `SELECT 
         o.organization_id,
         o.organization_company_name,
         o.branch_id,
         o.organization_created_on,
         o.organization_modified_on,
         o.organization_created_by,
         o.organization_modified_by,
         b.branch_short_name,
         b.branch_address_line1,
         b.branch_address_line2,
         b.branch_city,
         b.branch_state,
         b.branch_postal_code,
         b.branch_country,
         b.branch_phone,
         b.branch_email,
         b.branch_gst_number,
         b.branch_created_on,
         b.branch_modified_on,
         b.branch_created_by,
         b.branch_modified_by
       FROM crm_organization_info o
       LEFT JOIN crm_branch b ON o.branch_id = b.branch_id
       WHERE o.organization_id = $1`,
      [organizationId]
    );

    const rows = result.rows;
    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ success: false, error: "Organization not found" }, { status: 404 });
    }

    const row: any = rows[0];

    return NextResponse.json({
      success: true,
      organization: {
        organization_id: row.organization_id,
        organization_company_name: row.organization_company_name,
        branch_id: row.branch_id ?? "",
        organization_created_on: row.organization_created_on,
        organization_modified_on: row.organization_modified_on,
        organization_created_by: row.organization_created_by,
        organization_modified_by: row.organization_modified_by,
        branch: row.branch_id
          ? {
              branch_id: row.branch_id,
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
              branch_created_on: row.branch_created_on,
              branch_modified_on: row.branch_modified_on,
              branch_created_by: row.branch_created_by,
              branch_modified_by: row.branch_modified_by,
            }
          : null,
      },
    });
  } catch (error: any) {
    console.error("Error fetching organization:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const organizationId = Number(id);
    if (!organizationId) {
      return NextResponse.json({ success: false, error: "Invalid organization id" }, { status: 400 });
    }

    const body = await req.json();
    const {
      organization_company_name,
      branch_id,
      organization_created_by,
      organization_modified_by,
      branch,
    } = body;

    if (!organization_company_name) {
      return NextResponse.json({ success: false, error: "organization_company_name is required" }, { status: 400 });
    }

    await pool.query(
      `UPDATE crm_organization_info
       SET organization_company_name = $1,
           branch_id = $2,
           organization_created_by = $3,
           organization_modified_by = $4
       WHERE organization_id = $5`,
      [
        organization_company_name,
        branch_id || null,
        organization_created_by ?? null,
        organization_modified_by ?? null,
        organizationId,
      ]
    );

    if (branch_id && branch) {
      await pool.query(
        `UPDATE crm_branch
         SET branch_short_name = $1,
             branch_address_line1 = $2,
             branch_address_line2 = $3,
             branch_city = $4,
             branch_state = $5,
             branch_postal_code = $6,
             branch_country = $7,
             branch_phone = $8,
             branch_email = $9,
             branch_gst_number = $10,
             branch_created_by = $11,
             branch_modified_by = $12
         WHERE branch_id = $13`,
        [
          branch.branch_short_name || null,
          branch.branch_address_line1 || null,
          branch.branch_address_line2 || null,
          branch.branch_city || null,
          branch.branch_state || null,
          branch.branch_postal_code || null,
          branch.branch_country || null,
          branch.branch_phone || null,
          branch.branch_email || null,
          branch.branch_gst_number || null,
          branch.branch_created_by ?? null,
          branch.branch_modified_by ?? null,
          branch_id,
        ]
      );
    }

    return NextResponse.json({ success: true, message: "Organization updated successfully" });
  } catch (error: any) {
    console.error("Error updating organization:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
