// app/api/fsn/fsn-attachments/[fsnId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import pool from "../../../../lib/db";
import { mkdir, writeFile } from "fs/promises";
import path from "path";


export async function GET(
  req: NextRequest,
  context: { params: Promise<{ fsnId: string }> }
) {
  try {
    const { fsnId } = await context.params;

    if (!fsnId) {
      return NextResponse.json({ error: "Invalid FSN ID" }, { status: 400 });
    }

    const client = await pool.connect();
    try {
      const attachmentResult = await client.query(
        `SELECT 
          fsn_attachment_id,
          fsn_id,
          fsn_product_id,
          fsn_attachment_file_name,
          fsn_attachment_file_size,
          fsn_attachment_file_type,
          fsn_attachment_file_url,
          fsn_attachment_file_path,
          fsn_attachment_uploaded_by,
          fsn_attachment_uploaded_at
         FROM crm_fsn_attachment 
         WHERE fsn_id = $1
         ORDER BY fsn_attachment_uploaded_at DESC`,
        [fsnId]
      );

      return NextResponse.json(attachmentResult.rows);
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("❌ Error fetching FSN attachments:", error);
    return NextResponse.json(
      { error: "Failed to fetch FSN attachments" },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ fsnId: string }> }
) {
  try {
    const { fsnId } = await context.params;

    if (!fsnId) {
      return NextResponse.json({ error: "Invalid FSN ID" }, { status: 400 });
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
    const fsnProductIdRaw = formData.get("fsnProductId");
    const fsnProductId = typeof fsnProductIdRaw === "string" && fsnProductIdRaw.trim() !== ""
      ? Number(fsnProductIdRaw)
      : null;

    if (files.length === 0) {
      return NextResponse.json(
        { error: "No files provided" },
        { status: 400 }
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "fsn", fsnId);
    await mkdir(uploadDir, { recursive: true });

    const cookieStore = await cookies();
    const employeeId = cookieStore.get("employee_id")?.value;
    const uploaderId = employeeId ? Number(employeeId) : null;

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
        const relativePath = path.join("uploads", "fsn", fsnId, fileName).replace(/\\/g, "/");

        await writeFile(absolutePath, buffer);

        const result = await client.query(
          `INSERT INTO crm_fsn_attachment (
            fsn_id,
            fsn_product_id,
            fsn_attachment_file_name,
            fsn_attachment_file_size,
            fsn_attachment_file_type,
            fsn_attachment_file_url,
            fsn_attachment_file_path,
            fsn_attachment_uploaded_by,
            fsn_attachment_uploaded_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
          RETURNING fsn_attachment_id`,
          [
            fsnId,
            fsnProductId,
            file.name,
            file.size,
            file.type,
            `/${relativePath}`,
            absolutePath,
            uploaderId,
          ]
        );

        savedAttachments.push({
          fsn_attachment_id: result.rows[0].fsn_attachment_id,
          fsn_id: Number(fsnId),
          fsn_product_id: fsnProductId,
          fsn_attachment_file_name: file.name,
          fsn_attachment_file_size: file.size,
          fsn_attachment_file_type: file.type,
          fsn_attachment_file_url: `/${relativePath}`,
          fsn_attachment_file_path: absolutePath,
          fsn_attachment_uploaded_by: uploaderId,
          fsn_attachment_uploaded_at: new Date().toISOString(),
        });
      }

      return NextResponse.json({ success: true, attachments: savedAttachments });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("❌ Error uploading FSN attachments:", error);
    return NextResponse.json(
      { error: "Failed to upload FSN attachments" },
      { status: 500 }
    );
  }
}