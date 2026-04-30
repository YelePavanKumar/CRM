// app/api/proposal/list/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { checkProposalAuthorization } from '../_utils/auth';

interface ProposalListItem {
  proposal_id: number;
  proposal_num: string;
  proposal_date: string;
  proposal_validity_date: string;
  proposal_organization_name: string;
  proposal_contact_name: string;
  customer_name: string;
  proposal_grand_total: number;
  proposal_status:
    | 'draft'
    | 'pending_ceo_approval'
    | 'ceo_approved'
    | 'sent'
    | 'accepted'
    | 'rejected'
    | 'expired';
  proposal_sent_to_customer: boolean;
  proposal_sent_at: string | null;
  proposal_created_on: string;
  enquiry_number: string;
  products_count: number;
  attachments_count: number;
  product_names: string[];
}

export async function GET(request: NextRequest) {
  // Check authorization - only Marketing and Top Management can list proposals
  const authCheck = await checkProposalAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      { 
        success: false,
        error: authCheck.error || 'Unauthorized access',
        data: [],
        pagination: {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0,
          hasNext: false,
          hasPrev: false
        },
        summary: {
          all: 0,
          draft: 0,
          pending_ceo_approval: 0,
          ceo_approved: 0,
          sent: 0,
          accepted: 0,
          rejected: 0,
          expired: 0
        },
        filters: {
          search: '',
          status: '',
          sortBy: 'proposal_created_on',
          sortOrder: 'desc'
        }
      },
      { status: 403 }
    );
  }

  try {
    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || '';
    const sortBy = searchParams.get('sortBy') || 'proposal_created_on';
    const sortOrder = searchParams.get('sortOrder') || 'desc';

    const offset = (page - 1) * limit;

    // Build WHERE clause and parameters
    let whereClause = '';
    let queryParams: any[] = [];
    let paramIndex = 1;
    const conditions: string[] = [];

    if (search.trim()) {
      conditions.push(`(
        p.proposal_num LIKE $${paramIndex} OR 
        p.proposal_organization_name LIKE $${paramIndex + 1} OR 
        p.proposal_contact_name LIKE $${paramIndex + 2} OR
        c.customer_name LIKE $${paramIndex + 3}
      )`);
      const searchTerm = `%${search.trim()}%`;
      queryParams.push(searchTerm, searchTerm, searchTerm, searchTerm);
      paramIndex += 4;
    }

    if (status && status !== 'all') {
      conditions.push(`p.proposal_status = $${paramIndex}`);
      queryParams.push(status);
      paramIndex++;
    }

    if (conditions.length > 0) {
      whereClause = `WHERE ${conditions.join(' AND ')}`;
    }

    // Validate sortBy parameter and add table prefix
    const validSortColumns = [
      'proposal_num', 'proposal_date', 'proposal_validity_date', 
      'proposal_organization_name', 'proposal_grand_total', 
      'proposal_status', 'proposal_created_on', 'customer_name'
    ];
    // Handle customer_name specially since it comes from joined table
    let safeSortBy: string;
    if (sortBy === 'customer_name') {
      safeSortBy = 'c.customer_name';
    } else if (validSortColumns.includes(sortBy)) {
      safeSortBy = `p.${sortBy}`;
    } else {
      safeSortBy = 'p.proposal_created_on';
    }
    const safeSortOrder = sortOrder.toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    // Modified query with LEFT JOINs to get counts and customer name
    const mainQuery = `
      SELECT 
  p.proposal_id,
  p.proposal_num,
  TO_CHAR(p.proposal_date, 'YYYY-MM-DD') as proposal_date,
  TO_CHAR(p.proposal_validity_date, 'YYYY-MM-DD') as proposal_validity_date,
  p.proposal_organization_name,
  p.proposal_contact_name,
  COALESCE(c.customer_name, p.proposal_organization_name, '') as customer_name,
  p.proposal_grand_total,
  p.proposal_status,
  p.proposal_sent_to_customer,
  p.proposal_sent_at,
  p.proposal_created_on,
  e.enquiry_number,
  COALESCE(product_counts.products_count, 0) as products_count,
  COALESCE(attachment_counts.attachments_count, 0) as attachments_count
FROM crm_proposals p
LEFT JOIN crm_enquiry e ON p.enquiry_id = e.enquiry_id
LEFT JOIN crm_customer c ON p.proposal_customer_id = c.customer_id
LEFT JOIN (
  SELECT proposal_id, COUNT(*) as products_count
  FROM crm_proposal_products
  GROUP BY proposal_id
) product_counts ON p.proposal_id = product_counts.proposal_id
LEFT JOIN (
  SELECT proposal_id, COUNT(*) as attachments_count
  FROM crm_proposal_attachments
  GROUP BY proposal_id
) attachment_counts ON p.proposal_id = attachment_counts.proposal_id
${whereClause}
ORDER BY ${safeSortBy} ${safeSortOrder}
LIMIT ${limit} OFFSET ${offset}
    `;

    console.log('Executing query:', mainQuery);
    console.log('With parameters:', queryParams);

    const result = await pool.query(mainQuery, queryParams);
    const rows = result.rows;

    // Get product names for each proposal
    const proposalIds = result.rows.map(row => row.proposal_id);
    let productNamesMap: Record<number, string[]> = {};
    
    if (proposalIds.length > 0) {
      const placeholders = proposalIds.map((_, i) => `$${i + 1}`).join(',');
      const productNamesQuery = `
        SELECT pp.proposal_id, p.product_name
        FROM crm_proposal_products pp
        JOIN crm_product p ON pp.product_id = p.product_id
        WHERE pp.proposal_id IN (${placeholders})
        ORDER BY pp.proposal_id, p.product_name
      `;
      
      const productResult = await pool.query(productNamesQuery, proposalIds);
      
      // Group product names by proposal_id
      productResult.rows.forEach(row => {
        if (!productNamesMap[row.proposal_id]) {
          productNamesMap[row.proposal_id] = [];
        }
        productNamesMap[row.proposal_id].push(row.product_name);
      });
    }

    // Count query for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM crm_proposals p
      LEFT JOIN crm_customer c ON p.proposal_customer_id = c.customer_id
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0].total);

    // Get status summary
    let statusQuery = 'SELECT proposal_status, COUNT(*) as count FROM crm_proposals p';
    let statusParams: any[] = [];
    let statusParamIndex = 1;
    
    if (search.trim()) {
      statusQuery += ` LEFT JOIN crm_customer c ON p.proposal_customer_id = c.customer_id WHERE (
        p.proposal_num LIKE $${statusParamIndex} OR 
        p.proposal_organization_name LIKE $${statusParamIndex + 1} OR 
        p.proposal_contact_name LIKE $${statusParamIndex + 2} OR
        c.customer_name LIKE $${statusParamIndex + 3}
      )`;
      const searchTerm = `%${search.trim()}%`;
      statusParams = [searchTerm, searchTerm, searchTerm, searchTerm];
    }
    
    statusQuery += ' GROUP BY proposal_status';

    const statusResult = await pool.query(statusQuery, statusParams);
    const statusRows = statusResult.rows;

    const proposals: ProposalListItem[] = result.rows.map(row => ({
      proposal_id: row.proposal_id,
      proposal_num: row.proposal_num,
      proposal_date: row.proposal_date,
      proposal_validity_date: row.proposal_validity_date,
      proposal_organization_name: row.proposal_organization_name || '',
      proposal_contact_name: row.proposal_contact_name || '',
      customer_name: row.customer_name || '',
      proposal_grand_total: parseFloat(row.proposal_grand_total || '0'),
      proposal_status: row.proposal_status,
      proposal_sent_to_customer: Boolean(row.proposal_sent_to_customer),
      proposal_sent_at: row.proposal_sent_at,
      proposal_created_on: row.proposal_created_on,
      enquiry_number: row.enquiry_number || '',

      products_count: parseInt(row.products_count || '0'), // Now using actual count
      attachments_count: parseInt(row.attachments_count || '0'), // Now using actual count
      product_names: productNamesMap[row.proposal_id] || []
    }));

    // Build status summary object
    const statusSummary = statusRows.reduce((acc: any, row: any) => {
      acc[row.proposal_status] = parseInt(row.count);
      return acc;
    }, {});

    // Add total count and ensure all statuses are present
    statusSummary.all = total;
    statusSummary.draft = statusSummary.draft || 0;
    statusSummary.pending_ceo_approval = statusSummary.pending_ceo_approval || 0;
    statusSummary.ceo_approved = statusSummary.ceo_approved || 0;
    statusSummary.sent = statusSummary.sent || 0;
    statusSummary.accepted = statusSummary.accepted || 0;
    statusSummary.rejected = statusSummary.rejected || 0;
    statusSummary.expired = statusSummary.expired || 0;

    const response = {
      success: true,
      data: proposals,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1
      },
      summary: statusSummary,
      filters: {
        search,
        status,
        sortBy: safeSortBy.replace('p.', '').replace('c.', ''), // Remove prefix for response
        sortOrder: safeSortOrder
      }
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Error fetching proposals:', error);
    
    // Check if it's a table not found error
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    if (errorMessage.includes("does not exist") || errorMessage.includes('relation')) {
      return NextResponse.json({
        success: false,
        error: 'Table not found. Please ensure the database schema is properly set up. The table "crm_proposals" may need to be created.',
        details: errorMessage
      }, { status: 500 });
    }

    return NextResponse.json({
      success: false,
      error: 'Failed to fetch proposals',
      details: errorMessage
    }, { status: 500 });
  }
}

// DELETE endpoint
export async function DELETE(request: NextRequest) {
  // Check authorization - only Marketing and Top Management can delete proposals
  const authCheck = await checkProposalAuthorization();
  if (!authCheck.authorized) {
    return NextResponse.json(
      {
        success: false,
        error: authCheck.error || 'Unauthorized access'
      },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const proposalId = searchParams.get('id');

    if (!proposalId) {
      return NextResponse.json({
        success: false,
        error: 'Proposal ID is required'
      }, { status: 400 });
    }

    // Check if proposal exists and get its status
    const existingResult = await pool.query(
      'SELECT proposal_id, proposal_status FROM crm_proposals WHERE proposal_id = $1',
      [proposalId]
    );

    if (existingResult.rows.length === 0) {
      return NextResponse.json({
        success: false,
        error: 'Proposal not found'
      }, { status: 404 });
    }

    const proposal = existingResult.rows[0];

    if (proposal.proposal_status !== 'draft' && proposal.proposal_status !== 'pending_ceo_approval') {
      return NextResponse.json({
        success: false,
        error: 'Only proposals that are draft or pending CEO approval can be deleted'
      }, { status: 400 });
    }

    // Delete proposal (CASCADE will handle related records)
    await pool.query(
      'DELETE FROM crm_proposals WHERE proposal_id = $1',
      [proposalId]
    );

    return NextResponse.json({
      success: true,
      message: 'Proposal deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting proposal:', error);

    return NextResponse.json({
      success: false,
      error: 'Failed to delete proposal',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}