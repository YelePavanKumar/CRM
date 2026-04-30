// app/api/enquiry/[enquiryId]/attachments/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from "../../../../lib/db";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ enquiryId: string }> }
) {
  try {
    const { enquiryId } = await params;
    
    if (!enquiryId) {
      return NextResponse.json({ error: "Enquiry ID is required" }, { status: 400 });
    }

    const client = await pool.connect();
    try {
      // Fetch attachments for this enquiry
      const [attachmentRows] = await client.query(
        `SELECT 
          enquiry_attachment_id,
          enquiry_attachment_file_name as file_name,
          enquiry_attachment_file_path as file_path,
          enquiry_attachment_file_size as file_size,
          enquiry_attachment_file_type as file_type,
          enquiry_attachment_uploaded_on as uploaded_on
         FROM crm_enquiry_attachment 
         WHERE enquiry_id = $1
         ORDER BY enquiry_attachment_uploaded_on DESC`,
        [enquiryId]
      );

      const attachments = Array.isArray(attachmentRows) ? attachmentRows : [];

      return NextResponse.json(attachments);
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("❌ Error fetching enquiry attachments:", error);
    return NextResponse.json(
      { error: "Failed to fetch enquiry attachments" },
      { status: 500 }
    );
  }
}
