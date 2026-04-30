// app/api/customerorder/compare/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';


export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  

  try {
    const { id } = await params;
    const orderID = parseInt(id);

    if (isNaN(orderID)) {
      return NextResponse.json(
        { error: 'Invalid order ID' },
        { status: 400 }
      );
    }

    // Get customer order with proposal_id
    const orderResult = await pool.query(
      `SELECT 
        co.*,
        org.organization_company_name,
        cust.customer_name,
        cust.customer_mail_id as customer_email,
        br.branch_short_name
      FROM crm_customerorder co
      LEFT JOIN crm_organization_info org ON co.organization_id = org.organization_id
      LEFT JOIN crm_customer cust ON co.customer_id = cust.customer_id
      LEFT JOIN crm_branch br ON co.branch_id = br.branch_id
      WHERE co.customerorder_id = $1`,
      [orderID]
    );

    if (orderResult.rows.length === 0) {
      return NextResponse.json(
        { error: 'Order not found' },
        { status: 404 }
      );
    }

    const order = orderResult.rows[0];
    const proposalId = order.proposal_id;

    if (!proposalId) {
      return NextResponse.json(
        { error: 'No proposal associated with this order' },
        { status: 404 }
      );
    }

    // Get proposal details
    const proposalResult = await pool.query(
      `SELECT 
        p.*,
        e.enquiry_name,
        o.organization_company_name
      FROM crm_proposals p
      LEFT JOIN crm_enquiry e ON p.enquiry_id = e.enquiry_id
      LEFT JOIN crm_organization_info o ON p.organization_id = o.organization_id
      WHERE p.proposal_id = $1`,
      [proposalId]
    );

    if (proposalResult.rows.length === 0) {
      return NextResponse.json(
        { error: 'Proposal not found' },
        { status: 404 }
      );
    }

    const proposal = proposalResult.rows[0];

    // Get customer order products
    const orderProductsResult = await pool.query(
      `SELECT 
        cop.*,
        p.product_name,
        p.product_code,
        p.product_model_number,
        p.product_uom
      FROM crm_customerorder_products cop
      INNER JOIN crm_product p ON cop.product_id = p.product_id
      WHERE cop.customerorder_id = $1
      ORDER BY cop.customerorder_product_id`,
      [orderID]
    );

    // Get proposal products
    const proposalProductsResult = await pool.query(
      `SELECT 
        pp.*,
        pr.product_name,
        pr.product_code,
        pr.product_model_number,
        pr.product_uom
      FROM crm_proposal_products pp
      LEFT JOIN crm_product pr ON pp.product_id = pr.product_id
      WHERE pp.proposal_id = $1
      ORDER BY pp.proposal_product_id`,
      [proposalId]
    );

    // Return comparison data
    return NextResponse.json({
      customerOrder: {
        ...order,
        products: orderProductsResult.rows || [],
      },
      proposal: {
        ...proposal,
        products: proposalProductsResult.rows || [],
      },
    }, { status: 200 });

  } catch (error: any) {
    console.error('Error fetching comparison data:', error);
    return NextResponse.json(
      { error: 'Failed to fetch comparison data', details: error.message },
      { status: 500 }
    );
  } finally {
    
  }
}