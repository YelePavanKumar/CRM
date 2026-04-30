// app/api/fsn/technical/edit/[id]/products/[productId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from "../../../../../../../lib/db";

import { writeFile, mkdir } from 'fs/promises';
import path from 'path';

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string; productId: string }> }
) {
  try {
    const { id, productId } = await context.params;
    const fsnId = Number(id);
    const productIdNum = Number(productId);

    if (!fsnId || !productIdNum) {
      return NextResponse.json({ error: "Invalid FSN or Product ID" }, { status: 400 });
    }

    // Check if request contains files (FormData) or just JSON
    const contentType = req.headers.get('content-type') || '';
    let fsn_product_qty, fsn_product_feasibility, fsn_product_bom_cost, fsn_product_comments, fsn_technical_comments;
    let files: File[] = [];

    console.log('Content-Type:', contentType);

    if (contentType.includes('multipart/form-data')) {
      // Handle FormData (with files)
      console.log('Processing FormData request');
      const formData = await req.formData();
      fsn_product_qty = Number(formData.get('fsn_product_qty'));
      fsn_product_feasibility = formData.get('fsn_product_feasibility') as string;
      fsn_product_bom_cost = Number(formData.get('fsn_product_bom_cost'));
      fsn_product_comments = formData.get('fsn_product_comments') as string;
      fsn_technical_comments = formData.get('fsn_technical_comments') as string;
      files = formData.getAll('attachments') as File[];
    } else {
      // Handle JSON (no files)
      console.log('Processing JSON request');
      const body = await req.json();
      fsn_product_qty = body.fsn_product_qty;
      fsn_product_feasibility = body.fsn_product_feasibility;
      fsn_product_bom_cost = body.fsn_product_bom_cost;
      fsn_product_comments = body.fsn_product_comments;
      fsn_technical_comments = body.fsn_technical_comments;
    }

    console.log('PUT request received for FSN:', fsnId, 'Product:', productIdNum);
    console.log('Product data:', { fsn_product_qty, fsn_product_feasibility, fsn_product_bom_cost, fsn_product_comments });
    console.log('Files to upload:', files.length);

    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Update product details
      console.log('Updating product with values:', [
        fsn_product_qty,
        fsn_product_feasibility,
        fsn_product_bom_cost,
        fsn_product_comments,
        productIdNum,
        fsnId,
      ]);

      const updateResult = await client.query(
        `UPDATE crm_fsn_product
         SET fsn_product_qty = $1,
             fsn_product_feasibility = $2,
             fsn_product_bom_cost = $3,
             fsn_product_comments = $4
         WHERE fsn_product_id = $5 AND fsn_id = $6`,
        [
          fsn_product_qty,
          fsn_product_feasibility,
          fsn_product_bom_cost,
          fsn_product_comments,
          productIdNum,
          fsnId,
        ]
      );

      if (updateResult.rowCount === 0) {
        await client.query('ROLLBACK');
        console.error('No rows affected during product update');
        return NextResponse.json({ error: "Product not found or no changes made" }, { status: 404 });
      }

      console.log('Product updated successfully, affected rows:', updateResult.rowCount);

      // Update technical comments in crm_fsn_product table
      if (fsn_technical_comments !== undefined && fsn_technical_comments !== null) {
        await client.query(
          `UPDATE crm_fsn_product
           SET fsn_technical_comments = $1
           WHERE fsn_product_id = $2 AND fsn_id = $3`,
          [
            fsn_technical_comments || null,
            productIdNum,
            fsnId,
          ]
        );
        console.log('Technical comments updated in crm_fsn_product table');
      }

      // Handle file attachments
      if (files.length > 0) {
        console.log('Processing', files.length, 'files');
        // Create upload directory if it doesn't exist
        const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'fsn', fsnId.toString());
        try {
          await mkdir(uploadDir, { recursive: true });
          console.log('Upload directory created/verified:', uploadDir);
        } catch (mkdirError) {
          console.error('Error creating upload directory:', mkdirError);
          throw new Error(`Failed to create upload directory: ${mkdirError}`);
        }

        // Process each file
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          console.log(`Processing file ${i + 1}/${files.length}:`, file.name, 'Size:', file.size);
          
          if (file.size > 0) { // Check if it's actually a file
            try {
              const bytes = await file.arrayBuffer();
              const buffer = Buffer.from(bytes);
              
              // Generate unique filename
              const timestamp = Date.now();
              const sanitizedName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
              const fileName = `${timestamp}_${sanitizedName}`;
              const filePath = path.join(uploadDir, fileName);
              const fileUrl = `/uploads/fsn/${fsnId}/${fileName}`;
              
              console.log('Saving file to:', filePath);
              
              // Save file to filesystem
              await writeFile(filePath, buffer);
              console.log('File saved successfully');
              
              // Save attachment record to database
              console.log('Saving attachment record to database');
              await client.query(
                `INSERT INTO crm_fsn_attachment 
                 (fsn_id, fsn_product_id, fsn_attachment_file_name, fsn_attachment_file_size, 
                  fsn_attachment_file_type, fsn_attachment_file_url, fsn_attachment_file_path, 
                  fsn_attachment_uploaded_at)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)`,
                [
                  fsnId,
                  productIdNum,
                  file.name,
                  file.size,
                  file.type,
                  fileUrl,
                  filePath
                ]
              );
              console.log('Attachment record saved successfully');
              
            } catch (fileError) {
              console.error(`Error processing file ${file.name}:`, fileError);
              throw new Error(`Failed to process file ${file.name}: ${fileError}`);
            }
          } else {
            console.log(`Skipping empty file: ${file.name}`);
          }
        }
      }

      await client.query('COMMIT');
      console.log('Transaction committed successfully');
      
      return NextResponse.json({ 
        message: "Product and attachments updated successfully",
        attachmentsProcessed: files.filter((f: File) => f.size > 0).length
      });

    } catch (error) {
      await client.query('ROLLBACK');
      console.error('Transaction rolled back due to error:', error);
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("❌ Error updating FSN product:", error);
    
    // Return more specific error information
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { 
        error: "Failed to update FSN product",
        details: errorMessage,
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}

// Get product with attachments
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string; productId: string }> }
) {
  try {
    const { id, productId } = await context.params;
    const fsnId = Number(id);
    const productIdNum = Number(productId);

    if (!fsnId || !productIdNum) {
      return NextResponse.json({ error: "Invalid FSN or Product ID" }, { status: 400 });
    }

    const client = await pool.connect();
    try {
      // Get product details
      const productResult = await client.query(
        `SELECT 
          fp.*,
          p.product_name,
          p.product_type,
          p.product_model_number,
          p.product_uom
         FROM crm_fsn_product fp
         INNER JOIN crm_product p ON fp.product_id = p.product_id
         WHERE fp.fsn_product_id = $1 AND fp.fsn_id = $2`,
        [productIdNum, fsnId]
      );

      const product = productResult.rows.length > 0 ? productResult.rows[0] : null;

      if (!product) {
        return NextResponse.json({ error: "Product not found" }, { status: 404 });
      }

      // Get attachments for this product
      const attachmentResult = await client.query(
        `SELECT fsn_attachment_id, fsn_attachment_file_name, fsn_attachment_file_size,
                fsn_attachment_file_type, fsn_attachment_file_url, fsn_attachment_uploaded_at
         FROM crm_fsn_attachment
         WHERE fsn_id = $1 AND fsn_product_id = $2
         ORDER BY fsn_attachment_uploaded_at DESC`,
        [fsnId, productIdNum]
      );

      const attachments = attachmentResult.rows || [];

      return NextResponse.json({
        ...product,
        attachments
      });

    } finally {
      client.release();
    }
  } catch (error) {
    console.error("❌ Error fetching FSN product:", error);
    return NextResponse.json(
      { error: "Failed to fetch FSN product" },
      { status: 500 }
    );
  }
}