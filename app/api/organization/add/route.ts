// app/api/organization/add/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from '../../../lib/db';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { organization_company_name, branch_id } = body;

    // Insert organization with optional branch_id and return the ID
    const result = await pool.query(
      `INSERT INTO crm_organization_info (organization_company_name, branch_id)
       VALUES ($1, $2)
       RETURNING organization_id`,
      [organization_company_name, branch_id || null]
    );

    const insertedOrganizationId = result.rows[0].organization_id;

    return NextResponse.json({
      success: true,
      message: "Organization added successfully",
      organization_id: insertedOrganizationId,
    });
  } catch (error: any) {
    console.error("Error inserting organization:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
