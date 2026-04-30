//app/api/customer/add/route.ts
import { NextResponse } from "next/server";
import pool from "../../../lib/db";

export async function POST(req: Request) {
  try {
    const data = await req.json();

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
      customer_type,
      customer_department,
      customer_created_by,
      customer_modified_by,
    } = data;

    if (!customer_name || !customer_mail_id || !customer_contact_number || !customer_created_by) {
      return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
    }

    // Normalize and validate customer_type to match ENUM values ('PB', 'BQ', 'A')
    const validCustomerTypes = ['PB', 'BQ', 'A'];
    let normalizedCustomerType = null;
    if (customer_type) {
      const trimmed = String(customer_type).trim().toUpperCase();
      
      // Map full names to ENUM codes if provided
      const typeMapping: Record<string, string> = {
        'CORPORATE': 'PB',
        'ACADEMIC': 'A',
        'DEFENCE': 'BQ',
        'PB': 'PB',
        'BQ': 'BQ',
        'A': 'A'
      };
      
      // Check if it's a direct ENUM value or needs mapping
      if (validCustomerTypes.includes(trimmed)) {
        normalizedCustomerType = trimmed;
      } else if (typeMapping[trimmed]) {
        normalizedCustomerType = typeMapping[trimmed];
      } else {
        // Try case-insensitive match
        const found = validCustomerTypes.find(type => type.toLowerCase() === trimmed.toLowerCase());
        normalizedCustomerType = found || null;
      }
    }

    // Validate department for Academic customers
    if (normalizedCustomerType === 'A' && !customer_department) {
      return NextResponse.json({ message: "Department is required for Academic customers" }, { status: 400 });
    }

    const query = `
      INSERT INTO crm_customer (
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
        customer_type,
        customer_department,
        customer_created_by,
        customer_modified_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
    `;

    const values = [
      customer_name,
      customer_short_name || null,
      customer_contact_person || null,
      customer_address || null,
      customer_pin_code || null,
      customer_mail_id,
      customer_contact_number,
      customer_gst_num || null,
      customer_country || null,
      customer_active ? Number(customer_active) : 1,
      normalizedCustomerType, // Use normalized value
      customer_department || null,
      customer_created_by,
      customer_modified_by || customer_created_by,
    ];

    await pool.query(query, values);

    return NextResponse.json({ message: "Customer registered successfully" });
  } catch (error) {
    console.error("Customer registration error:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}