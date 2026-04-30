// app/api/bbc/customers/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function GET(_req: NextRequest) {
  let client;
  try {
    client = await pool.connect();

    // Aggregate Bookings (customer orders), Billings (invoices), Confirmations (collections)
    const query = `
      WITH booking_agg AS (
        SELECT 
          customer_id,
          COALESCE(SUM(customerorder_grand_total), 0) AS booking_total,
          COUNT(*)::int AS booking_count
        FROM crm_customerorder
        GROUP BY customer_id
      ),
      billing_agg AS (
        SELECT
          customer_id,
          COALESCE(SUM(invoice_grand_total), 0) AS billing_total,
          COUNT(*)::int AS billing_count
        FROM crm_invoice
        GROUP BY customer_id
      ),
      confirmation_agg AS (
        SELECT
          customer_id,
          COALESCE(SUM(bbc_payment_amount), 0) AS confirmation_total,
          COUNT(*)::int AS confirmation_count
        FROM crm_bbc
        GROUP BY customer_id
      )
      SELECT
        c.customer_id,
        c.customer_name,
        c.customer_short_name,
        COALESCE(bk.booking_total, 0)       AS booking_total,
        COALESCE(bk.booking_count, 0)       AS booking_count,
        COALESCE(bi.billing_total, 0)       AS billing_total,
        COALESCE(bi.billing_count, 0)       AS billing_count,
        COALESCE(cf.confirmation_total, 0)  AS confirmation_total,
        COALESCE(cf.confirmation_count, 0)  AS confirmation_count
      FROM crm_customer c
      LEFT JOIN booking_agg bk      ON bk.customer_id = c.customer_id
      LEFT JOIN billing_agg bi      ON bi.customer_id = c.customer_id
      LEFT JOIN confirmation_agg cf ON cf.customer_id = c.customer_id
      WHERE COALESCE(bk.booking_total, 0)
         + COALESCE(bi.billing_total, 0)
         + COALESCE(cf.confirmation_total, 0) > 0
      ORDER BY c.customer_name ASC
    `;

    const result = await client.query(query);

    const customers = result.rows.map((row) => {
      const bookingTotal = parseFloat(row.booking_total) || 0;
      const billingTotal = parseFloat(row.billing_total) || 0;
      const confirmationTotal = parseFloat(row.confirmation_total) || 0;

      const backlog = Math.max(0, billingTotal - confirmationTotal);

      const hasBookings = bookingTotal > 0;
      const hasBillings = billingTotal > 0;
      const hasConfirmations = confirmationTotal > 0;

      let stage = 'No Activity';

      if (hasBookings && !hasBillings && !hasConfirmations) {
        stage = 'Booked (no billing)';
      } else if (hasBillings && !hasConfirmations) {
        stage = 'Billed (no confirmation)';
      } else if (hasBillings && hasConfirmations) {
        if (confirmationTotal >= billingTotal) {
          stage = 'Fully confirmed';
        } else {
          stage = 'Partially confirmed';
        }
      } else if (!hasBookings && hasBillings && hasConfirmations) {
        stage = 'Billed & confirmed';
      } else if (!hasBookings && hasBillings && !hasConfirmations) {
        stage = 'Only billed';
      } else if (!hasBookings && !hasBillings && hasConfirmations) {
        stage = 'Only confirmed';
      }

      return {
        customer_id: row.customer_id,
        customer_name: row.customer_name,
        customer_short_name: row.customer_short_name,
        booking_total: bookingTotal,
        booking_count: row.booking_count,
        billing_total: billingTotal,
        billing_count: row.billing_count,
        confirmation_total: confirmationTotal,
        confirmation_count: row.confirmation_count,
        backlog,
        stage,
      };
    });

    return NextResponse.json({
      success: true,
      data: customers,
    });
  } catch (error: any) {
    console.error('Error fetching BBC customer segmentation:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch BBC customer segmentation' },
      { status: 500 }
    );
  } finally {
    if (client) client.release();
  }
}



















