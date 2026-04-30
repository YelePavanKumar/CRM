// app/api/bbc/reports-data/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { fromDate, toDate } = body;

    // 1. Booking Forecast - from customer names of confirmed orders (status = 'closed' or 'approved')
    const confirmedOrdersParams: any[] = [];
    let confirmedOrdersQuery = `
      SELECT DISTINCT
        c.customer_id,
        c.customer_name,
        c.customer_short_name,
        co.customerorder_id,
        co.customerorder_num,
        co.customerorder_date,
        co.customerorder_expected_delivery_date,
        co.customerorder_grand_total,
        STRING_AGG(DISTINCT p.product_name, ', ') as products
      FROM crm_customerorder co
      LEFT JOIN crm_customer c ON co.customer_id = c.customer_id
      LEFT JOIN crm_customerorder_products cop ON co.customerorder_id = cop.customerorder_id
      LEFT JOIN crm_product p ON cop.product_id = p.product_id
      WHERE co.customerorder_status IN ('closed', 'approved')
    `;
    if (fromDate) {
      confirmedOrdersParams.push(fromDate);
      confirmedOrdersQuery += ` AND co.customerorder_date >= $${confirmedOrdersParams.length}`;
    }
    if (toDate) {
      confirmedOrdersParams.push(toDate);
      confirmedOrdersQuery += ` AND co.customerorder_date <= $${confirmedOrdersParams.length}`;
    }
    confirmedOrdersQuery += `
      GROUP BY c.customer_id, c.customer_name, c.customer_short_name, 
               co.customerorder_id, co.customerorder_num, co.customerorder_date, 
               co.customerorder_expected_delivery_date, co.customerorder_grand_total
      ORDER BY c.customer_name, co.customerorder_date
    `;

    // 2. Expected Orders - from customer names of all enquiries
    const enquiriesParams: any[] = [];
    let enquiriesQuery = `
      SELECT DISTINCT
        c.customer_id,
        COALESCE(c.customer_name, e.enquiry_organization_name) as customer_name,
        c.customer_short_name,
        e.enquiry_id,
        e.enquiry_number,
        e.enquiry_name,
        e.enquiry_amount,
        e.enquiry_expected_close_date,
        STRING_AGG(DISTINCT p.product_name, ', ') as products
      FROM crm_enquiry e
      LEFT JOIN crm_customer c ON e.enquiry_customer_id = c.customer_id
      LEFT JOIN crm_enquiry_product ep ON e.enquiry_id = ep.enquiry_id
      LEFT JOIN crm_product p ON ep.product_id = p.product_id
      WHERE 1=1
    `;
    if (fromDate) {
      enquiriesParams.push(fromDate);
      enquiriesQuery += ` AND e.enquiry_created_on >= $${enquiriesParams.length}`;
    }
    if (toDate) {
      enquiriesParams.push(toDate);
      enquiriesQuery += ` AND e.enquiry_created_on <= $${enquiriesParams.length}`;
    }
    enquiriesQuery += `
      GROUP BY c.customer_id, c.customer_name, e.enquiry_organization_name, 
               c.customer_short_name, e.enquiry_id, e.enquiry_number, 
               e.enquiry_name, e.enquiry_amount, e.enquiry_expected_close_date
      ORDER BY customer_name, e.enquiry_expected_close_date
    `;

    // 3. Confirmed Billing - from customer names of customer orders created (all customer orders)
    const customerOrdersParams: any[] = [];
    let customerOrdersQuery = `
      SELECT DISTINCT
        c.customer_id,
        c.customer_name,
        c.customer_short_name,
        co.customerorder_id,
        co.customerorder_num,
        co.customerorder_date,
        co.customerorder_expected_delivery_date,
        co.customerorder_grand_total,
        STRING_AGG(DISTINCT p.product_name, ', ') as products
      FROM crm_customerorder co
      LEFT JOIN crm_customer c ON co.customer_id = c.customer_id
      LEFT JOIN crm_customerorder_products cop ON co.customerorder_id = cop.customerorder_id
      LEFT JOIN crm_product p ON cop.product_id = p.product_id
      WHERE 1=1
    `;
    if (fromDate) {
      customerOrdersParams.push(fromDate);
      customerOrdersQuery += ` AND co.customerorder_date >= $${customerOrdersParams.length}`;
    }
    if (toDate) {
      customerOrdersParams.push(toDate);
      customerOrdersQuery += ` AND co.customerorder_date <= $${customerOrdersParams.length}`;
    }
    customerOrdersQuery += `
      GROUP BY c.customer_id, c.customer_name, c.customer_short_name, 
               co.customerorder_id, co.customerorder_num, co.customerorder_date, 
               co.customerorder_expected_delivery_date, co.customerorder_grand_total
      ORDER BY c.customer_name, co.customerorder_date
    `;

    // 4. Expected Billing - product quantity breakups (crm_customerorder_product_breakups)
    //    where CURRENT_DATE > breakup_delivery_date (overdue) and no non-cancelled invoice on order
    const pendingDeliverySchedulesParams: any[] = [];
    let pendingDeliverySchedulesQuery = `
      SELECT
        co.customer_id,
        COALESCE(
          NULLIF(TRIM(c.customer_name), ''),
          o.organization_company_name,
          ec.customer_name,
          e.enquiry_organization_name
        ) AS customer_name,
        COALESCE(c.customer_short_name, '') AS customer_short_name,
        co.customerorder_id,
        co.customerorder_num,
        bu.breakup_id AS delivery_schedule_id,
        bu.breakup_delivery_date AS delivery_date,
        bu.breakup_quantity AS schedule_quantity,
        co.customerorder_grand_total,
        MAX(p.product_name) AS products
      FROM crm_customerorder_product_breakups bu
      INNER JOIN crm_customerorder_products cop
        ON bu.customerorder_product_id = cop.customerorder_product_id
      INNER JOIN crm_customerorder co ON cop.customerorder_id = co.customerorder_id
      LEFT JOIN crm_customer c ON co.customer_id = c.customer_id
      LEFT JOIN crm_organization_info o ON co.organization_id = o.organization_id
      LEFT JOIN crm_enquiry e ON co.enquiry_id = e.enquiry_id
      LEFT JOIN crm_customer ec ON e.enquiry_customer_id = ec.customer_id
      LEFT JOIN crm_product p ON cop.product_id = p.product_id
      WHERE NOT EXISTS (
        SELECT 1
        FROM crm_invoice inv
        WHERE inv.customerorder_id = co.customerorder_id
          AND inv.invoice_status NOT IN ('cancelled')
      )
        AND CURRENT_DATE > bu.breakup_delivery_date
    `;
    if (fromDate) {
      pendingDeliverySchedulesParams.push(fromDate);
      pendingDeliverySchedulesQuery += ` AND bu.breakup_delivery_date >= $${pendingDeliverySchedulesParams.length}`;
    }
    if (toDate) {
      pendingDeliverySchedulesParams.push(toDate);
      pendingDeliverySchedulesQuery += ` AND bu.breakup_delivery_date <= $${pendingDeliverySchedulesParams.length}`;
    }
    pendingDeliverySchedulesQuery += `
      GROUP BY co.customer_id, c.customer_id, c.customer_name, c.customer_short_name,
               o.organization_id, o.organization_company_name,
               e.enquiry_id, e.enquiry_organization_name,
               ec.customer_id, ec.customer_name,
               co.customerorder_id, co.customerorder_num, bu.breakup_id,
               bu.breakup_delivery_date, bu.breakup_quantity, co.customerorder_grand_total
      ORDER BY customer_name, bu.breakup_delivery_date
    `;

    // 5. Confirmed Collection - from customer names of invoice generated (all invoices)
    const invoicesParams: any[] = [];
    let invoicesQuery = `
      SELECT DISTINCT
        c.customer_id,
        c.customer_name,
        c.customer_short_name,
        inv.invoice_id,
        inv.invoice_num,
        inv.invoice_date,
        inv.invoice_due_date,
        inv.invoice_grand_total,
        inv.invoice_status,
        COALESCE(
          (SELECT SUM(bbc_payment_amount) 
           FROM crm_bbc 
           WHERE invoice_id = inv.invoice_id), 
          0
        ) as paid_amount,
        STRING_AGG(DISTINCT p.product_name, ', ') as products
      FROM crm_invoice inv
      LEFT JOIN crm_customer c ON inv.customer_id = c.customer_id
      LEFT JOIN crm_invoice_products ip ON inv.invoice_id = ip.invoice_id
      LEFT JOIN crm_product p ON ip.product_id = p.product_id
      WHERE inv.invoice_status NOT IN ('cancelled')
    `;
    if (fromDate) {
      invoicesParams.push(fromDate);
      invoicesQuery += ` AND inv.invoice_date >= $${invoicesParams.length}`;
    }
    if (toDate) {
      invoicesParams.push(toDate);
      invoicesQuery += ` AND inv.invoice_date <= $${invoicesParams.length}`;
    }
    invoicesQuery += `
      GROUP BY c.customer_id, c.customer_name, c.customer_short_name, 
               inv.invoice_id, inv.invoice_num, inv.invoice_date, 
               inv.invoice_due_date, inv.invoice_grand_total, inv.invoice_status
      ORDER BY c.customer_name, inv.invoice_date
    `;

    // 6. Expected Collection — customers with invoices still in status 'pending' and balance > 0.
    //    Includes schedule lines where present, and one row per invoice with no delivery schedules.
    const pendingInvoiceSchedulesParams: any[] = [];
    let scheduleDueDateClause = '';
    let invoiceDueDateClause = '';
    if (fromDate) {
      pendingInvoiceSchedulesParams.push(fromDate);
      const n = pendingInvoiceSchedulesParams.length;
      scheduleDueDateClause += ` AND ids.due_date >= $${n}`;
      invoiceDueDateClause += ` AND inv.invoice_due_date >= $${n}`;
    }
    if (toDate) {
      pendingInvoiceSchedulesParams.push(toDate);
      const n = pendingInvoiceSchedulesParams.length;
      scheduleDueDateClause += ` AND ids.due_date <= $${n}`;
      invoiceDueDateClause += ` AND inv.invoice_due_date <= $${n}`;
    }

    const pendingInvoiceSchedulesQuery = `
      (
        SELECT DISTINCT
          c.customer_id,
          c.customer_name,
          c.customer_short_name,
          inv.invoice_id,
          inv.invoice_num,
          ids.delivery_schedule_id,
          ids.due_date,
          ids.schedule_amount,
          inv.invoice_grand_total,
          COALESCE(
            (SELECT SUM(bbc_payment_amount)
             FROM crm_bbc
             WHERE invoice_id = inv.invoice_id),
            0
          ) AS paid_amount,
          (inv.invoice_grand_total - COALESCE(
            (SELECT SUM(bbc_payment_amount)
             FROM crm_bbc
             WHERE invoice_id = inv.invoice_id),
            0
          )) AS pending_amount,
          STRING_AGG(DISTINCT p.product_name, ', ') AS products
        FROM crm_invoice_delivery_schedules ids
        INNER JOIN crm_invoice inv ON ids.invoice_id = inv.invoice_id
        LEFT JOIN crm_customer c ON inv.customer_id = c.customer_id
        LEFT JOIN crm_invoice_products ip ON inv.invoice_id = ip.invoice_id
        LEFT JOIN crm_product p ON ip.product_id = p.product_id
        WHERE inv.invoice_status = 'pending'
          AND (inv.invoice_grand_total - COALESCE(
            (SELECT SUM(bbc_payment_amount)
             FROM crm_bbc
             WHERE invoice_id = inv.invoice_id),
            0
          )) > 0
          ${scheduleDueDateClause}
        GROUP BY c.customer_id, c.customer_name, c.customer_short_name,
                 inv.invoice_id, inv.invoice_num, ids.delivery_schedule_id,
                 ids.due_date, ids.schedule_amount, inv.invoice_grand_total
      )
      UNION ALL
      (
        SELECT DISTINCT
          c.customer_id,
          c.customer_name,
          c.customer_short_name,
          inv.invoice_id,
          inv.invoice_num,
          NULL::bigint AS delivery_schedule_id,
          inv.invoice_due_date AS due_date,
          (inv.invoice_grand_total - COALESCE(
            (SELECT SUM(bbc_payment_amount)
             FROM crm_bbc
             WHERE invoice_id = inv.invoice_id),
            0
          )) AS schedule_amount,
          inv.invoice_grand_total,
          COALESCE(
            (SELECT SUM(bbc_payment_amount)
             FROM crm_bbc
             WHERE invoice_id = inv.invoice_id),
            0
          ) AS paid_amount,
          (inv.invoice_grand_total - COALESCE(
            (SELECT SUM(bbc_payment_amount)
             FROM crm_bbc
             WHERE invoice_id = inv.invoice_id),
            0
          )) AS pending_amount,
          STRING_AGG(DISTINCT p.product_name, ', ') AS products
        FROM crm_invoice inv
        LEFT JOIN crm_customer c ON inv.customer_id = c.customer_id
        LEFT JOIN crm_invoice_products ip ON inv.invoice_id = ip.invoice_id
        LEFT JOIN crm_product p ON ip.product_id = p.product_id
        WHERE inv.invoice_status = 'pending'
          AND NOT EXISTS (
            SELECT 1 FROM crm_invoice_delivery_schedules ids0
            WHERE ids0.invoice_id = inv.invoice_id
          )
          AND (inv.invoice_grand_total - COALESCE(
            (SELECT SUM(bbc_payment_amount)
             FROM crm_bbc
             WHERE invoice_id = inv.invoice_id),
            0
          )) > 0
          ${invoiceDueDateClause}
        GROUP BY c.customer_id, c.customer_name, c.customer_short_name,
                 inv.invoice_id, inv.invoice_num, inv.invoice_due_date, inv.invoice_grand_total
      )
      ORDER BY customer_name, due_date
    `;

    // Execute all queries in parallel
    const [
      confirmedOrdersResult,
      enquiriesResult,
      customerOrdersResult,
      pendingDeliverySchedulesResult,
      invoicesResult,
      pendingInvoiceSchedulesResult
    ] = await Promise.all([
      pool.query(confirmedOrdersQuery, confirmedOrdersParams),
      pool.query(enquiriesQuery, enquiriesParams),
      pool.query(customerOrdersQuery, customerOrdersParams),
      pool.query(pendingDeliverySchedulesQuery, pendingDeliverySchedulesParams),
      pool.query(invoicesQuery, invoicesParams),
      pool.query(pendingInvoiceSchedulesQuery, pendingInvoiceSchedulesParams)
    ]);

    return NextResponse.json({
      success: true,
      data: {
        bookingForecast: confirmedOrdersResult.rows,
        expectedOrders: enquiriesResult.rows,
        confirmedBilling: customerOrdersResult.rows,
        expectedBilling: pendingDeliverySchedulesResult.rows,
        confirmedCollection: invoicesResult.rows,
        expectedCollection: pendingInvoiceSchedulesResult.rows
      }
    });
  } catch (error: any) {
    console.error('Error fetching BBC reports data:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
