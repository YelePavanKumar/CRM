// app/api/organization/branch_dropdown/route.ts
import { NextResponse } from "next/server";
import pool from '../../../lib/db';

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT branch_id, branch_short_name
      FROM crm_branch
      ORDER BY branch_short_name DESC
    `);

    return NextResponse.json({ success: true, branches: result.rows });
  } catch (error: any) {
    console.error("Error fetching branches:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
