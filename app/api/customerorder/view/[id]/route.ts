// app/api/customerorder/view/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';


export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  

  try {
    // Await params before accessing properties
    const { id } = await params;
    const orderID = parseInt(id);

    if (isNaN(orderID)) {
      return NextResponse.json(
        { error: 'Invalid order ID' },
        { status: 400 }
      );
    }

    // Main order query with joins
    const orderResult = await pool.query(
      `SELECT 
        co.*,
        
        -- Organization & Customer info
        org.organization_company_name,
        cust.customer_name,
        cust.customer_mail_id as customer_email,
        cust.customer_contact_number as customer_phone,
        br.branch_short_name,
        br.branch_address_line1,
        br.branch_city,
        br.branch_state,
        br.branch_gst_number,
        
        -- Audit info
        emp_created.employee_first_name || ' ' || emp_created.employee_last_name as created_by_name,
        emp_modified.employee_first_name || ' ' || emp_modified.employee_last_name as modified_by_name,
        
        -- Related IDs
        co.proposal_id,
        co.enquiry_id
        
      FROM crm_customerorder co
      LEFT JOIN crm_organization_info org ON co.organization_id = org.organization_id
      LEFT JOIN crm_customer cust ON co.customer_id = cust.customer_id
      LEFT JOIN crm_branch br ON co.branch_id = br.branch_id
      LEFT JOIN crm_employee emp_created ON co.customerorder_created_by = emp_created.employee_id
      LEFT JOIN crm_employee emp_modified ON co.customerorder_modified_by = emp_modified.employee_id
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

    // Fetch order products with product details
    const productResult = await pool.query(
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

    // Fetch attachments with uploader info
    const attachmentResult = await pool.query(
      `SELECT 
        coa.*,
        emp.employee_first_name || ' ' || emp.employee_last_name as uploaded_by_name
      FROM crm_customerorder_attachments coa
      LEFT JOIN crm_employee emp ON coa.customerorder_uploaded_by = emp.employee_id
      WHERE coa.customerorder_id = $1
      ORDER BY coa.customerorder_uploaded_on DESC`,
      [orderID]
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
      const schedulesResult = await pool.query(schedulesQuery, [orderID]);
      deliverySchedules = schedulesResult.rows.map((s: any) => ({
        ...s,
        delivery_date: s.delivery_date ? new Date(s.delivery_date).toISOString().split('T')[0] : null,
      }));
    } catch (scheduleError: any) {
      // If table doesn't exist or there's an error, just return empty array
      console.warn('Error fetching delivery schedules (table may not exist):', scheduleError.message);
      deliverySchedules = [];
    }

    // Combine all data
    const responseData = {
      ...order,
      products: productResult.rows || [],
      attachments: attachmentResult.rows || [],
      delivery_schedules: deliverySchedules,
    };

    return NextResponse.json(responseData, { status: 200 });

  } catch (error: any) {
    console.error('Error fetching customer order:', error);
    return NextResponse.json(
      { error: 'Failed to fetch customer order', details: error.message },
      { status: 500 }
    );
  } finally {
    
  }
}

// PATCH endpoint to update order status
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  

  try {
    // Await params before accessing properties
    const { id } = await params;
    const orderID = parseInt(id);
    const body = await request.json();

    if (isNaN(orderID)) {
      return NextResponse.json(
        { error: 'Invalid order ID' },
        { status: 400 }
      );
    }

    const { 
      customerorder_status, 
      customerorder_payment_status,
      modified_by 
    } = body;

    // Build dynamic update query
    const updates: string[] = [];
    const values: any[] = [];

    if (customerorder_status) {
      updates.push('customerorder_status = $1');
      values.push(customerorder_status);
    }

    if (customerorder_payment_status) {
      updates.push('customerorder_payment_status = $2');
      values.push(customerorder_payment_status);
    }

    if (modified_by) {
      updates.push('customerorder_modified_by = $3');
      values.push(modified_by);
    }

    if (updates.length === 0) {
      return NextResponse.json(
        { error: 'No fields to update' },
        { status: 400 }
      );
    }

    values.push(orderID);

    const query = `
      UPDATE crm_customerorder 
      SET ${updates.join(', ')}, customerorder_modified_on = CURRENT_TIMESTAMP
      WHERE customerorder_id = $1
    `;

    await pool.query(query, values);

    return NextResponse.json(
      { message: 'Order updated successfully' },
      { status: 200 }
    );

  } catch (error: any) {
    console.error('Error updating customer order:', error);
    return NextResponse.json(
      { error: 'Failed to update customer order', details: error.message },
      { status: 500 }
    );
  } finally {
    
  }
}

// DELETE endpoint
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  

  try {
    // Await params before accessing properties
    const { id } = await params;
    const orderID = parseInt(id);

    if (isNaN(orderID)) {
      return NextResponse.json(
        { error: 'Invalid order ID' },
        { status: 400 }
      );
    }

    // Check if order exists
    const orderCheckResult = await pool.query(
      'SELECT customerorder_id FROM crm_customerorder WHERE customerorder_id = $1',
      [orderID]
    );

    if (orderCheckResult.rows.length === 0) {
      return NextResponse.json(
        { error: 'Order not found' },
        { status: 404 }
      );
    }

    // Delete order (cascade will handle products and attachments)
    await pool.query(
      'DELETE FROM crm_customerorder WHERE customerorder_id = $1',
      [orderID]
    );

    return NextResponse.json(
      { message: 'Order deleted successfully' },
      { status: 200 }
    );

  } catch (error: any) {
    console.error('Error deleting customer order:', error);
    return NextResponse.json(
      { error: 'Failed to delete customer order', details: error.message },
      { status: 500 }
    );
  } finally {
    
  }
}