import { NextResponse } from "next/server";
import pool from "../../../../lib/db";

type Customer = {
  customer_id: number;
  customer_name: string;
  customer_short_name: string;
  customer_contact_person: string;
  customer_address: string;
  customer_pin_code: string;
  customer_mail_id: string;
  customer_contact_number: string;
  customer_gst_num: string;
  customer_country: string;
  customer_active: boolean | number; // PostgreSQL returns boolean, but we convert to number
};

export async function GET(
  req: Request,
  { params }: { params: Promise<{ customerId: string }> }
) {
  const { customerId } = await params;

  try {
    const result = await pool.query<Customer>(
      `SELECT 
        customer_id,
        customer_name,
        customer_short_name,
        customer_contact_person,
        customer_address,
        customer_pin_code,
        customer_mail_id,
        customer_contact_number,
        customer_gst_num,
        customer_country,
        customer_active
      FROM crm_customer
      WHERE customer_id = $1`,
      [customerId]
    );

    const customerData = result.rows[0];

    if (!customerData) {
      return NextResponse.json({ message: "Customer not found" }, { status: 404 });
    }

    // Convert boolean to number (0 or 1) for frontend compatibility
    // PostgreSQL returns boolean, frontend expects number
    const activeValue = customerData.customer_active;
    const customerResponse = {
      ...customerData,
      customer_active: Boolean(activeValue) ? 1 : 0
    };

    return NextResponse.json({ customer: customerResponse });
  } catch (error) {
    console.error("GET error:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ customerId: string }> }
) {
  const { customerId } = await params;

  try {
    const body = await req.json();

    const {
      customer_name,
      customer_short_name,
      customer_contact_person,
      customer_address,
      customer_pin_code,
      customer_mail_id,
      customer_contact_number,
      customer_gst_num,
      customer_country,
      customer_active,
    } = body;

    // Convert customer_active to boolean for PostgreSQL (handle both number 0/1 and boolean true/false)
    const isActive = customer_active === 1 || customer_active === true || customer_active === '1' || customer_active === 'true';

    const result = await pool.query(
      `UPDATE crm_customer SET
        customer_name = $1,
        customer_short_name = $2,
        customer_contact_person = $3,
        customer_address = $4,
        customer_pin_code = $5,
        customer_mail_id = $6,
        customer_contact_number = $7,
        customer_gst_num = $8,
        customer_country = $9,
        customer_active = $10
      WHERE customer_id = $11`,
      [
        customer_name,
        customer_short_name || null,
        customer_contact_person || null,
        customer_address || null,
        customer_pin_code || null,
        customer_mail_id || null,
        customer_contact_number || null,
        customer_gst_num || null,
        customer_country || null,
        isActive, // Boolean for PostgreSQL
        customerId,
      ]
    );

    if ((result.rowCount ?? 0) === 0) {
      return NextResponse.json({ message: "No customer updated" }, { status: 404 });
    }

    return NextResponse.json({ message: "Customer updated successfully" });
  } catch (error) {
    console.error("PUT error:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ customerId: string }> }
) {
  const { customerId } = await params;

  try {
    const result = await pool.query(
      `DELETE FROM crm_customer WHERE customer_id = $1`,
      [customerId]
    );

    if ((result.rowCount ?? 0) === 0) {
      return NextResponse.json({ message: "No customer deleted" }, { status: 404 });
    }

    return NextResponse.json({ message: "Customer deleted successfully" });
  } catch (error) {
    console.error("DELETE error:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}