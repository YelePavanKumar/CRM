// app/api/fsn/technical/edit/[id]/products/[productId]/attachments/[attachmentId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from "../../../../../../../../../lib/db";
import { unlink } from "fs/promises";
import path from "path";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string; productId: string; attachmentId: string }> }
) {
  try {
    const { id, productId, attachmentId } = await context.params;
    const fsnId = Number(id);
    const productIdNum = Number(productId);
    const attachmentIdNum = Number(attachmentId);

    if (!fsnId || !productIdNum || !attachmentIdNum) {
      return NextResponse.json({ error: "Invalid IDs" }, { status: 400 });
    }

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // Fetch file path before deleting from DB
      const result = await client.query(
        `SELECT fsn_attachment_file_path 
         FROM crm_fsn_attachment 
         WHERE fsn_attachment_id = $1 AND fsn_id = $2 AND fsn_product_id = $3`,
        [attachmentIdNum, fsnId, productIdNum]
      );

      if (!result.rows || result.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
      }

      const filePath = result.rows[0].fsn_attachment_file_path;

      // Delete record from DB
      const deleteResult = await client.query(
        `DELETE FROM crm_fsn_attachment 
         WHERE fsn_attachment_id = $1 AND fsn_id = $2 AND fsn_product_id = $3`,
        [attachmentIdNum, fsnId, productIdNum]
      );

      if (deleteResult.rowCount === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: "Failed to delete attachment" }, { status: 500 });
      }

      // Delete the physical file if it exists
      try {
        if (filePath) {
          const absolutePath = path.join(process.cwd(), "public", filePath);
          await unlink(absolutePath);
        }
      } catch (fileError) {
        console.warn("File not found or already deleted:", filePath);
      }

      await client.query('COMMIT');
      return NextResponse.json({ success: true, message: "Attachment deleted successfully" });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("❌ DELETE Attachment API Error:", error);
    return NextResponse.json({ error: "Failed to delete attachment" }, { status: 500 });
  }
}
