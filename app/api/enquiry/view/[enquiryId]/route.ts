//app/api/enquiry/view/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from "../../../../lib/db"; // Adjust the path if needed
import { ensureEnquiryAccess } from "../../_utils/access";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ enquiryId: string }> }
) {
  try {
    const access = await ensureEnquiryAccess();
    if (!access.allowed) {
      return access.response;
    }

    const { enquiryId } = await params;

    if (!enquiryId || isNaN(Number(enquiryId))) {
      return NextResponse.json(
        { message: "Invalid enquiry ID" },
        { status: 400 }
      );
    }

    // 1️⃣ Fetch main enquiry details - Fixed table and column names based on your schema
    const enquiryResult = await pool.query(
      `
      SELECT 
        e.enquiry_id as crm_enquiry_id,
        e.enquiry_number as crm_enquiry_number,
        e.enquiry_name as crm_opportunity_name,
        e.enquiry_contact_name as crm_contact_name,
        e.enquiry_type as crm_type,
        e.enquiry_source as crm_lead_source,
        e.enquiry_campaign_source as crm_campaign_source,
        e.enquiry_weighted_revenue as crm_weighted_revenue,
        e.enquiry_organization_name as crm_organization_name,
        e.enquiry_amount as crm_amount,
        e.enquiry_expected_close_date as crm_expected_close_date,
        e.enquiry_next_step as crm_next_step,
        e.enquiry_sales_stage as crm_sales_stage,
        e.enquiry_probability as crm_probability,
        e.enquiry_description as crm_description,
        emp.employee_first_name,
        emp.employee_last_name,
        emp.employee_first_name || ' ' || emp.employee_last_name AS assignedToName
      FROM crm_enquiry e
      LEFT JOIN crm_employee emp 
        ON e.enquiry_assigned_to = emp.employee_id
      WHERE e.enquiry_id = $1
      `,
      [enquiryId]
    );
    const enquiryRows = enquiryResult.rows;

    if (enquiryRows.length === 0) {
      return NextResponse.json(
        { message: "Lead not found" },
        { status: 404 }
      );
    }

    const enquiry = enquiryRows[0];

    // 2️⃣ Fetch attachments - Fixed table and column names
    const attachmentsResult = await pool.query(
      `
      SELECT 
        enquiry_attachment_file_name as file_name,
        enquiry_attachment_file_path as file_path
      FROM crm_enquiry_attachment
      WHERE enquiry_id = $1
      `,
      [enquiryId]
    );
    const attachments = attachmentsResult.rows;

    // 3️⃣ Fetch comments - Fixed table and column names
    const commentsResult = await pool.query(
      `
      SELECT 
        c.enquiry_comment_text as comment_text,
        c.enquiry_comment_commented_on as commented_on,
        emp.employee_first_name || ' ' || emp.employee_last_name as commented_by_name
      FROM crm_enquiry_comment c
      LEFT JOIN crm_employee emp 
        ON c.enquiry_comment_commented_by = emp.employee_id
      WHERE c.enquiry_id = $1
      ORDER BY c.enquiry_comment_commented_on DESC
      `,
      [enquiryId]
    );
    const comments = commentsResult.rows;

    // 4️⃣ Fetch products - Fixed table and column names
    const productsResult = await pool.query(
      `
      SELECT 
        p.product_name
      FROM crm_enquiry_product ep
      LEFT JOIN crm_product p
        ON ep.product_id = p.product_id
      WHERE ep.enquiry_id = $1
      `,
      [enquiryId]
    );
    const products = productsResult.rows;

    // 5️⃣ Combine response
    const response = {
      ...enquiry,
      attachments,
      comments,
      products,
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error("Error fetching enquiry details:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}