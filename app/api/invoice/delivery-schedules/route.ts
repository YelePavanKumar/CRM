// app/api/invoice/delivery-schedules/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

// POST - Add delivery schedule
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { invoice_id, schedule_amount, due_date } = body;

    if (!invoice_id || !schedule_amount || !due_date) {
      return NextResponse.json(
        { success: false, message: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate amount
    const amount = parseFloat(schedule_amount);
    if (isNaN(amount) || amount <= 0) {
      return NextResponse.json(
        { success: false, message: 'Invalid amount' },
        { status: 400 }
      );
    }

    // Get invoice grand total to validate
    const invoiceQuery = `SELECT invoice_grand_total FROM crm_invoice WHERE invoice_id = $1`;
    const invoiceResult = await pool.query(invoiceQuery, [invoice_id]);

    if (invoiceResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Invoice not found' },
        { status: 404 }
      );
    }

    const invoiceGrandTotal = parseFloat(invoiceResult.rows[0].invoice_grand_total) || 0;

    // Get current total of all schedules
    const currentSchedulesQuery = `
      SELECT COALESCE(SUM(schedule_amount), 0) as total
      FROM crm_invoice_delivery_schedules
      WHERE invoice_id = $1
    `;
    const currentSchedulesResult = await pool.query(currentSchedulesQuery, [invoice_id]);
    const currentTotal = parseFloat(currentSchedulesResult.rows[0].total) || 0;

    // Check if adding this amount would exceed grand total
    if (currentTotal + amount > invoiceGrandTotal) {
      return NextResponse.json(
        { 
          success: false, 
          message: `Total scheduled amount (${currentTotal + amount}) cannot exceed invoice grand total (${invoiceGrandTotal})` 
        },
        { status: 400 }
      );
    }

    // Insert delivery schedule
    const insertQuery = `
      INSERT INTO crm_invoice_delivery_schedules (
        invoice_id,
        schedule_amount,
        due_date
      ) VALUES ($1, $2, $3)
      RETURNING *
    `;

    const result = await pool.query(insertQuery, [invoice_id, amount, due_date]);

    return NextResponse.json({
      success: true,
      message: 'Delivery schedule added successfully',
      schedule: {
        ...result.rows[0],
        due_date: result.rows[0].due_date ? new Date(result.rows[0].due_date).toISOString().split('T')[0] : null,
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
    const { delivery_schedule_id, schedule_amount, due_date } = body;

    if (!delivery_schedule_id || !schedule_amount || !due_date) {
      return NextResponse.json(
        { success: false, message: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate amount
    const amount = parseFloat(schedule_amount);
    if (isNaN(amount) || amount <= 0) {
      return NextResponse.json(
        { success: false, message: 'Invalid amount' },
        { status: 400 }
      );
    }

    // Get the schedule to find invoice_id
    const getScheduleQuery = `SELECT invoice_id, schedule_amount FROM crm_invoice_delivery_schedules WHERE delivery_schedule_id = $1`;
    const getScheduleResult = await pool.query(getScheduleQuery, [delivery_schedule_id]);

    if (getScheduleResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Delivery schedule not found' },
        { status: 404 }
      );
    }

    const invoiceId = getScheduleResult.rows[0].invoice_id;
    const oldAmount = parseFloat(getScheduleResult.rows[0].schedule_amount) || 0;

    // Get invoice grand total
    const invoiceQuery = `SELECT invoice_grand_total FROM crm_invoice WHERE invoice_id = $1`;
    const invoiceResult = await pool.query(invoiceQuery, [invoiceId]);
    const invoiceGrandTotal = parseFloat(invoiceResult.rows[0].invoice_grand_total) || 0;

    // Get current total of all schedules (excluding the one being updated)
    const currentSchedulesQuery = `
      SELECT COALESCE(SUM(schedule_amount), 0) as total
      FROM crm_invoice_delivery_schedules
      WHERE invoice_id = $1 AND delivery_schedule_id != $2
    `;
    const currentSchedulesResult = await pool.query(currentSchedulesQuery, [invoiceId, delivery_schedule_id]);
    const currentTotal = parseFloat(currentSchedulesResult.rows[0].total) || 0;

    // Check if updating would exceed grand total
    if (currentTotal + amount > invoiceGrandTotal) {
      return NextResponse.json(
        { 
          success: false, 
          message: `Total scheduled amount (${currentTotal + amount}) cannot exceed invoice grand total (${invoiceGrandTotal})` 
        },
        { status: 400 }
      );
    }

    // Update delivery schedule
    const updateQuery = `
      UPDATE crm_invoice_delivery_schedules
      SET schedule_amount = $1,
          due_date = $2,
          schedule_modified_on = CURRENT_TIMESTAMP
      WHERE delivery_schedule_id = $3
      RETURNING *
    `;

    const result = await pool.query(updateQuery, [amount, due_date, delivery_schedule_id]);

    return NextResponse.json({
      success: true,
      message: 'Delivery schedule updated successfully',
      schedule: {
        ...result.rows[0],
        due_date: result.rows[0].due_date ? new Date(result.rows[0].due_date).toISOString().split('T')[0] : null,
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

    const deleteQuery = `DELETE FROM crm_invoice_delivery_schedules WHERE delivery_schedule_id = $1 RETURNING *`;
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

