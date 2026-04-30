// app/api/fsn/enquiries/[enquiryId]/attachments/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../../lib/db';

interface EnquiryAttachment {
  enquiry_attachment_id: number;
  enquiry_attachment_file_name: string;
  enquiry_attachment_file_path: string;
  enquiry_attachment_uploaded_on: string;
  enquiry_attachment_uploaded_by: number;
  uploader_name?: string;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ enquiryId: string }> }
) {
  try {
    const { enquiryId } = await params;

    if (!enquiryId) {
      return NextResponse.json(
        { error: 'Enquiry ID is required' },
        { status: 400 }
      );
    }

    const client = await pool.connect();

    try {
      // Query to get enquiry attachments with uploader details
      const result = await client.query(
        `SELECT 
          ea.enquiry_attachment_id,
          ea.enquiry_attachment_file_name,
          ea.enquiry_attachment_file_path,
          ea.enquiry_attachment_uploaded_on,
          ea.enquiry_attachment_uploaded_by,
          e.employee_first_name || ' ' || e.employee_last_name as uploader_name
        FROM crm_enquiry_attachment ea
        LEFT JOIN crm_employee e ON ea.enquiry_attachment_uploaded_by = e.employee_id
        WHERE ea.enquiry_id = $1
        ORDER BY ea.enquiry_attachment_uploaded_on DESC`,
        [enquiryId]
      );

      return NextResponse.json(result.rows as EnquiryAttachment[]);
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error fetching enquiry attachments:', error);
    return NextResponse.json(
      { error: 'Failed to fetch enquiry attachments' },
      { status: 500 }
    );
  }
}