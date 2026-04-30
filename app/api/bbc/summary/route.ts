// app/api/bbc/summary/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function GET(req: NextRequest) {
  try {
    const searchParams = req.nextUrl.searchParams;
    const customerId = searchParams.get('customer_id');
    const fromDate = searchParams.get('from_date');
    const toDate = searchParams.get('to_date');

    if (!customerId) {
      return NextResponse.json(
        { success: false, error: 'Customer ID is required' },
        { status: 400 }
      );
    }

    const client = await pool.connect();
    try {
      const params: any[] = [customerId];

      // Helper to build optional date filter snippets
      const dateFilter = (column: string) => {
        const clauses: string[] = [];
        if (fromDate) {
          params.push(fromDate);
          clauses.push(`${column} >= $${params.length}`);
        }
        if (toDate) {
          params.push(toDate);
          clauses.push(`${column} <= $${params.length}`);
        }
        return clauses.length ? ` AND ${clauses.join(' AND ')}` : '';
      };

      // Bookings = confirmed customer orders (booking commitments)
      const bookingsQuery = `
        SELECT 
          COALESCE(SUM(customerorder_grand_total), 0) AS total_bookings,
          COUNT(*)::int AS bookings_count
        FROM crm_customerorder
        WHERE customer_id = $1
        ${dateFilter('customerorder_date')}
      `;

      // Billings = invoices raised
      const billingsBaseParamIndex = params.length + 1;
      params.push(customerId);
      const billingsQuery = `
        SELECT 
          COALESCE(SUM(invoice_grand_total), 0) AS total_billings,
          COUNT(*)::int AS invoices_count
        FROM crm_invoice
        WHERE customer_id = $${billingsBaseParamIndex}
        ${dateFilter('invoice_date')}
      `;

      // Confirmations = cash collections / BBC payments
      const confirmationsBaseParamIndex = params.length + 1;
      params.push(customerId);
      const confirmationsQuery = `
        SELECT 
          COALESCE(SUM(bbc_payment_amount), 0) AS total_confirmations,
          COUNT(*)::int AS confirmations_count
        FROM crm_bbc
        WHERE customer_id = $${confirmationsBaseParamIndex}
        ${dateFilter('bbc_payment_date')}
      `;

      const [bookingsResult, billingsResult, confirmationsResult] = await Promise.all([
        client.query(bookingsQuery, params.slice(0, bookingsQuery.split('$').length - 1)),
        client.query(billingsQuery, params.slice(0, billingsQuery.split('$').length - 1)),
        client.query(confirmationsQuery, params),
      ]);

      const bookings = bookingsResult.rows[0];
      const billings = billingsResult.rows[0];
      const confirmations = confirmationsResult.rows[0];

      const totalBookings = parseFloat(bookings.total_bookings) || 0;
      const totalBillings = parseFloat(billings.total_billings) || 0;
      const totalConfirmations = parseFloat(confirmations.total_confirmations) || 0;

      // Backlog can be thought of as billings not yet confirmed/collected
      const backlog = Math.max(0, totalBillings - totalConfirmations);

      return NextResponse.json({
        success: true,
        data: {
          bookings: {
            total_amount: totalBookings,
            count: bookings.bookings_count,
          },
          billings: {
            total_amount: totalBillings,
            count: billings.invoices_count,
          },
          confirmations: {
            total_amount: totalConfirmations,
            count: confirmations.confirmations_count,
          },
          backlog,
          filters: {
            from_date: fromDate,
            to_date: toDate,
          },
        },
      });
    } finally {
      client.release();
    }
  } catch (error: any) {
    console.error('Error fetching BBC summary:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch BBC summary' },
      { status: 500 }
    );
  }
}



















