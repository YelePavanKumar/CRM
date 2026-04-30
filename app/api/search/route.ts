import { NextRequest, NextResponse } from 'next/server';
import pool from '../../lib/db';

interface SearchResult {
  type: string;
  id: number;
  title: string;
  subtitle: string;
  url: string;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') || '';
    const limit = parseInt(searchParams.get('limit') || '10');

    if (!query || query.trim().length < 2) {
      return NextResponse.json({ success: true, results: [] });
    }

    const searchTerm = `%${query.trim()}%`;
    const results: SearchResult[] = [];
    const enquiryIdsFound = new Set<number>(); // Track enquiry IDs to avoid duplicates

    // Search Customers (including customer_short_name)
    try {
      const [customers] = await db.query(
        `SELECT customer_id, customer_name, customer_short_name, customer_number, customer_email 
         FROM crm_customer 
         WHERE customer_name LIKE $1 OR customer_short_name LIKE $2 OR customer_number LIKE $3 OR customer_email LIKE $4
         LIMIT $5`,
        [searchTerm, searchTerm, searchTerm, searchTerm, limit]
      ) as any[];

      for (const customer of customers) {
        results.push({
          type: 'Customer',
          id: customer.customer_id,
          title: customer.customer_name,
          subtitle: customer.customer_short_name || customer.customer_number || customer.customer_email || '',
          url: `/customer/view/${customer.customer_id}`
        });
      }
    } catch (err) {
      console.error('Error searching customers:', err);
    }

    // Search Enquiries by Customer Short Name
    // When customer short name is typed, show all enquiries related to that customer
    try {
      const [enquiriesByCustomerShortName] = await db.query(
        `SELECT DISTINCT e.enquiry_id, e.enquiry_number, e.enquiry_name, 
                COALESCE(cust.customer_name, e.enquiry_organization_name) AS customer_name,
                cust.customer_short_name
         FROM crm_enquiry e
         LEFT JOIN crm_customer cust ON e.enquiry_customer_id = cust.customer_id
         WHERE cust.customer_short_name LIKE $1
         ORDER BY e.enquiry_id DESC
         LIMIT $2`,
        [searchTerm, limit * 2] // Get more enquiries to ensure we have enough after deduplication
      ) as any[];
      
      for (const enquiry of enquiriesByCustomerShortName) {
        if (!enquiryIdsFound.has(enquiry.enquiry_id)) {
          enquiryIdsFound.add(enquiry.enquiry_id);
          results.push({
            type: 'Enquiry',
            id: enquiry.enquiry_id,
            title: enquiry.enquiry_number,
            subtitle: `${enquiry.enquiry_name} - ${enquiry.customer_name || enquiry.customer_short_name || ''}`,
            url: `/enquiry/view/${enquiry.enquiry_id}`
          });
        }
      }
    } catch (err) {
      console.error('Error searching enquiries by customer short name:', err);
    }

    // Search Employees
    try {
      const [employees] = await db.query(
        `SELECT employee_id, employee_first_name, employee_last_name, employee_number
         FROM crm_employee 
         WHERE CONCAT(employee_first_name, ' ', employee_last_name) LIKE $1 OR employee_number LIKE $2
         LIMIT $3`,
        [searchTerm, searchTerm, limit]
      ) as any[];

      for (const emp of employees) {
        results.push({
          type: 'Employee',
          id: emp.employee_id,
          title: `${emp.employee_first_name} ${emp.employee_last_name}`,
          subtitle: emp.employee_number || '',
          url: `/employee/view`
        });
      }
    } catch (err) {
      console.error('Error searching employees:', err);
    }

    // Search Products
    try {
      const [products] = await db.query(
        `SELECT product_id, product_name, product_number
         FROM crm_product 
         WHERE product_name LIKE $1 OR product_number LIKE $2
         LIMIT $3`,
        [searchTerm, searchTerm, limit]
      ) as any[];

      for (const product of products) {
        results.push({
          type: 'Product',
          id: product.product_id,
          title: product.product_name,
          subtitle: product.product_number || '',
          url: `/product/view`
        });
      }
    } catch (err) {
      console.error('Error searching products:', err);
    }

    // Search Enquiries (general search - excluding those already found by customer short name)
    try {
      let query = `SELECT enquiry_id, enquiry_number, enquiry_organization_name
         FROM crm_enquiry 
         WHERE (enquiry_number LIKE $1 OR enquiry_organization_name LIKE $2)`;
      
      const queryParams: any[] = [searchTerm, searchTerm];
      
      if (enquiryIdsFound.size > 0) {
        const enquiryIdsArray = Array.from(enquiryIdsFound);
        query += ` AND enquiry_id NOT IN (${enquiryIdsArray.map(() => '$1').join(',')})`;
        queryParams.push(...enquiryIdsArray);
      }
      
      query += ` LIMIT $1`;
      queryParams.push(limit);
      
      const [enquiries] = await db.query(query, queryParams) as any[];

      for (const enquiry of enquiries) {
        if (!enquiryIdsFound.has(enquiry.enquiry_id)) {
          enquiryIdsFound.add(enquiry.enquiry_id);
          results.push({
            type: 'Enquiry',
            id: enquiry.enquiry_id,
            title: enquiry.enquiry_number,
            subtitle: enquiry.enquiry_organization_name || '',
            url: `/enquiry/view/${enquiry.enquiry_id}`
          });
        }
      }
    } catch (err) {
      console.error('Error searching enquiries:', err);
    }

    // Search FSNs
    try {
      const [fsns] = await db.query(
        `SELECT fsn_id, fsn_num, fsn_organization_name
         FROM crm_fsn 
         WHERE fsn_num LIKE $1 OR fsn_organization_name LIKE $2
         LIMIT $3`,
        [searchTerm, searchTerm, limit]
      ) as any[];

      for (const fsn of fsns) {
        results.push({
          type: 'FSN',
          id: fsn.fsn_id,
          title: fsn.fsn_num,
          subtitle: fsn.fsn_organization_name || '',
          url: `/fsn/view/${fsn.fsn_id}`
        });
      }
    } catch (err) {
      console.error('Error searching FSNs:', err);
    }

    // Search Proposals
    try {
      const [proposals] = await db.query(
        `SELECT proposal_id, proposal_num, proposal_organization_name
         FROM crm_proposals 
         WHERE proposal_num LIKE $1 OR proposal_organization_name LIKE $2
         LIMIT $3`,
        [searchTerm, searchTerm, limit]
      ) as any[];

      for (const proposal of proposals) {
        results.push({
          type: 'Proposal',
          id: proposal.proposal_id,
          title: proposal.proposal_num,
          subtitle: proposal.proposal_organization_name || '',
          url: `/proposal/view/${proposal.proposal_id}`
        });
      }
    } catch (err) {
      console.error('Error searching proposals:', err);
    }

    // Search Customer Orders
    try {
      const [orders] = await db.query(
        `SELECT customerorder_id, customerorder_num, customerorder_organization_name
         FROM crm_customerorder 
         WHERE customerorder_num LIKE $1 OR customerorder_organization_name LIKE $2
         LIMIT $3`,
        [searchTerm, searchTerm, limit]
      ) as any[];

      for (const order of orders) {
        results.push({
          type: 'Customer Order',
          id: order.customerorder_id,
          title: order.customerorder_num,
          subtitle: order.customerorder_organization_name || '',
          url: `/customerorder/view/${order.customerorder_id}`
        });
      }
    } catch (err) {
      console.error('Error searching customer orders:', err);
    }

    // Limit total results
    const limitedResults = results.slice(0, limit);

    return NextResponse.json({
      success: true,
      results: limitedResults
    });

  } catch (error: any) {
    console.error('Search error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Search failed' },
      { status: 500 }
    );
  }
}

