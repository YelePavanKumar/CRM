// app/api/fsn/enquiry-attachments/[enquiryId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import pool from "../../../../lib/db";
import { mkdir, writeFile } from "fs/promises";
import path from "path";


export async function GET(
  req: NextRequest,
  context: { params: Promise<{ enquiryId: string }> }
) {
  try {
    const { enquiryId } = await context.params;

    if (!enquiryId) {
      return NextResponse.json({ error: "Invalid enquiry ID" }, { status: 400 });
    }

    const client = await pool.connect();
    try {
      const attachmentResult = await client.query(
        `SELECT 
          enquiry_attachment_id,
          enquiry_id,
          enquiry_attachment_file_name,
          enquiry_attachment_file_path,
          enquiry_attachment_uploaded_on,
          enquiry_attachment_uploaded_by
         FROM crm_enquiry_attachment 
         WHERE enquiry_id = $1
         ORDER BY enquiry_attachment_uploaded_on DESC`,
        [enquiryId]
      );
      const attachmentRows = attachmentResult.rows;

      return NextResponse.json(attachmentRows);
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

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ enquiryId: string }> }
) {
  try {
    const { enquiryId } = await context.params;

    if (!enquiryId) {
      return NextResponse.json({ error: "Invalid enquiry ID" }, { status: 400 });
    }

    const contentType = req.headers.get("content-type") || "";
    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json(
        { error: "Unsupported content type. Expected multipart/form-data" },
        { status: 400 }
      );
    }

    const formData = await req.formData();
    const files = formData
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);

    if (files.length === 0) {
      return NextResponse.json(
        { error: "No files provided" },
        { status: 400 }
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "enquiries", enquiryId);
    await mkdir(uploadDir, { recursive: true });

    const cookieStore = await cookies();
    const employeeId = cookieStore.get("employee_id")?.value;
    const uploaderId = employeeId ? Number(employeeId)  : null;

    const client = await pool.connect();
    const savedAttachments: any[] = [];

    try {
      for (const file of files) {
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const sanitizedName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const timestamp = Date.now();
        const fileName = `${timestamp}_${sanitizedName}`;
        const absolutePath = path.join(uploadDir, fileName);
        const relativePath = path.join("uploads", "enquiries", enquiryId, fileName).replace(/\\/g, "/");

        await writeFile(absolutePath, buffer);

        const result = await client.query(
          `INSERT INTO crm_enquiry_attachment (
            enquiry_id,
            enquiry_attachment_file_name,
            enquiry_attachment_file_path,
            enquiry_attachment_uploaded_by,
            enquiry_attachment_uploaded_on
          ) VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
          RETURNING enquiry_attachment_id, enquiry_attachment_uploaded_on`,
          [
            enquiryId,
            file.name,
            relativePath,
            uploaderId,
          ]
        );

        const insertedRow = result.rows[0];
        savedAttachments.push({
          enquiry_attachment_id: insertedRow.enquiry_attachment_id,
          enquiry_id: Number(enquiryId),
          enquiry_attachment_file_name: file.name,
          enquiry_attachment_file_path: relativePath,
          enquiry_attachment_uploaded_by: uploaderId,
          enquiry_attachment_uploaded_on: insertedRow.enquiry_attachment_uploaded_on || new Date().toISOString(),
        });
      }

      return NextResponse.json({ success: true, attachments: savedAttachments });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("❌ Error uploading enquiry attachments:", error);
    return NextResponse.json(
      { error: "Failed to upload enquiry attachments" },
      { status: 500 }
    );
  }
}