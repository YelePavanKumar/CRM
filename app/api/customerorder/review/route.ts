// app/api/customerorder/review/route.ts
import { NextRequest, NextResponse } from "next/server";
import pool from "../../../lib/db";

type ChecklistItemState = {
  status: "compliance" | "non_compliance" | null;
  comments?: string;
};

type ChecklistPayload = Record<string, ChecklistItemState>;

type FieldMapping = {
  key: string;
  column: string;
};

const TECHNICAL_FIELDS: readonly FieldMapping[] = [
  { key: "order_received_logged", column: "customer_order_received_and_logged_for_technical_review" },
  { key: "source_department_identified", column: "originating_department_identified" },
  { key: "destination_department_assigned", column: "receiving_department_assigned" },
  { key: "reference_document_date_recorded", column: "reference_document_receipt_date_recorded" },
  { key: "final_confirmation_date_recorded", column: "final_confirmation_date_captured" },
  { key: "technical_target_date_defined", column: "technical_target_completion_date_defined" },
  { key: "technical_hod_assigned", column: "technical_hod_assigned_for_review" },
  { key: "technical_hod_approval_date_recorded", column: "technical_hod_approval_date_recorded" },
  { key: "marketing_remarks_provided", column: "marketing_remarks_provided" },
  { key: "marketing_hod_reviewed", column: "marketing_hod_involvement_confirmed" },
  { key: "forwarded_date_recorded", column: "order_forwarded_date_recorded" },
  { key: "hod_remarks_captured", column: "hod_remarks_captured" },
  { key: "final_approver_identified", column: "final_approver_identified" },
  { key: "final_approval_date_recorded", column: "final_approval_date_recorded" },
  { key: "approval_remarks_captured", column: "final_approval_remarks_captured" },
  { key: "approval_status_updated", column: "approval_status_updated_in_system" },
  { key: "review_number_generated", column: "technical_review_number_generated" },
  { key: "technical_hod_remarks_documented", column: "technical_hod_remarks_documented" },
  { key: "sequence_number_updated", column: "technical_review_running_number_updated" },
] as const;

const COMMERCIAL_FIELDS: readonly FieldMapping[] = [
  { key: "basic_price_confirmed", column: "basic_price_structure_reviewed_and_confirmed" },
  { key: "basic_price_details_documented", column: "basic_price_supporting_details_documented" },
  { key: "duties_terms_clarified", column: "customs_and_statutory_duties_terms_clarified" },
  { key: "duties_details_documented", column: "duty_related_documentation_completed" },
  { key: "taxes_terms_confirmed", column: "taxes_and_gst_implications_confirmed" },
  { key: "taxes_details_documented", column: "tax_calculation_and_details_documented" },
  { key: "insurance_coverage_defined", column: "insurance_coverage_requirements_finalised" },
  { key: "insurance_details_documented", column: "insurance_coverage_details_documented" },
  { key: "pf_requirements_agreed", column: "pf_epf_requirements_reviewed_and_agreed" },
  { key: "pf_details_documented", column: "pf_epf_details_documented" },
  { key: "dispatch_plan_confirmed", column: "dispatch_and_logistics_plan_confirmed" },
  { key: "dispatch_details_documented", column: "dispatch_instructions_documented" },
  { key: "payment_terms_confirmed", column: "payment_terms_agreed_with_customer" },
  { key: "payment_terms_details_documented", column: "payment_term_details_documented" },
  { key: "delivery_schedule_confirmed", column: "delivery_schedule_confirmed_commercially" },
  { key: "delivery_schedule_details_documented", column: "delivery_schedule_details_documented" },
  { key: "warranty_terms_finalized", column: "warranty_terms_finalised" },
  { key: "warranty_details_documented", column: "warranty_details_documented" },
  { key: "bank_guarantee_required_reviewed", column: "bank_guarantee_requirements_reviewed" },
  { key: "bank_guarantee_type_agreed", column: "bank_guarantee_type_agreed" },
  { key: "bank_guarantee_details_documented", column: "bank_guarantee_details_documented" },
  { key: "penalty_ld_terms_reviewed", column: "penalty_ld_clauses_reviewed" },
  { key: "penalty_details_documented", column: "penalty_ld_details_documented" },
  { key: "road_permit_arrangements", column: "road_permit_requirements_addressed" },
  { key: "statutory_compliance_clarified", column: "statutory_compliance_obligations_clarified" },
  { key: "statutory_details_documented", column: "statutory_compliance_details_documented" },
  { key: "additional_requirements_captured", column: "additional_customer_requirements_captured" },
  { key: "additional_requirements_details_documented", column: "additional_requirement_details_documented" },
  { key: "route_logistics_details_confirmed", column: "route_logistics_details_confirmed" },
  { key: "special_tolerances_reviewed", column: "special_tolerance_requirements_reviewed" },
  { key: "special_tolerances_details_documented", column: "special_tolerance_details_documented" },
  { key: "customer_drawings_reviewed", column: "customer_drawings_reviewed" },
  { key: "customer_drawings_details_documented", column: "customer_drawing_details_documented" },
  { key: "test_frequencies_reviewed", column: "test_frequency_requirements_reviewed" },
  { key: "test_frequencies_details_documented", column: "test_frequency_details_documented" },
  { key: "special_tests_reviewed", column: "special_test_requirements_reviewed" },
  { key: "special_tests_details_documented", column: "special_test_details_documented" },
  { key: "other_technical_requirements_reviewed", column: "other_technical_commercial_requirements_reviewed" },
  { key: "other_technical_details_documented", column: "other_technical_commercial_details_documented" },
  { key: "feasible_specification_confirmed", column: "feasibility_of_specifications_confirmed" },
  { key: "feasible_delivery_schedule_confirmed", column: "feasibility_of_delivery_schedule_confirmed" },
  { key: "technical_remarks_addressed", column: "commercial_review_technical_remarks_addressed" },
  { key: "new_technology_risk_assessed", column: "new_technology_risk_assessed" },
  { key: "additional_requirements_intended_captured", column: "additional_intended_requirements_captured" },
  { key: "review_stage1_completed", column: "commercial_review_stage_1_completed" },
  { key: "review_stage2_completed", column: "commercial_review_stage_2_completed" },
  { key: "review_stage3_completed", column: "commercial_review_stage_3_completed" },
  { key: "review_stage4_completed", column: "commercial_review_stage_4_completed" },
  { key: "review_stage5_completed", column: "commercial_review_stage_5_completed" },
  { key: "post_delivery_activity_defined", column: "post_delivery_commercial_activities_defined" },
] as const;

// Helper function to create notifications for Business Head/Sales Manager
async function notifyApprovers(customerorder_id: number, customerorder_num: string, reviewType: string) {
  try {
    // Find all Business Head and Sales Manager employees
    const approversResult = await pool.query(
      `SELECT employee_id, employee_first_name, employee_last_name
       FROM crm_employee
       WHERE employee_designation IN ('Business Head', 'Sales Manager')
       AND (employee_date_of_reliving IS NULL OR employee_date_of_reliving > CURRENT_DATE)`
    );
    const approvers = approversResult.rows;

    if (approvers && approvers.length > 0) {
      // Check current review status - use a simple tracking approach
      // We'll store review submissions in a JSON field or check notifications
      // For simplicity, let's check if we need to create a tracking table
      // Or use a simpler approach: check if both review types have been submitted recently

      const reviewTypeLabel = reviewType === 'technical' ? 'Technical' : 'Commercial';

      // Check if both reviews are now submitted
      const reviewStatusResult = await pool.query(
        `SELECT
          SUM(CASE WHEN review_type = 'technical' AND review_status IN ('submitted', 'approved') THEN 1 ELSE 0 END) as technical_submitted,
          SUM(CASE WHEN review_type = 'commercial' AND review_status IN ('submitted', 'approved') THEN 1 ELSE 0 END) as commercial_submitted
        FROM crm_customerorder_reviews
        WHERE customerorder_id = $1`,
        [customerorder_id]
      );
      const reviewStatus = reviewStatusResult.rows;

      const bothSubmitted = reviewStatus[0]?.technical_submitted >= 1 && reviewStatus[0]?.commercial_submitted >= 1;

      for (const approver of approvers) {
        if (bothSubmitted) {
          // Create notification for pending approval
          await pool.query(
            `INSERT INTO crm_notifications
             (employee_id, notification_type, notification_title, notification_message, notification_link_url)
             VALUES ($1, 'order_approval', 'Order Approval Required',
             $2, '/customerorder/approvals')`,
            [approver.employee_id, `Order ${customerorder_num} has completed both technical and commercial reviews and requires your approval.`]
          );
        } else {
          // Create notification that a review was submitted
          await pool.query(
            `INSERT INTO crm_notifications
             (employee_id, notification_type, notification_title, notification_message, notification_link_url)
             VALUES ($1, 'order_review', 'Order Review Submitted',
             $2, '/customerorder/review')`,
            [approver.employee_id, `${reviewTypeLabel} review has been submitted for Order ${customerorder_num}.`]
          );
        }
      }
    }
  } catch (error) {
    console.error('Error creating notifications:', error);
    // Don't fail the request if notification creation fails
  }
}

function normalizeChecklist(
  checklist: ChecklistPayload | undefined,
  fields: readonly FieldMapping[]
): Record<string, string | null> {
  return fields.reduce<Record<string, string | null>>((acc, field) => {
    const item = checklist?.[field.key];
    const status = item?.status ?? null;
    if (status === "compliance") {
      acc[field.column] = "compliance";
    } else if (status === "non_compliance") {
      acc[field.column] = item?.comments ?? "";
    } else {
      acc[field.column] = null;
    }
    return acc;
  }, {});
}

async function saveTechnicalChecklist(customerorder_id: number, reviewed_by: number, checklist: ChecklistPayload | undefined) {
  const normalized = normalizeChecklist(checklist, TECHNICAL_FIELDS);

  const columns = TECHNICAL_FIELDS.map((field) => field.column);
  const placeholders = columns.map((_, i) => `$${i + 3}`).join(", ");
  const values = columns.map((column) => normalized[column]);

  const existingResult = await pool.query(
    `SELECT review_technical_id FROM crm_customerorder_review_technical WHERE review_technical_customerorder_id = $1`,
    [customerorder_id]
  );
  const existing = existingResult.rows;

  if (existing.length === 0) {
    const insertResult = await pool.query(
      `INSERT INTO crm_customerorder_review_technical (
        review_technical_created_by,
        review_technical_created_on,
        review_technical_customerorder_id,
        ${columns.join(", ")}
      ) VALUES ($1, CURRENT_TIMESTAMP, $2, ${placeholders}) RETURNING review_technical_id`,
      [reviewed_by, customerorder_id, ...values]
    );
    return insertResult.rows[0]?.review_technical_id;
  }

  const technicalId = existing[0].review_technical_id;
  const updatePlaceholders = columns.map((_, i) => `${columns[i]} = $${i + 2}`).join(", ");

  await pool.query(
    `UPDATE crm_customerorder_review_technical
     SET review_technical_created_by = $1,
         review_technical_created_on = CURRENT_TIMESTAMP,
         ${updatePlaceholders}
     WHERE review_technical_id = $${columns.length + 2}`,
    [reviewed_by, ...values, technicalId]
  );

  return technicalId;
}

async function saveCommercialChecklist(customerorder_id: number, reviewed_by: number, checklist: ChecklistPayload | undefined) {
  const normalized = normalizeChecklist(checklist, COMMERCIAL_FIELDS);

  const columns = COMMERCIAL_FIELDS.map((field) => field.column);
  const placeholders = columns.map((_, i) => `$${i + 3}`).join(", ");
  const values = columns.map((column) => normalized[column]);

  const existingResult = await pool.query(
    `SELECT review_commercial_id FROM crm_customerorder_review_commercial WHERE review_commercial_customerorder_id = $1`,
    [customerorder_id]
  );
  const existing = existingResult.rows;

  if (existing.length === 0) {
    const insertResult = await pool.query(
      `INSERT INTO crm_customerorder_review_commercial (
        review_commercial_created_by,
        review_commercial_created_on,
        review_commercial_customerorder_id,
        ${columns.join(", ")}
      ) VALUES ($1, CURRENT_TIMESTAMP, $2, ${placeholders}) RETURNING review_commercial_id`,
      [reviewed_by, customerorder_id, ...values]
    );
    return insertResult.rows[0]?.review_commercial_id;
  }

  const updatePlaceholders = columns.map((_, i) => `${columns[i]} = $${i + 2}`).join(", ");

  await pool.query(
    `UPDATE crm_customerorder_review_commercial
     SET review_commercial_created_by = $1,
         review_commercial_created_on = CURRENT_TIMESTAMP,
         ${updatePlaceholders}
     WHERE review_commercial_id = $${columns.length + 2}`,
    [reviewed_by, ...values, existing[0].review_commercial_id]
  );

  return existing[0].review_commercial_id;
}

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const employeeId = parseInt(searchParams.get("employee_id") || "0");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const search = searchParams.get("search") || "";
    const reviewStatus = searchParams.get("reviewStatus") || "";

    // Check if employee_id is provided
    if (!employeeId) {
      return NextResponse.json(
        { success: false, message: "Employee ID is required" },
        { status: 400 }
      );
    }

    // Verify employee and check department access
    // HR (department_id = 2), Marketing (department_id = 3), Top Management (department_id = 5 or 6), and Associate Directors in Application can access
    // Business Head and Sales Manager should use approvals page
    const employeeResult = await pool.query(
      `SELECT e.employee_designation, e.department_id, d.department_name
       FROM crm_employee e
       LEFT JOIN crm_department d ON e.department_id = d.department_id
       WHERE e.employee_id = $1
       AND (e.employee_date_of_reliving IS NULL OR e.employee_date_of_reliving > CURRENT_DATE)`,
      [employeeId]
    );
    const employeeRows = employeeResult.rows;

    if (employeeRows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Employee not found" },
        { status: 404 }
      );
    }

    const designation = employeeRows[0]?.employee_designation || '';
    const departmentId = Number(employeeRows[0]?.department_id);
    const departmentName = (employeeRows[0]?.department_name || '').toLowerCase().trim();
    const normalizedDesignation = designation.toLowerCase().trim();
    
    // Allow Business Head in Marketing to access review page
    const isBusinessHeadInMarketing = (departmentId === 3 || departmentName.includes('marketing')) && 
                                     (normalizedDesignation === 'business head' || normalizedDesignation.includes('business head'));
    
    // Block Sales Manager from review page (they should use approvals page)
    // But allow Business Head in Marketing
    if ((normalizedDesignation === 'sales manager' || normalizedDesignation.includes('sales manager')) && !isBusinessHeadInMarketing) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Sales Manager cannot access review page. Please use the approvals page." },
        { status: 403 }
      );
    }
    
    // Block Business Head from other departments (not Marketing) - they should use approvals
    if ((normalizedDesignation === 'business head' || normalizedDesignation.includes('business head')) && !isBusinessHeadInMarketing) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Business Head from non-Marketing departments cannot access review page. Please use the approvals page." },
        { status: 403 }
      );
    }
    
    // Check if Associate Director in Application department
    const isAssociateDirector = departmentName.toLowerCase() === 'application' && 
                                 designation.toLowerCase() === 'associate director';
    
    // Check Top Management by ID (5 or 6) or by name (more reliable)
    const isTopManagement = departmentId === 5 || departmentId === 6 || departmentName.toLowerCase().includes('top management');
    
    // Check for R&D, Software Development, and Application departments
    const isRD = departmentId === 4 || departmentName.includes('r&d') || departmentName.includes('research');
    const isSoftwareDev = departmentId === 1 || departmentName.includes('software development');
    const isApplication = departmentName.toLowerCase() === 'application';
    const isMarketing = departmentId === 3 || departmentName.includes('marketing');
    const isHR = departmentId === 2 || departmentName.includes('hr') || departmentName.includes('human resource');
    
    // Allow HR (2), Marketing (3), Application department, Top Management (5 or 6)
    // Technical review: Marketing, Application, HR, Top Management, or order creator
    // Commercial review: Marketing, HR, Associate Directors in Application, Top Management, or order creator
    // Also allow access if employee has created any orders (they can review their own orders)
    const isAuthorized = isHR || // HR
                        isMarketing || // Marketing
                        isApplication || // Application department
                        isTopManagement || // Top Management
                        isAssociateDirector; // Associate Director in Application
    
    // Check if employee has created any orders (order creators can review their own orders)
    const orderCreatorCheck = await pool.query(
      `SELECT COUNT(*) as order_count FROM crm_customerorder WHERE customerorder_created_by = $1`,
      [employeeId]
    );
    const hasCreatedOrders = orderCreatorCheck.rows[0]?.order_count > 0;
    
    if (!isAuthorized && !hasCreatedOrders) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Only HR, Marketing, Application department, Top Management, Associate Directors in Application, or order creators can access review page." },
        { status: 403 }
      );
    }

    const offset = (page - 1) * limit;

    // Build WHERE clause
    let whereConditions = ["co.customerorder_status = 'pending'"];
    let queryParams: any[] = [];

    if (search) {
      whereConditions.push(`(
        co.customerorder_num LIKE $1 OR
        c.customer_name LIKE $2 OR
        c.customer_short_name LIKE $3 OR
        o.organization_company_name LIKE $4
      )`);
      const searchPattern = `%${search}%`;
      queryParams.push(searchPattern, searchPattern, searchPattern, searchPattern);
    }

    // For now, show all pending orders. Later we can filter by review status
    // when review tracking fields are added to the database
    const whereClause = whereConditions.length > 0
      ? `WHERE ${whereConditions.join(" AND ")}`
      : "";

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM crm_customerorder co
      LEFT JOIN crm_customer c ON co.customer_id = c.customer_id
      LEFT JOIN crm_organization_info o ON co.organization_id = o.organization_id
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = countResult.rows[0]?.total || 0;

    // Get paginated data with review status
    // Note: Review status fields would need to be added to the database schema
    // For now, we'll return orders that can be reviewed
    const dataQuery = `
      SELECT
        co.customerorder_id,
        co.customerorder_num,
        co.customerorder_date,
        co.customerorder_expected_delivery_date,
        co.customerorder_subtotal,
        co.customerorder_total_gst,
        co.customerorder_grand_total,
        co.customerorder_status,
        co.proposal_id,
        co.enquiry_id,
        c.customer_name,
        c.customer_short_name,
        c.customer_contact_person,
        b.branch_short_name as branch_name,
        co.customerorder_created_on,
        co.customerorder_created_by,
        e.employee_first_name,
        e.employee_last_name,
        (SELECT COUNT(*) FROM crm_customerorder_products cop
         WHERE cop.customerorder_id = co.customerorder_id) as product_count,
        -- Review status from tracking table
        COALESCE((SELECT CASE WHEN review_status IN ('submitted', 'approved') THEN 1 ELSE 0 END FROM crm_customerorder_reviews
          WHERE customerorder_id = co.customerorder_id AND review_type = 'technical' LIMIT 1), 0) as technical_review_approved,
        COALESCE((SELECT CASE WHEN review_status IN ('submitted', 'approved') THEN 1 ELSE 0 END FROM crm_customerorder_reviews
          WHERE customerorder_id = co.customerorder_id AND review_type = 'commercial' LIMIT 1), 0) as commercial_review_approved,
        (SELECT review_submitted_on FROM crm_customerorder_reviews
          WHERE customerorder_id = co.customerorder_id AND review_type = 'technical' LIMIT 1) as technical_review_date,
        (SELECT review_submitted_on FROM crm_customerorder_reviews
          WHERE customerorder_id = co.customerorder_id AND review_type = 'commercial' LIMIT 1) as commercial_review_date,
        (SELECT review_submitted_by FROM crm_customerorder_reviews
          WHERE customerorder_id = co.customerorder_id AND review_type = 'technical' LIMIT 1) as technical_review_by,
        (SELECT review_submitted_by FROM crm_customerorder_reviews
          WHERE customerorder_id = co.customerorder_id AND review_type = 'commercial' LIMIT 1) as commercial_review_by,
        (SELECT review_submitted_on FROM crm_customerorder_reviews
          WHERE customerorder_id = co.customerorder_id AND review_type = 'sales_hod_approval' LIMIT 1) as sales_hod_approval_date,
        (SELECT review_submitted_by FROM crm_customerorder_reviews
          WHERE customerorder_id = co.customerorder_id AND review_type = 'sales_hod_approval' LIMIT 1) as sales_hod_approval_by
      FROM crm_customerorder co
      LEFT JOIN crm_customer c ON co.customer_id = c.customer_id
      LEFT JOIN crm_organization_info o ON co.organization_id = o.organization_id
      LEFT JOIN crm_branch b ON co.branch_id = b.branch_id
      LEFT JOIN crm_employee e ON co.customerorder_created_by = e.employee_id
      ${whereClause}
      ORDER BY co.customerorder_created_on DESC
      LIMIT $1 OFFSET $2
    `;

    const dataResult = await pool.query(dataQuery, [...queryParams, limit, offset]);
    const data = dataResult.rows;

    return NextResponse.json({
      success: true,
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    console.error("Error fetching customer orders for review:", error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}

// POST - Approve/reject order reviews
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      customerorder_id,
      review_type, // 'technical', 'commercial', or 'sales_hod_approval'
      action, // 'approve' or 'reject'
      comments,
      reviewed_by,
      technical_checklist,
      commercial_checklist,
    } = body;

    if (!customerorder_id || !review_type || !action || !reviewed_by) {
      return NextResponse.json(
        { success: false, message: "Missing required fields" },
        { status: 400 }
      );
    }

    // Verify reviewer - allow Business Head in Marketing to submit reviews
    const reviewerResult = await pool.query(
      `SELECT e.employee_designation, e.department_id, d.department_name
       FROM crm_employee e
       LEFT JOIN crm_department d ON e.department_id = d.department_id
       WHERE e.employee_id = $1
       AND (e.employee_date_of_reliving IS NULL OR e.employee_date_of_reliving > CURRENT_DATE)`,
      [reviewed_by]
    );
    const reviewerRows = reviewerResult.rows;

    if (reviewerRows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Reviewer not found" },
        { status: 404 }
      );
    }

    const reviewerDesignation = reviewerRows[0]?.employee_designation || '';
    const reviewerDeptId = reviewerRows[0]?.department_id ? Number(reviewerRows[0].department_id)  : null;
    const reviewerDeptName = (reviewerRows[0]?.department_name || '').toLowerCase().trim();
    const normalizedReviewerDesignation = reviewerDesignation.toLowerCase().trim();
    
    // Allow Business Head in Marketing to submit reviews
    const isBusinessHeadInMarketing = (reviewerDeptId === 3 || reviewerDeptName.includes('marketing')) && 
                                     (normalizedReviewerDesignation === 'business head' || normalizedReviewerDesignation.includes('business head'));
    
    // Block Sales Manager from submitting reviews (they should use approvals page)
    // But allow Business Head in Marketing
    if ((normalizedReviewerDesignation === 'sales manager' || normalizedReviewerDesignation.includes('sales manager')) && !isBusinessHeadInMarketing) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Sales Manager cannot submit reviews. Please use the approvals page." },
        { status: 403 }
      );
    }
    
    // Block Business Head from other departments (not Marketing) - they should use approvals
    if ((normalizedReviewerDesignation === 'business head' || normalizedReviewerDesignation.includes('business head')) && !isBusinessHeadInMarketing) {
      return NextResponse.json(
        { success: false, message: "Unauthorized: Business Head from non-Marketing departments cannot submit reviews. Please use the approvals page." },
        { status: 403 }
      );
    }

    // Note: This would require adding review tracking columns to crm_customerorder table
    // For now, we'll update the status based on approvals
   
    // Check current order status and get order creator
    const orderResult = await pool.query(
      `SELECT customerorder_status, customerorder_created_by FROM crm_customerorder WHERE customerorder_id = $1`,
      [customerorder_id]
    );
    const orderRows = orderResult.rows;

    if (orderRows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Order not found" },
        { status: 404 }
      );
    }

    const orderCreatedBy = orderRows[0]?.customerorder_created_by ? Number(orderRows[0].customerorder_created_by) : null;
    const isOrderCreator = orderCreatedBy === reviewed_by;

    // Check if reviewer has access to submit the review type
    // Technical review: Marketing, Application, HR, Top Management, or order creator
    // Commercial review: Marketing, HR, Associate Director in Application, Top Management, or order creator
    const isMarketing = reviewerDeptId === 3 || reviewerDeptName.includes('marketing');
    const isHR = reviewerDeptId === 2 || reviewerDeptName.includes('hr') || reviewerDeptName.includes('human resource');
    const isApplicationDept = reviewerDeptName.toLowerCase() === 'application';
    const isAssociateDirector = isApplicationDept && 
                               (normalizedReviewerDesignation === 'associate director' || normalizedReviewerDesignation.includes('associate director'));
    const isTopManagement = reviewerDeptId === 5 || reviewerDeptId === 6 || reviewerDeptName.includes('top management');
    const isRD = reviewerDeptId === 4 || reviewerDeptName.includes('r&d') || reviewerDeptName.includes('research');
    const isSoftwareDev = reviewerDeptId === 1 || reviewerDeptName.includes('software development');

    // Check authorization for technical review
    if (review_type === "technical") {
      const canSubmitTechnical = isMarketing || isApplicationDept || isHR || isTopManagement || isOrderCreator;
      if (!canSubmitTechnical) {
        return NextResponse.json(
          { success: false, message: "Unauthorized: Only Marketing, Application, HR departments, Top Management, or the order creator can submit technical reviews." },
          { status: 403 }
        );
      }
    }

    // Check authorization for commercial review
    if (review_type === "commercial") {
      const canSubmitCommercial = (!isRD && !isSoftwareDev) && (
        isHR || isMarketing || isTopManagement || isAssociateDirector || isOrderCreator
      );
      if (!canSubmitCommercial) {
        return NextResponse.json(
          { success: false, message: "Unauthorized: Only Marketing, HR departments, Associate Directors in Application, Top Management, or the order creator can submit commercial reviews." },
          { status: 403 }
        );
      }
    }

    // Update status based on review type and action
    let updateQuery = "";
    let updateParams: any[] = [];

    if (review_type === "sales_hod_approval" && action === "approve") {
      // When sales HOD approves, move order to closed
      updateQuery = `
        UPDATE crm_customerorder
        SET customerorder_status = 'closed',
            customerorder_modified_on = CURRENT_TIMESTAMP,
            customerorder_modified_by = $1
        WHERE customerorder_id = $2
      `;
      updateParams = [reviewed_by, customerorder_id];
    } else {
      // For technical and commercial reviews, track the submission
      // Get order number for notification
      const orderInfoResult = await pool.query(
        `SELECT customerorder_num FROM crm_customerorder WHERE customerorder_id = $1`,
        [customerorder_id]
      );
      const orderNum = orderInfoResult.rows[0]?.customerorder_num || '';

      if (review_type === "technical") {
        await saveTechnicalChecklist(customerorder_id, reviewed_by, technical_checklist);
      }

      if (review_type === "commercial") {
        await saveCommercialChecklist(customerorder_id, reviewed_by, commercial_checklist);
      }

      // Insert or update the review submission (PostgreSQL ON CONFLICT)
      await pool.query(
        `INSERT INTO crm_customerorder_reviews (customerorder_id, review_type, review_status, review_submitted_by, review_submitted_on)
         VALUES ($1, $2, 'submitted', $3, CURRENT_TIMESTAMP)
         ON CONFLICT (customerorder_id, review_type) 
         DO UPDATE SET review_status = 'submitted', review_submitted_on = CURRENT_TIMESTAMP, review_submitted_by = $3`,
        [customerorder_id, review_type, reviewed_by]
      );

      // Send notifications to Business Head/Sales Manager
      await notifyApprovers(customerorder_id, orderNum, review_type);

      return NextResponse.json({
        success: true,
        message: `${review_type} review ${action}d successfully`,
      });
    }

    await pool.query(updateQuery, updateParams);

    return NextResponse.json({
      success: true,
      message: `${review_type} review ${action}d successfully`,
    });
  } catch (error: any) {
    console.error("Error processing review:", error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}