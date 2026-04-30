// app/api/customer/view/[customerId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from "../../../../lib/db";

export async function GET(req: NextRequest, context: { params: Promise<{ customerId: string }> }) {
  const { customerId } = await context.params; // <-- await here

  try {
    const result = await pool.query(
      "SELECT * FROM crm_customer WHERE customer_id = $1",
      [customerId]
    );

    const customer = result.rows.length > 0 ? result.rows[0] : null;

    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    // Convert boolean to number (0 or 1) for frontend compatibility
    const customerResponse = {
      ...customer,
      customer_active: customer.customer_active ? 1 : 0
    };

    return NextResponse.json({ customer: customerResponse });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Failed to fetch customer" }, { status: 500 });
  }
}
