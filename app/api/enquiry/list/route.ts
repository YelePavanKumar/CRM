//app/api/enquiry/list/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db'; // Adjust path as needed

import { ensureEnquiryAccess } from '../_utils/access';

type LeadRow = {
  enquiry_number: string;           // was crm_enquiry_number
  enquiry_id: number;               // was crm_enquiry_id
  enquiry_name: string;             // was crm_opportunity_name
  enquiry_contact_name?: string;    // was crm_contact_name
  enquiry_type?: string;            // was crm_type
  enquiry_source?: string;          // was crm_lead_source
  enquiry_assigned_to?: number;     // was crm_assigned_to
  assigned_to_name?: string;
  enquiry_campaign_source?: string; // was crm_campaign_source
  enquiry_weighted_revenue?: number; // was crm_weighted_revenue
  enquiry_organization_name?: string; // was crm_organization_name
  customer_name?: string;           // customer name from crm_customer
  enquiry_amount?: number;          // was crm_amount
  enquiry_expected_close_date?: string; // was crm_expected_close_date
  enquiry_next_step?: string;       // was crm_next_step
  enquiry_sales_stage?: string;     // was crm_sales_stage
  enquiry_probability?: number;     // was crm_probability
  enquiry_description?: string;     // was crm_description
  branch_short_name?: string;
  products?: string;
  attachments?: string;
  comments?: string;
  has_proposal?: number;            // 1 if proposal exists, 0 otherwise
};

const mapLeadRow = (row: LeadRow) => ({
  enquiryNumber: row.enquiry_number,        // was crm_enquiry_number
  enquiryId: row.enquiry_id,               // was crm_enquiry_id  
  opportunityName: row.enquiry_name,        // was crm_opportunity_name
  contactName: row.enquiry_contact_name,    // was crm_contact_name
  type: row.enquiry_type,                  // was crm_type
  leadSource: row.enquiry_source,          // was crm_lead_source
  assignedToId: row.enquiry_assigned_to,   // was crm_assigned_to
  assignedToName: row.assigned_to_name,
  campaignSource: row.enquiry_campaign_source, // was crm_campaign_source
  weightedRevenue: row.enquiry_weighted_revenue, // was crm_weighted_revenue
  organizationName: row.customer_name || row.enquiry_organization_name, // Use customer_name if available, fallback to organization_name
  amount: row.enquiry_amount,              // was crm_amount
  expectedCloseDate: row.enquiry_expected_close_date, // was crm_expected_close_date
  nextStep: row.enquiry_next_step,         // was crm_next_step
  salesStage: row.enquiry_sales_stage,     // was crm_sales_stage
  probability: row.enquiry_probability,    // was crm_probability
  description: row.enquiry_description,    // was crm_description
  products: row.products,
  attachments: row.attachments,
  comments: row.comments,
  branchName: row.branch_short_name,
  hasProposal: row.has_proposal === 1,     // Convert to boolean

});

export async function GET(request: NextRequest) {
  try {
    const access = await ensureEnquiryAccess();
    if (!access.allowed) {
      return access.response;
    }

    // Build query with conditional filtering based on role
    let query = `
  SELECT
    e.enquiry_number,
    e.enquiry_id,
    e.enquiry_name,
    e.enquiry_contact_name,
    e.enquiry_type,
    e.enquiry_source,
    e.enquiry_assigned_to,
    emp.employee_first_name || ' ' || emp.employee_last_name AS assigned_to_name,
    e.enquiry_campaign_source,
    e.enquiry_weighted_revenue,
    e.enquiry_organization_name,
    COALESCE(cust.customer_name, e.enquiry_organization_name) AS customer_name,
    e.enquiry_amount,
    TO_CHAR(e.enquiry_expected_close_date, 'YYYY-MM-DD') AS enquiry_expected_close_date,
    e.enquiry_next_step,
    e.enquiry_sales_stage,
    e.enquiry_probability,
    e.enquiry_description,
    b.branch_short_name,
    STRING_AGG(DISTINCT p.product_name, ' || ') AS products,
    STRING_AGG(DISTINCT a.enquiry_attachment_file_name, ' || ') AS attachments,
    STRING_AGG(DISTINCT c.enquiry_comment_text, '; ') AS comments,
    CASE WHEN EXISTS(SELECT 1 FROM crm_proposals WHERE enquiry_id = e.enquiry_id) THEN 1 ELSE 0 END AS has_proposal
  FROM crm_enquiry e
  LEFT JOIN crm_employee emp ON e.enquiry_assigned_to = emp.employee_id
  LEFT JOIN crm_branch b ON e.enquiry_branch_id = b.branch_id
  LEFT JOIN crm_customer cust ON e.enquiry_customer_id = cust.customer_id
  LEFT JOIN crm_enquiry_product ep ON e.enquiry_id = ep.enquiry_id
  LEFT JOIN crm_product p ON ep.product_id = p.product_id
  LEFT JOIN crm_enquiry_attachment a ON e.enquiry_id = a.enquiry_id
  LEFT JOIN crm_enquiry_comment c ON e.enquiry_id = c.enquiry_id
`;

    // If employee cannot see all enquiries, filter to show:
    // 1. Enquiries assigned to them
    // 2. Enquiries created by them
    if (!access.canSeeAll) {
      query += ` WHERE (e.enquiry_assigned_to = ${access.employeeId} OR e.enquiry_created_by = ${access.employeeId})`;
    }

    query += `
  GROUP BY e.enquiry_id, e.enquiry_number, e.enquiry_name, e.enquiry_contact_name, e.enquiry_type, 
           e.enquiry_source, e.enquiry_assigned_to, emp.employee_first_name, emp.employee_last_name,
           e.enquiry_campaign_source, e.enquiry_weighted_revenue, e.enquiry_organization_name,
           cust.customer_name, e.enquiry_amount, e.enquiry_expected_close_date, e.enquiry_next_step,
           e.enquiry_sales_stage, e.enquiry_probability, e.enquiry_description, b.branch_short_name
  ORDER BY e.enquiry_id ASC
`;

    const result = await pool.query<LeadRow>(query);

    const leads = result.rows.map(mapLeadRow);
    return NextResponse.json(leads);
  } catch (error) {
    console.error('Error fetching leads:', error);
    return NextResponse.json({ error: 'Error fetching leads' }, { status: 500 });
  }
}
