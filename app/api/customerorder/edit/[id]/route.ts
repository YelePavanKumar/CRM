// app/api/customerorder/edit/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';

interface RouteParams {
  params: Promise<{
    id: string;
  }>;
}

// ============================================
// GET - Fetch Customer Order Details
// ============================================
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {


  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { success: false, message: 'Order ID is required' },
        { status: 400 }
      );
    }

    // Fetch order with related information
    const orderResult = await pool.query(
      `SELECT 
        co.*,
        p.proposal_num,
        p.proposal_organization_name,
        p.proposal_contact_name,
        p.proposal_grand_total,
        o.organization_company_name,
        c.customer_name,
        c.customer_short_name,
        c.customer_contact_person,
        c.customer_mail_id,
        c.customer_contact_number,
        c.customer_gst_num,
        b.branch_short_name
      FROM crm_customerorder co
      LEFT JOIN crm_proposals p ON co.proposal_id = p.proposal_id
      LEFT JOIN crm_organization_info o ON co.organization_id = o.organization_id
      LEFT JOIN crm_customer c ON co.customer_id = c.customer_id
      LEFT JOIN crm_branch b ON co.branch_id = b.branch_id
      WHERE co.customerorder_id = $1`,
      [id]
    );

    if (orderResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Order not found' },
        { status: 404 }
      );
    }

    const order = orderResult.rows[0];

    // Fetch order products with product details
    const productResult = await pool.query(
      `SELECT 
        cop.*,
        p.product_name,
        p.product_code
      FROM crm_customerorder_products cop
      INNER JOIN crm_product p ON cop.product_id = p.product_id
      WHERE cop.customerorder_id = $1
      ORDER BY cop.customerorder_product_id`,
      [id]
    );

    // Fetch quantity breakups for each product (optional - table may not exist)
    const products = await Promise.all(
      productResult.rows.map(async (product) => {
        let quantity_breakups: { quantity: number; delivery_date: string | null }[] = [];
        try {
          const breakupsResult = await pool.query(
            `SELECT 
              breakup_quantity as quantity,
              breakup_delivery_date as delivery_date
            FROM crm_customerorder_product_breakups
            WHERE customerorder_product_id = $1
            ORDER BY breakup_id`,
            [product.customerorder_product_id]
          );
          quantity_breakups = breakupsResult.rows || [];
        } catch (breakupError: unknown) {
          // Table crm_customerorder_product_breakups may not exist yet
          console.warn(
            'Quantity breakups not loaded (table may not exist):',
            breakupError instanceof Error ? breakupError.message : breakupError
          );
        }
        return {
          ...product,
          quantity_breakups,
        };
      })
    );

    // Fetch attachments (if needed)
    const attachmentResult = await pool.query(
      `SELECT 
        customerorder_attachment_id,
        customerorder_file_name,
        customerorder_file_path,
        customerorder_file_type,
        customerorder_file_size,
        customerorder_uploaded_on
      FROM crm_customerorder_attachments
      WHERE customerorder_id = $1`,
      [id]
    );

    // Fetch delivery schedules (with error handling in case table doesn't exist)
    let deliverySchedules = [];
    try {
      const schedulesQuery = `
        SELECT 
          delivery_schedule_id,
          schedule_quantity,
          delivery_date,
          schedule_created_on,
          schedule_modified_on
        FROM crm_customerorder_delivery_schedules
        WHERE customerorder_id = $1
        ORDER BY delivery_date ASC
      `;
      const schedulesResult = await pool.query(schedulesQuery, [id]);
      deliverySchedules = schedulesResult.rows.map((s: any) => ({
        ...s,
        delivery_date: s.delivery_date ? new Date(s.delivery_date).toISOString().split('T')[0] : null,
      }));
    } catch (scheduleError: any) {
      // If table doesn't exist or there's an error, just return empty array
      console.warn('Error fetching delivery schedules (table may not exist):', scheduleError.message);
      deliverySchedules = [];
    }

    return NextResponse.json({
      success: true,
      order,
      products: products,
      attachments: attachmentResult.rows,
      delivery_schedules: deliverySchedules,
    });

  } catch (error) {
    console.error('❌ Error fetching customer order:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch order',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  } finally {

  }
}

// ============================================
// PUT - Update Customer Order
// ============================================
export async function PUT(
  request: NextRequest,
  { params }: RouteParams
) {
  const client = await pool.connect();

  try {
    const { id } = await params;
    const body = await request.json();

    if (!id) {
      return NextResponse.json(
        { success: false, message: 'Order ID is required' },
        { status: 400 }
      );
    }

    const {
      order_date,
      so_no,
      order_reference,
      order_expected_delivery_date,
      shipping_same_as_billing,
      order_status,
      billing_address,
      shipping_address,
      products,
      user_id,
      // All terms and conditions fields
      order_delivery_terms,
      order_payment_terms,
      acceptance_terms,
      acceptance_deadline,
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
    } = body;

    // Validation
    if (!order_date) {
      return NextResponse.json(
        { success: false, message: 'Order date is required' },
        { status: 400 }
      );
    }

    if (!products || products.length === 0) {
      return NextResponse.json(
        { success: false, message: 'At least one product is required' },
        { status: 400 }
      );
    }

    await client.query('BEGIN');

    // Calculate totals
    const subtotal = products.reduce(
      (sum: number, p: any) => sum + parseFloat(p.subtotal || 0),
      0
    );
    const taxAmount = products.reduce(
      (sum: number, p: any) => sum + parseFloat(p.gst_amount || 0),
      0
    );
    const grandTotal = products.reduce(
      (sum: number, p: any) => sum + parseFloat(p.total_price || 0),
      0
    );

    // Update customer order
    await client.query(
      `UPDATE crm_customerorder SET
        customerorder_so_no = $1,
        customerorder_order_reference = $2,
        customerorder_date = $3,
        customerorder_expected_delivery_date = $4,
        customerorder_billing_address_line1 = $5,
        customerorder_billing_address_line2 = $6,
        customerorder_billing_city = $7,
        customerorder_billing_state = $8,
        customerorder_billing_postal_code = $9,
        customerorder_billing_country = $10,
        customerorder_shipping_address_line1 = $11,
        customerorder_shipping_address_line2 = $12,
        customerorder_shipping_city = $13,
        customerorder_shipping_state = $14,
        customerorder_shipping_postal_code = $15,
        customerorder_shipping_country = $16,
        customerorder_shipping_same_as_billing = $17,
        customerorder_subtotal = $18,
        customerorder_total_gst = $19,
        customerorder_grand_total = $20,
        customerorder_status = $21,
        customerorder_delivery_terms = $22,
        customerorder_payment_terms = $23,
        customerorder_acceptance_terms = $24,
        customerorder_acceptance_deadline = $25,
        customerorder_delivery_schedule = $26,
        customerorder_delivery_milestones = $27,
        customerorder_place_of_delivery = $28,
        customerorder_delivery_location_details = $29,
        customerorder_ld_applicable = $30,
        customerorder_ld_percentage = $31,
        customerorder_ld_max_amount = $32,
        customerorder_ld_terms = $33,
        customerorder_mode_of_dispatch = $34,
        customerorder_dispatch_details = $35,
        customerorder_taxes_duties = $36,
        customerorder_tax_compliance_terms = $37,
        customerorder_inspection_terms = $38,
        customerorder_acceptance_criteria = $39,
        customerorder_inspection_location = $40,
        customerorder_rejection_terms = $41,
        customerorder_rejection_timeframe = $42,
        customerorder_replacement_terms = $43,
        customerorder_warranty_period = $44,
        customerorder_warranty_terms = $45,
        customerorder_guarantee_terms = $46,
        customerorder_warranty_start_date = $47,
        customerorder_performance_security_required = $48,
        customerorder_performance_security_type = $49,
        customerorder_performance_security_percentage = $50,
        customerorder_performance_security_amount = $51,
        customerorder_performance_security_terms = $52,
        customerorder_confidentiality_terms = $53,
        customerorder_data_security_terms = $54,
        customerorder_nda_required = $55,
        customerorder_technical_specifications = $56,
        customerorder_compliance_standards = $57,
        customerorder_certification_required = $58,
        customerorder_termination_terms = $59,
        customerorder_risk_purchase_clause = $60,
        customerorder_termination_notice_period = $61,
        customerorder_arbitration_terms = $62,
        customerorder_jurisdiction = $63,
        customerorder_governing_law = $64,
        customerorder_force_majeure_terms = $65,
        customerorder_force_majeure_notification_period = $66,
        customerorder_packing_requirements = $67,
        customerorder_documentation_requirements = $68,
        customerorder_labeling_requirements = $69,
        customerorder_documents_required = $70,
        customerorder_document_submission_deadline = $71,
        customerorder_document_submission_format = $72,
        customerorder_additional_terms = $73,
        customerorder_special_conditions = $74,
        customerorder_annexures = $75,
        customerorder_modified_by = $76,
        customerorder_modified_on = NOW()
      WHERE customerorder_id = $77`,
      [
        so_no && String(so_no).trim() !== '' ? String(so_no).trim() : null,
        (order_reference && ['SO No', 'PO No', 'Contract No'].includes(order_reference) ? order_reference : 'SO No'),
        order_date,
        order_expected_delivery_date || null,
        billing_address?.line1 || null,
        billing_address?.line2 || null,
        billing_address?.city || null,
        billing_address?.state || null,
        billing_address?.postal_code || null,
        billing_address?.country || 'India',
        shipping_address?.line1 || null,
        shipping_address?.line2 || null,
        shipping_address?.city || null,
        shipping_address?.state || null,
        shipping_address?.postal_code || null,
        shipping_address?.country || 'India',
        shipping_same_as_billing ? 1 : 0,
        subtotal,
        taxAmount,
        grandTotal,
        order_status || 'pending',
        order_delivery_terms || null,
        order_payment_terms || null,
        acceptance_terms || null,
        acceptance_deadline || null,
        delivery_schedule || null,
        delivery_milestones || null,
        place_of_delivery || null,
        delivery_location_details || null,
        ld_applicable ? 1 : 0,
        ld_percentage || null,
        ld_max_amount || null,
        ld_terms || null,
        mode_of_dispatch || null,
        dispatch_details || null,
        taxes_duties || null,
        tax_compliance_terms || null,
        inspection_terms || null,
        acceptance_criteria || null,
        inspection_location || null,
        rejection_terms || null,
        rejection_timeframe || null,
        replacement_terms || null,
        warranty_period || null,
        warranty_terms || null,
        guarantee_terms || null,
        warranty_start_date || null,
        performance_security_required ? 1 : 0,
        performance_security_type || null,
        performance_security_percentage || null,
        performance_security_amount || null,
        performance_security_terms || null,
        confidentiality_terms || null,
        data_security_terms || null,
        nda_required ? 1 : 0,
        technical_specifications || null,
        compliance_standards || null,
        certification_required || null,
        termination_terms || null,
        risk_purchase_clause || null,
        termination_notice_period || null,
        arbitration_terms || null,
        jurisdiction || null,
        governing_law || null,
        force_majeure_terms || null,
        force_majeure_notification_period || null,
        packing_requirements || null,
        documentation_requirements || null,
        labeling_requirements || null,
        documents_required || null,
        document_submission_deadline || null,
        document_submission_format || null,
        additional_terms || null,
        special_conditions || null,
        annexures || null,
        user_id || null,
        id,
      ]
    );
    await client.query(
      'DELETE FROM crm_customerorder_products WHERE customerorder_id = $1',
      [id]
    );

    // Insert updated products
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

    const insertBreakupQuery = `
      INSERT INTO crm_customerorder_product_breakups (
        customerorder_product_id,
        breakup_quantity,
        breakup_delivery_date,
        breakup_created_by,
        breakup_modified_on,
        breakup_modified_by
      ) VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, $5)
    `;

    for (const product of products) {
      const productResult = await client.query(
        insertProductQuery,
        [
          id,
          product.product_id,
          product.quantity,
          product.unit_price,
          product.subtotal,
          product.gst_rate,
          product.gst_amount,
          product.total_price,
        ]
      );

      const customerOrderProductId = productResult.rows[0].customerorder_product_id;

      // Insert quantity breakups if they exist
      if (product.quantity_breakups && Array.isArray(product.quantity_breakups) && product.quantity_breakups.length > 0) {
        for (const breakup of product.quantity_breakups) {
          await client.query(insertBreakupQuery, [
            customerOrderProductId,
            breakup.quantity,
            breakup.delivery_date,
            user_id || null,
            user_id || null,
          ]);
        }
      }
    }

    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      message: 'Customer order updated successfully',
      orderData: {
        customerorder_id: id,
        subtotal,
        tax_amount: taxAmount,
        grand_total: grandTotal,
      },
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error updating customer order:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to update order',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}

// ============================================
// DELETE - Delete Customer Order
// ============================================
export async function DELETE(
  request: NextRequest,
  { params }: RouteParams
) {
  const client = await pool.connect();

  try {
    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { success: false, message: 'Order ID is required' },
        { status: 400 }
      );
    }

    await client.query('BEGIN');

    // Check if order exists
    const orderResult = await client.query(
      'SELECT customerorder_id FROM crm_customerorder WHERE customerorder_id = $1',
      [id]
    );

    if (orderResult.rows.length === 0) {
      await client.query('ROLLBACK');
      client.release();
      return NextResponse.json(
        { success: false, message: 'Order not found' },
        { status: 404 }
      );
    }

    // Delete order (cascade will delete products and attachments)
    await client.query(
      'DELETE FROM crm_customerorder WHERE customerorder_id = $1',
      [id]
    );

    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      message: 'Customer order deleted successfully',
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error deleting customer order:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to delete order',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}