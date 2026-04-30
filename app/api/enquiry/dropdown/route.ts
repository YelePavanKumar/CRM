// app/api/enquiry/dropdown/route.ts
import { NextResponse } from 'next/server';
import pool from '../../../lib/db';


type EnquiryDropdownRow = RowDataPacket & {
  enquiry_id: number;
  enquiry_number: string;
  enquiry_name: string;
  enquiry_contact_name?: string;
  enquiry_organization_name?: string;
};

export async function GET() {
  try {
    const [rows] = await pool.query<EnquiryDropdownRow[]>(
      `
      SELECT 
        e.enquiry_id,
        e.enquiry_number,
        e.enquiry_name,
        e.enquiry_contact_name,
        e.enquiry_organization_name
      FROM crm_enquiry e
      ORDER BY e.enquiry_id DESC
      LIMIT 200
    `
    );

    const options = result.result.rows.map((r) => ({
      id: r.enquiry_id,
      number: r.enquiry_number,
      name: r.enquiry_name,
      contactName: r.enquiry_contact_name,
      organizationName: r.enquiry_organization_name,
      label: `${r.enquiry_number} - ${r.enquiry_name}`,
    }));

    return NextResponse.json(options);
  } catch (error) {
    console.error('Error fetching enquiry dropdown:', error);
    return NextResponse.json({ error: 'Failed to fetch enquiries' }, { status: 500 });
  }
}


