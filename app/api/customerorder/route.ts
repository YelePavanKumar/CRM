// app/api/customerorder/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../lib/db';

const formatDate = (value?: string) => {
  if (value) {
    return value;
  }
  const today = new Date();
  const month = `${today.getMonth() + 1}`.padStart(2, '0');
  const day = `${today.getDate()}`.padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
};

const getNextOrderNumber = async () => {
  const query = `
    SELECT customerorder_num
    FROM crm_customerorder
    ORDER BY customerorder_id DESC
    LIMIT 1
  `;

  const result = await pool.query(query);

  if (!result.rows.length || !result.rows[0].customerorder_num) {
    return 'CO-0001';
  }

  const match = result.rows[0].customerorder_num.match(/CO-(\d+)/);
  if (!match) {
    return 'CO-0001';
  }

  const nextNum = (parseInt(match[1], 10) || 0) + 1;
  return `CO-${nextNum.toString().padStart(4, '0')}`;
};

// GET - Fetch data (proposal products, next order number)
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');

  try {
    // Fetch proposal products
    if (action === 'proposal-products') {
      const proposalId = searchParams.get('proposalId');

      if (!proposalId) {
        return NextResponse.json(
          { success: false, message: 'Proposal ID is required' },
          { status: 400 }
        );
      }

      const query = `
        SELECT
          pp.proposal_product_id,
          pp.product_id,
          p.product_name,
          p.product_code,
          pp.proposal_product_qty,
          pp.proposal_unit_price,
          pp.proposal_subtotal,
          pp.proposal_gst_rate,
          pp.proposal_gst_amount,
          pp.proposal_total_price
        FROM crm_proposal_products pp
        INNER JOIN crm_product p ON pp.product_id = p.product_id
        WHERE pp.proposal_id = $1
        ORDER BY pp.proposal_product_id
      `;

      const result = await pool.query(query, [proposalId]);

      return NextResponse.json({
        success: true,
        products: result.rows || [],
      });
    }

    // Fetch next order number
    if (action === 'next-order-number') {
      const query = `
        SELECT customerorder_num
        FROM crm_customerorder
        ORDER BY customerorder_id DESC
        LIMIT 1
      `;

      const result = await pool.query(query);

      let nextOrderNum = 'CO-0001';

      if (result.rows.length > 0) {
        const lastOrderNum = result.rows[0].customerorder_num;
        const match = lastOrderNum.match(/CO-(\d+)/);

        if (match) {
          const lastNum = parseInt(match[1], 10);
          const nextNum = lastNum + 1;
          nextOrderNum = `CO-${nextNum.toString().padStart(4, '0')}`;
        }
      }

      return NextResponse.json({
        success: true,
        orderNum: nextOrderNum,
      });
    }

    // Invalid action
    return NextResponse.json(
      { success: false, message: 'Invalid action parameter' },
      { status: 400 }
    );

  } catch (error) {
    console.error('❌ API Error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Database error',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// POST - Create customer order
export async function POST(request: NextRequest) {
  let client;

  try {
    const body = await request.json();

    const {
      proposal_id,
      order_num,
      so_no,
      order_reference,
      order_date,
      order_expected_delivery_date,
      billing_address,
      shipping_address,
      shipping_same_as_billing,
      products,
      user_id,
      // All the extended fields
      acceptance_terms,
      acceptance_deadline,
      order_delivery_terms,
      delivery_schedule,
      delivery_milestones,
      place_of_delivery,
      delivery_location_details,
      ld_applicable,
      ld_percentage,
      ld_max_amount,
      ld_terms,
      mode_of_dispatch,
      dispatch_details,
      order_payment_terms,
      taxes_duties,
      tax_compliance_terms,
      inspection_terms,
      acceptance_criteria,
      inspection_location,
      rejection_terms,
      rejection_timeframe,
      replacement_terms,
      warranty_period,
      warranty_terms,
      guarantee_terms,
      warranty_start_date,
      performance_security_required,
      performance_security_type,
      performance_security_percentage,
      performance_security_amount,
      performance_security_terms,
      confidentiality_terms,
      data_security_terms,
      nda_required,
      technical_specifications,
      compliance_standards,
      certification_required,
      termination_terms,
      risk_purchase_clause,
      termination_notice_period,
      arbitration_terms,
      jurisdiction,
      governing_law,
      force_majeure_terms,
      force_majeure_notification_period,
      packing_requirements,
      documentation_requirements,
      labeling_requirements,
      documents_required,
      document_submission_deadline,
      document_submission_format,
      additional_terms,
      special_conditions,
      annexures,
      order_remarks,
      order_special_instructions,
    } = body;

    const safeBillingAddress = billing_address || {};
    const safeShippingAddress = shipping_address || {};
    const safeProducts = Array.isArray(products) ? products : [];
    const shippingSameAsBilling = typeof shipping_same_as_billing === 'boolean'
      ? shipping_same_as_billing
      : true;

    const resolvedOrderNum = order_num && order_num.trim() !== ''
      ? order_num
      : await getNextOrderNumber();
    const resolvedOrderDate = formatDate(order_date);

    const resolvedProposalId =
      proposal_id && `${proposal_id}`.trim() !== '' && !Number.isNaN(Number(proposal_id))
        ? Number(proposal_id)
        : null;

    let proposal: any | null = null;

    if (resolvedProposalId !== null) {
      const proposalResult = await pool.query(
        `SELECT
          proposal_subtotal,
          proposal_tax_amount,
          proposal_grand_total,
          enquiry_id,
          organization_id,
          proposal_customer_id as customer_id,
          proposal_branch_id as branch_id
        FROM crm_proposals
        WHERE proposal_id = $1`,
        [resolvedProposalId]
      );

      if (!proposalResult.rows.length) {
        return NextResponse.json(
          { success: false, message: 'Proposal not found' },
          { status: 404 }
        );
      }

      proposal = proposalResult.rows[0];
    }

    // Get client for transaction
    client = await pool.connect();
    await client.query('BEGIN');

    // Calculate totals from products
    const subtotal = safeProducts.reduce((sum: number, p: any) => sum + (parseFloat(p.subtotal) || 0), 0);
    const taxAmount = safeProducts.reduce((sum: number, p: any) => sum + (parseFloat(p.gst_amount) || 0), 0);
    const grandTotal = safeProducts.reduce((sum: number, p: any) => sum + (parseFloat(p.total_price) || 0), 0);

    // ✅ FIXED: 80 columns total
    const insertOrderQuery = `
      INSERT INTO crm_customerorder (
        proposal_id,
        enquiry_id,
        organization_id,
        customer_id,
        branch_id,
        customerorder_num,
        customerorder_so_no,
        customerorder_order_reference,
        customerorder_date,
        customerorder_expected_delivery_date,
        customerorder_billing_address_line1,
        customerorder_billing_address_line2,
        customerorder_billing_city,
        customerorder_billing_state,
        customerorder_billing_postal_code,
        customerorder_billing_country,
        customerorder_shipping_address_line1,
        customerorder_shipping_address_line2,
        customerorder_shipping_city,
        customerorder_shipping_state,
        customerorder_shipping_postal_code,
        customerorder_shipping_country,
        customerorder_shipping_same_as_billing,
        customerorder_subtotal,
        customerorder_total_gst,
        customerorder_grand_total,
        customerorder_delivery_terms,
        customerorder_payment_terms,
        customerorder_acceptance_terms,
        customerorder_acceptance_deadline,
        customerorder_delivery_schedule,
        customerorder_delivery_milestones,
        customerorder_place_of_delivery,
        customerorder_delivery_location_details,
        customerorder_ld_applicable,
        customerorder_ld_percentage,
        customerorder_ld_max_amount,
        customerorder_ld_terms,
        customerorder_mode_of_dispatch,
        customerorder_dispatch_details,
        customerorder_taxes_duties,
        customerorder_tax_compliance_terms,
        customerorder_inspection_terms,
        customerorder_acceptance_criteria,
        customerorder_inspection_location,
        customerorder_rejection_terms,
        customerorder_rejection_timeframe,
        customerorder_replacement_terms,
        customerorder_warranty_period,
        customerorder_warranty_terms,
        customerorder_guarantee_terms,
        customerorder_warranty_start_date,
        customerorder_performance_security_required,
        customerorder_performance_security_type,
        customerorder_performance_security_percentage,
        customerorder_performance_security_amount,
        customerorder_performance_security_terms,
        customerorder_confidentiality_terms,
        customerorder_data_security_terms,
        customerorder_nda_required,
        customerorder_technical_specifications,
        customerorder_compliance_standards,
        customerorder_certification_required,
        customerorder_termination_terms,
        customerorder_risk_purchase_clause,
        customerorder_termination_notice_period,
        customerorder_arbitration_terms,
        customerorder_jurisdiction,
        customerorder_governing_law,
        customerorder_force_majeure_terms,
        customerorder_force_majeure_notification_period,
        customerorder_packing_requirements,
        customerorder_documentation_requirements,
        customerorder_labeling_requirements,
        customerorder_documents_required,
        customerorder_document_submission_deadline,
        customerorder_document_submission_format,
        customerorder_additional_terms,
        customerorder_special_conditions,
        customerorder_annexures,
        customerorder_status,
       
        customerorder_created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36, $37, $38, $39, $40, $41, $42, $43, $44, $45, $46, $47, $48, $49, $50, $51, $52, $53, $54, $55, $56, $57, $58, $59, $60, $61, $62, $63, $64, $65, $66, $67, $68, $69, $70, $71, $72, $73, $74, $75, $76, $77, $78, $79, $80, $81, $82)
      RETURNING customerorder_id
    `;

    // ✅ FIXED: All 80 values properly mapped
    const orderResult = await client.query(insertOrderQuery, [
      resolvedProposalId,                            // 1 - proposal_id
      proposal ? proposal.enquiry_id : null,         // 2 - enquiry_id
      proposal ? proposal.organization_id : null,    // 3 - organization_id
      proposal ? proposal.customer_id : null,        // 4 - customer_id
      proposal ? proposal.branch_id : null,          // 5 - branch_id
      resolvedOrderNum,                              // 6 - customerorder_num
      so_no && String(so_no).trim() !== '' ? String(so_no).trim() : null,  // 7 - customerorder_so_no
      (order_reference && ['SO No', 'PO No', 'Contract No'].includes(order_reference) ? order_reference : 'SO No'),  // 8 - customerorder_order_reference
      resolvedOrderDate,                             // 9 - customerorder_date
      order_expected_delivery_date || null,          // 10 - customerorder_expected_delivery_date
      safeBillingAddress.line1 || null,              // 11 - billing_address_line1
      safeBillingAddress.line2 || null,              // 12 - billing_address_line2
      safeBillingAddress.city || null,               // 13 - billing_city
      safeBillingAddress.state || null,              // 14 - billing_state
      safeBillingAddress.postal_code || null,        // 15 - billing_postal_code
      safeBillingAddress.country || 'India',         // 16 - billing_country
      safeShippingAddress.line1 || null,             // 17 - shipping_address_line1
      safeShippingAddress.line2 || null,              // 18 - shipping_address_line2
      safeShippingAddress.city || null,              // 19 - shipping_city
      safeShippingAddress.state || null,             // 20 - shipping_state
      safeShippingAddress.postal_code || null,       // 21 - shipping_postal_code
      safeShippingAddress.country || 'India',        // 22 - shipping_country
      shippingSameAsBilling,                         // 23 - shipping_same_as_billing
      subtotal,                                       // 24 - subtotal
      taxAmount,                                      // 25 - total_gst
      grandTotal,                                     // 26 - grand_total
      order_delivery_terms || null,                  // 27 - delivery_terms
      order_payment_terms || null,                   // 28 - payment_terms
      acceptance_terms || null,                      // 29 - acceptance_terms
      acceptance_deadline || null,                   // 30 - acceptance_deadline
      delivery_schedule || null,                     // 31 - delivery_schedule
      delivery_milestones || null,                   // 32 - delivery_milestones ✅
      place_of_delivery || null,                     // 33 - place_of_delivery
      delivery_location_details || null,             // 34 - delivery_location_details
      (typeof ld_applicable === 'boolean' ? ld_applicable : false),                        // 35 - ld_applicable
      ld_percentage || null,                         // 36 - ld_percentage
      ld_max_amount || null,                         // 37 - ld_max_amount
      ld_terms || null,                              // 38 - ld_terms
      mode_of_dispatch || null,                      // 39 - mode_of_dispatch
      dispatch_details || null,                      // 40 - dispatch_details
      taxes_duties || null,                          // 41 - taxes_duties
      tax_compliance_terms || null,                  // 42 - tax_compliance_terms
      inspection_terms || null,                      // 43 - inspection_terms
      acceptance_criteria || null,                   // 44 - acceptance_criteria
      inspection_location || null,                   // 45 - inspection_location
      rejection_terms || null,                       // 46 - rejection_terms
      rejection_timeframe || null,                   // 47 - rejection_timeframe
      replacement_terms || null,                     // 48 - replacement_terms
      warranty_period || null,                       // 49 - warranty_period
      warranty_terms || null,                        // 50 - warranty_terms
      guarantee_terms || null,                       // 51 - guarantee_terms
      warranty_start_date || null,                   // 52 - warranty_start_date
      (typeof performance_security_required === 'boolean' ? performance_security_required : false),        // 53 - performance_security_required
      performance_security_type || null,             // 54 - performance_security_type
      performance_security_percentage || null,       // 55 - performance_security_percentage
      performance_security_amount || null,           // 56 - performance_security_amount
      performance_security_terms || null,            // 57 - performance_security_terms
      confidentiality_terms || null,                 // 58 - confidentiality_terms
      data_security_terms || null,                   // 59 - data_security_terms
      (typeof nda_required === 'boolean' ? nda_required : false),                         // 60 - nda_required
      technical_specifications || null,              // 61 - technical_specifications
      compliance_standards || null,                  // 62 - compliance_standards
      certification_required || null,                // 63 - certification_required
      termination_terms || null,                     // 64 - termination_terms
      risk_purchase_clause || null,                  // 65 - risk_purchase_clause
      termination_notice_period || null,             // 66 - termination_notice_period
      arbitration_terms || null,                     // 67 - arbitration_terms
      jurisdiction || null,                          // 68 - jurisdiction
      governing_law || null,                         // 69 - governing_law
      force_majeure_terms || null,                   // 70 - force_majeure_terms
      force_majeure_notification_period || null,     // 71 - force_majeure_notification_period
      packing_requirements || null,                  // 72 - packing_requirements
      documentation_requirements || null,            // 73 - documentation_requirements
      labeling_requirements || null,                 // 74 - labeling_requirements
      documents_required || null,                    // 75 - documents_required
      document_submission_deadline || null,          // 76 - document_submission_deadline
      document_submission_format || null,            // 77 - document_submission_format
      additional_terms || null,                      // 78 - additional_terms
      special_conditions || null,                    // 79 - special_conditions
      annexures || null,                             // 80 - annexures
      'pending',                                     // 81 - status
      user_id || null                                // 82 - created_by
    ]);

    const customerOrderId = orderResult.rows[0].customerorder_id;

    // Insert order products
    const insertProductQuery = `
      INSERT INTO crm_customerorder_products (
        customerorder_id,
        product_id,
        customerorder_product_qty,
        customerorder_unit_price,
        customerorder_subtotal,
        customerorder_gst_rate,
        customerorder_gst_amount,
        customerorder_total_price
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING customerorder_product_id
    `;

    // Insert quantity breakups query
    const insertBreakupQuery = `
      INSERT INTO crm_customerorder_product_breakups (
        customerorder_product_id,
        breakup_quantity,
        breakup_delivery_date,
        breakup_created_by
      ) VALUES ($1, $2, $3, $4)
    `;

    for (const product of safeProducts) {
      const productResult = await client.query(insertProductQuery, [
        customerOrderId,
        product.product_id,
        product.quantity,
        product.unit_price,
        product.subtotal,
        product.gst_rate,
        product.gst_amount,
        product.total_price,
      ]);

      const customerOrderProductId = productResult.rows[0].customerorder_product_id;

      // Insert quantity breakups if they exist
      if (product.quantity_breakups && Array.isArray(product.quantity_breakups) && product.quantity_breakups.length > 0) {
        for (const breakup of product.quantity_breakups) {
          await client.query(insertBreakupQuery, [
            customerOrderProductId,
            breakup.quantity,
            breakup.delivery_date,
            user_id || null,
          ]);
        }
      }
    }

    // Commit transaction
    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      message: 'Customer order created successfully',
      orderNum: resolvedOrderNum,
      customerOrderId: customerOrderId,
    });

  } catch (error) {
    // Rollback on error
    if (client) {
      await client.query('ROLLBACK');
    }

    console.error('❌ Error creating customer order:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to create customer order',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  } finally {
    if (client) {
      client.release();
    }
  }
}