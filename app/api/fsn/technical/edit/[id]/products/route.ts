//app/api/fsn/technical/edit/[id]/products/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from "../../../../../../lib/db";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const fsnId = Number(id);
    const searchParams = req.nextUrl.searchParams;
    const employeeIdParam = searchParams.get('employeeId');
    const departmentIdParam = searchParams.get('departmentId');
    const employeeId = employeeIdParam ? Number(employeeIdParam) : null;
    const departmentId = departmentIdParam ? Number(departmentIdParam) : null;
    
    if (!fsnId) {
      return NextResponse.json({ error: "Invalid FSN ID" }, { status: 400 });
    }
    if (employeeIdParam && Number.isNaN(employeeId)) {
      return NextResponse.json({ error: "Invalid employee ID" }, { status: 400 });
    }
    if (departmentIdParam && Number.isNaN(departmentId)) {
      return NextResponse.json({ error: "Invalid department ID" }, { status: 400 });
    }

    const client = await pool.connect();
    try {
      // First get the enquiry_id from the FSN
      const fsnResult = await client.query(
        `SELECT enquiry_id FROM crm_fsn WHERE fsn_id = $1`,
        [fsnId]
      );

      const fsnData = fsnResult.rows[0] || null;
      
      if (!fsnData || !fsnData.enquiry_id) {
        console.log('FSN or enquiry not found for FSN ID:', fsnId);
        // Continue without customer descriptions if enquiry not found
      }

      const enquiryId = fsnData?.enquiry_id;

      // Fetch products for this FSN with product details and customer descriptions
      // Build query parameters and filters
      const queryParams: Array<number | null> = [];
      const additionalFilters: string[] = [];
      
      // Base parameters: enquiryId (if exists) and fsnId
      let paramIndex = 1;
      if (enquiryId) {
        queryParams.push(enquiryId);
        paramIndex++;
      }
      queryParams.push(fsnId);
      const fsnIdParamIndex = paramIndex;
      paramIndex++;
      
      // Add department filter if needed
      if (departmentId) {
        additionalFilters.push(`(fp.fsn_department_id IS NULL OR fp.fsn_department_id = $${paramIndex})`);
        queryParams.push(departmentId);
        paramIndex++;
      }
      
      // Add employee filter if needed
      if (employeeId) {
        additionalFilters.push(`fp.fsn_product_assign_to = $${paramIndex}`);
        queryParams.push(employeeId);
        paramIndex++;
      }
      
      const additionalFilterSql = additionalFilters.length > 0 ? ` AND ${additionalFilters.join(' AND ')}` : '';

      // Build the query with correct parameter indices
      const fsnIdPlaceholder = '$' + fsnIdParamIndex;
      const productQuery = enquiryId 
        ? `SELECT 
          fp.*,
          fp.fsn_status,
          p.product_name,
          p.product_type,
          p.product_model_number,
          p.product_uom,
          ep.customer_description,
          ep.enquiry_product_quantity,
          ep.enquiry_product_price
         FROM crm_fsn_product fp
         INNER JOIN crm_product p ON fp.product_id = p.product_id
         LEFT JOIN crm_enquiry_product ep ON ep.product_id = p.product_id AND ep.enquiry_id = $1
         WHERE fp.fsn_id = ${fsnIdPlaceholder}${additionalFilterSql}
         ORDER BY fp.fsn_product_id`
        : `SELECT 
          fp.*,
          fp.fsn_status,
          p.product_name,
          p.product_type,
          p.product_model_number,
          p.product_uom,
          NULL as customer_description,
          NULL as enquiry_product_quantity,
          NULL as enquiry_product_price
         FROM crm_fsn_product fp
         INNER JOIN crm_product p ON fp.product_id = p.product_id
         WHERE fp.fsn_id = ${fsnIdPlaceholder}${additionalFilterSql}
         ORDER BY fp.fsn_product_id`;
      
      const productResult = await client.query(productQuery, queryParams);
      const productRows = productResult.rows;
      
      console.log(`Fetched ${productRows.length} products for FSN ${fsnId}:`);
      
      // Log customer descriptions for debugging
      if (productRows.length > 0) {
        productRows.forEach((product: any) => {
          console.log(`Product ${product.fsn_product_id}: ${product.product_name} - Customer Description: "${product.customer_description || 'No description'}"`);
        });
      }
      
      // Fetch attachments for all products
      const attachmentResult = await client.query(
        `SELECT fsn_attachment_id, fsn_product_id, fsn_attachment_file_name, 
                fsn_attachment_file_size, fsn_attachment_file_type, 
                fsn_attachment_file_url, fsn_attachment_uploaded_at
         FROM crm_fsn_attachment
         WHERE fsn_id = $1
         ORDER BY fsn_attachment_uploaded_at DESC`,
        [fsnId]
      );
      const attachmentRows = attachmentResult.rows;
      
      // Group attachments by product ID
      const attachmentsByProduct = attachmentRows.length > 0
        ? (attachmentRows as any[]).reduce((acc, attachment) => {
            if (!acc[attachment.fsn_product_id]) {
              acc[attachment.fsn_product_id] = [];
            }
            acc[attachment.fsn_product_id].push({
              fsn_attachment_id: attachment.fsn_attachment_id,
              name: attachment.fsn_attachment_file_name,
              size: attachment.fsn_attachment_file_size,
              type: attachment.fsn_attachment_file_type,
              url: attachment.fsn_attachment_file_url,
              uploaded_at: attachment.fsn_attachment_uploaded_at
            });
            return acc;
          }, {} as Record<number, any[]>)
        : {};
      
      const products = productRows.map((product: any) => ({
        // Map fsn_product_id to the expected frontend field name
        fsn_product_id: product.fsn_product_id,
        crmtf_product_id: product.product_id, // Map product_id to crmtf_product_id expected by frontend
        product_name: product.product_name,
        product_type: product.product_type,
        product_model_num: product.product_model_number,
        product_uom: product.product_uom,
        fsn_product_qty: product.fsn_product_qty,
        fsn_product_feasibility: product.fsn_product_feasibility || '',
        fsn_product_bom_cost: parseFloat(product.fsn_product_bom_cost) || 0,
        fsn_product_comments: product.fsn_product_comments || '',
        fsn_technical_comments: product.fsn_technical_comments || '', // Include technical comments
        fsn_status: product.fsn_status || 'draft',
        customer_description: product.customer_description || '', // This is the key field we're adding
        enquiry_product_quantity: product.enquiry_product_quantity || 0,
        enquiry_product_price: parseFloat(product.enquiry_product_price) || 0,
        attachments: attachmentsByProduct[product.fsn_product_id] || []
      }));

      console.log(`Returning ${products.length} products with customer descriptions`);
      
      return NextResponse.json(products);
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("❌ Error fetching FSN products:", error);
    return NextResponse.json(
      { error: "Failed to fetch FSN products" },
      { status: 500 }
    );
  }
}