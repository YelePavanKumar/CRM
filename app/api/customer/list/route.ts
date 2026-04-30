import { NextResponse } from "next/server";
import pool from "../../../lib/db";

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT c.*,
        COALESCE(
          TRIM(e.employee_first_name || ' ' || e.employee_last_name),
          c.customer_created_by
        ) AS customer_created_by_name
      FROM crm_customer c
      LEFT JOIN crm_employee e ON (
        e.employee_id::text = NULLIF(TRIM(c.customer_created_by), '')
        OR e.employee_number = NULLIF(TRIM(c.customer_created_by), '')
        OR e.employee_email = NULLIF(TRIM(c.customer_created_by), '')
        OR TRIM(COALESCE(e.employee_first_name, '') || ' ' || COALESCE(e.employee_last_name, '')) = NULLIF(TRIM(c.customer_created_by), '')
      )
    `);
    return NextResponse.json({ customers: result.rows });
  } catch (error) {
    console.error("DB Error:", error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
