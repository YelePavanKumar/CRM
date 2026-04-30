// app/api/customerorder/delivery-schedules/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

// POST - Add delivery schedule
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { customerorder_id, schedule_quantity, delivery_date } = body;

    if (!customerorder_id || !schedule_quantity || !delivery_date) {
      return NextResponse.json(
        { success: false, message: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate quantity
    const quantity = parseFloat(schedule_quantity);
    if (isNaN(quantity) || quantity <= 0) {
      return NextResponse.json(
        { success: false, message: 'Invalid quantity' },
        { status: 400 }
      );
    }

    // Get total order quantity to validate
    const orderQuery = `
      SELECT COALESCE(SUM(customerorder_product_qty), 0) as total_quantity
      FROM crm_customerorder_products
      WHERE customerorder_id = $1
    `;
    const orderResult = await pool.query(orderQuery, [customerorder_id]);

    if (orderResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Customer order not found' },
        { status: 404 }
      );
    }

    const orderTotalQuantity = parseFloat(orderResult.rows[0].total_quantity) || 0;

    // Get current total of all schedules
    const currentSchedulesQuery = `
      SELECT COALESCE(SUM(schedule_quantity), 0) as total
      FROM crm_customerorder_delivery_schedules
      WHERE customerorder_id = $1
    `;
    const currentSchedulesResult = await pool.query(currentSchedulesQuery, [customerorder_id]);
    const currentTotal = parseFloat(currentSchedulesResult.rows[0].total) || 0;

    // Check if adding this quantity would exceed total order quantity
    if (currentTotal + quantity > orderTotalQuantity) {
      return NextResponse.json(
        { 
          success: false, 
          message: `Total scheduled quantity (${currentTotal + quantity}) cannot exceed order total quantity (${orderTotalQuantity})` 
        },
        { status: 400 }
      );
    }

    // Insert delivery schedule
    const insertQuery = `
      INSERT INTO crm_customerorder_delivery_schedules (
        customerorder_id,
        schedule_quantity,
        delivery_date
      ) VALUES ($1, $2, $3)
      RETURNING *
    `;

    const result = await pool.query(insertQuery, [customerorder_id, quantity, delivery_date]);

    return NextResponse.json({
      success: true,
      message: 'Delivery schedule added successfully',
      schedule: {
        ...result.rows[0],
        delivery_date: result.rows[0].delivery_date ? new Date(result.rows[0].delivery_date).toISOString().split('T')[0] : null,
      },
    });
  } catch (error: any) {
    console.error('Error adding delivery schedule:', error);
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to add delivery schedule' },
      { status: 500 }
    );
  }
}

// PUT - Update delivery schedule
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { delivery_schedule_id, schedule_quantity, delivery_date } = body;

    if (!delivery_schedule_id || !schedule_quantity || !delivery_date) {
      return NextResponse.json(
        { success: false, message: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate quantity
    const quantity = parseFloat(schedule_quantity);
    if (isNaN(quantity) || quantity <= 0) {
      return NextResponse.json(
        { success: false, message: 'Invalid quantity' },
        { status: 400 }
      );
    }

    // Get the schedule to find customerorder_id
    const getScheduleQuery = `SELECT customerorder_id, schedule_quantity FROM crm_customerorder_delivery_schedules WHERE delivery_schedule_id = $1`;
    const getScheduleResult = await pool.query(getScheduleQuery, [delivery_schedule_id]);

    if (getScheduleResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Delivery schedule not found' },
        { status: 404 }
      );
    }

    const customerOrderId = getScheduleResult.rows[0].customerorder_id;

    // Get total order quantity
    const orderQuery = `
      SELECT COALESCE(SUM(customerorder_product_qty), 0) as total_quantity
      FROM crm_customerorder_products
      WHERE customerorder_id = $1
    `;
    const orderResult = await pool.query(orderQuery, [customerOrderId]);
    const orderTotalQuantity = parseFloat(orderResult.rows[0].total_quantity) || 0;

    // Get current total of all schedules (excluding the one being updated)
    const currentSchedulesQuery = `
      SELECT COALESCE(SUM(schedule_quantity), 0) as total
      FROM crm_customerorder_delivery_schedules
      WHERE customerorder_id = $1 AND delivery_schedule_id != $2
    `;
    const currentSchedulesResult = await pool.query(currentSchedulesQuery, [customerOrderId, delivery_schedule_id]);
    const currentTotal = parseFloat(currentSchedulesResult.rows[0].total) || 0;

    // Check if updating would exceed total order quantity
    if (currentTotal + quantity > orderTotalQuantity) {
      return NextResponse.json(
        { 
          success: false, 
          message: `Total scheduled quantity (${currentTotal + quantity}) cannot exceed order total quantity (${orderTotalQuantity})` 
        },
        { status: 400 }
      );
    }

    // Update delivery schedule
    const updateQuery = `
      UPDATE crm_customerorder_delivery_schedules
      SET schedule_quantity = $1,
          delivery_date = $2,
          schedule_modified_on = CURRENT_TIMESTAMP
      WHERE delivery_schedule_id = $3
      RETURNING *
    `;

    const result = await pool.query(updateQuery, [quantity, delivery_date, delivery_schedule_id]);

    return NextResponse.json({
      success: true,
      message: 'Delivery schedule updated successfully',
      schedule: {
        ...result.rows[0],
        delivery_date: result.rows[0].delivery_date ? new Date(result.rows[0].delivery_date).toISOString().split('T')[0] : null,
      },
    });
  } catch (error: any) {
    console.error('Error updating delivery schedule:', error);
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to update delivery schedule' },
      { status: 500 }
    );
  }
}

// DELETE - Delete delivery schedule
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const delivery_schedule_id = searchParams.get('id');

    if (!delivery_schedule_id) {
      return NextResponse.json(
        { success: false, message: 'Delivery schedule ID is required' },
        { status: 400 }
      );
    }

    const deleteQuery = `DELETE FROM crm_customerorder_delivery_schedules WHERE delivery_schedule_id = $1 RETURNING *`;
    const result = await pool.query(deleteQuery, [delivery_schedule_id]);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Delivery schedule not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Delivery schedule deleted successfully',
    });
  } catch (error: any) {
    console.error('Error deleting delivery schedule:', error);
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to delete delivery schedule' },
      { status: 500 }
    );
  }
}

