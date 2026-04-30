// app/api/enquiry/customer_dropdown/route.ts
import { NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function GET() {
  console.log('👥 === CUSTOMER DROPDOWN API STARTED ===');
  
  try {
    console.log('📋 Executing query...');
    const result = await pool.query(
      `SELECT 
        customer_id, 
        customer_name, 
        customer_short_name,
        customer_contact_person 
       FROM crm_customer 
       ORDER BY customer_name ASC`
    );
    
    console.log('✅ Customers fetched:', result.rows.length, 'customers found');
    console.log('📊 Sample customer:', result.rows[0] || 'No customers found');
    return NextResponse.json(result.rows);
    
  } catch (error) {
    console.error('❌ Database error:', error);
    return NextResponse.json(
      { 
        error: 'Failed to fetch customers',
        details: (error as Error).message 
      },
      { status: 500 }
    );
  } finally {
    console.log('👥 === CUSTOMER DROPDOWN API FINISHED ===');
  }
}