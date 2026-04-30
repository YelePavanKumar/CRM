// app/api/enquiry/product_dropdown/route.ts
import { NextResponse } from 'next/server';
import pool from '../../../lib/db';

export async function GET() {
  console.log('📦 === PRODUCT DROPDOWN API STARTED ===');
  
  try {
    console.log('📋 Executing query...');
    const result = await pool.query(`
      SELECT 
        product_id,
        product_name,
        product_code,
        product_type,
        product_model_number,
        product_uom
      FROM crm_product 
      ORDER BY product_name ASC
    `);
    
    console.log('✅ Products fetched:', result.rows.length, 'products found');
    console.log('📊 Sample product:', result.rows[0]); // Debug log to see the data structure
    return NextResponse.json(result.rows);
    
  } catch (error) {
    console.error('❌ Database error:', error);
    return NextResponse.json(
      { 
        error: 'Failed to fetch products',
        details: (error as Error).message 
      },
      { status: 500 }
    );
  } finally {
    console.log('📦 === PRODUCT DROPDOWN API FINISHED ===');
  }
}