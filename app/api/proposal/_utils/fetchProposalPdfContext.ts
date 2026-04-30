import type { PoolClient } from 'pg';

export interface ProposalPdfCreatorInfo {
  name: string;
  designation: string;
  digital_signature_path: string | null;
  email: string;
  mobile: string;
}

export interface ProposalPdfCompanyInfo {
  organization_company_name: string;
  branch_short_name: string;
  branch_address_line1: string;
  branch_address_line2: string;
  branch_city: string;
  branch_state: string;
  branch_postal_code: string;
  branch_country: string;
  branch_phone: string;
  branch_email: string;
  branch_gst_number: string;
  website: string;
}

const PROPOSAL_PDF_QUERY = `
      SELECT 
        p.proposal_id,
        p.enquiry_id,
        p.organization_id,
        p.proposal_customer_id,
        p.proposal_branch_id,
        p.proposal_num,
        p.proposal_date,
        p.proposal_validity_date,
        p.proposal_organization_name,
        p.proposal_contact_name,
        p.proposal_delivery_terms,
        p.proposal_payment_terms,
        p.proposal_remarks,
        p.proposal_authority,
        p.proposal_salutation,
        p.proposal_total_value,
        p.proposal_subtotal,
        p.proposal_tax_rate,
        p.proposal_tax_amount,
        p.proposal_grand_total,
        p.proposal_validity_period,
        p.proposal_validity_of_quotation,
        p.proposal_rights,
        p.proposal_licensing,
        p.proposal_order_cancellation,
        p.proposal_techfluent_support,
        p.proposal_payment_mode,
        p.proposal_installation,
        p.proposal_warranty,
        p.proposal_cancellation_policy,
        p.proposal_status,
        p.proposal_sent_to_customer,
        p.proposal_sent_at,
        p.proposal_created_on,
        p.proposal_modified_on,
        p.proposal_created_by,
        p.proposal_modified_by,
        c.customer_mail_id,
        c.customer_name,
        c.customer_contact_person,
        c.customer_contact_number,
        c.customer_address,
        c.customer_pin_code,
        c.customer_country,
        e.enquiry_name,
        e.enquiry_organization_name,
        o.organization_company_name,
        b.branch_short_name,
        b.branch_address_line1,
        b.branch_address_line2,
        b.branch_city,
        b.branch_state,
        b.branch_postal_code,
        b.branch_country,
        b.branch_phone,
        b.branch_email,
        b.branch_gst_number,
        creator.employee_first_name AS creator_first_name,
        creator.employee_last_name AS creator_last_name,
        creator.employee_designation AS creator_designation,
        creator.employee_digital_signature AS creator_digital_signature,
        creator.employee_email AS creator_email,
        creator.employee_contact_number AS creator_contact_number
      FROM crm_proposals p
      LEFT JOIN crm_customer c ON p.proposal_customer_id = c.customer_id
      LEFT JOIN crm_enquiry e ON p.enquiry_id = e.enquiry_id
      LEFT JOIN crm_organization_info o ON p.organization_id = o.organization_id
      LEFT JOIN crm_branch b ON p.proposal_branch_id = b.branch_id
      LEFT JOIN crm_employee creator ON p.proposal_created_by = creator.employee_id
      WHERE p.proposal_id = $1;
    `;

const PRODUCTS_QUERY = `
      SELECT 
        pp.*,
        p.product_name,
        p.product_code,
        p.product_short_name,
        p.product_type,
        p.product_model_number,
        p.product_description,
        p.product_uom
      FROM crm_proposal_products pp
      LEFT JOIN crm_product p ON pp.product_id = p.product_id
      WHERE pp.proposal_id = $1`;

/**
 * Loads proposal row, line items, and derived company/creator info used by the quotation PDF.
 */
export async function fetchProposalPdfContext(client: PoolClient, proposalId: number) {
  const proposalResult = await client.query(PROPOSAL_PDF_QUERY, [proposalId]);
  if (proposalResult.rows.length === 0) {
    return null;
  }

  const proposal = proposalResult.rows[0] as Record<string, unknown>;

  const productResult = await client.query(PRODUCTS_QUERY, [proposalId]);
  const products = productResult.rows;

  const companyInfo: ProposalPdfCompanyInfo = {
    organization_company_name:
      (proposal.organization_company_name as string) || 'TECHFLUENT SOLUTIONS PRIVATE LIMITED',
    branch_short_name: (proposal.branch_short_name as string) || 'Head Office',
    branch_address_line1:
      (proposal.branch_address_line1 as string) || '12-1-2/3, 2nd Floor, Srinivasa Colony',
    branch_address_line2:
      (proposal.branch_address_line2 as string) || 'Opp: PMR Convention, Nagole - Bandlaguda Main Road',
    branch_city: (proposal.branch_city as string) || 'Hyderabad',
    branch_state: (proposal.branch_state as string) || 'Telangana',
    branch_postal_code: (proposal.branch_postal_code as string) || '500068',
    branch_country: (proposal.branch_country as string) || 'India',
    branch_phone: (proposal.branch_phone as string) || '040-24228229',
    branch_email: (proposal.branch_email as string) || 'sales@techfluent.in',
    branch_gst_number: (proposal.branch_gst_number as string) || '',
    website: 'www.techfluent.in',
  };

  const creatorInfo: ProposalPdfCreatorInfo = {
    name:
      [proposal.creator_first_name, proposal.creator_last_name].filter(Boolean).join(' ').trim() ||
      'Authorized Signatory',
    designation: (proposal.creator_designation as string) || '',
    digital_signature_path: (proposal.creator_digital_signature as string) || null,
    email: (proposal.creator_email as string) || '',
    mobile: (proposal.creator_contact_number as string) || '',
  };

  return { proposal, products, companyInfo, creatorInfo };
}
