// app/api/fsn/product-comments/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

import { ensureFsnAccess } from '../_utils/access';

export async function PUT(request: NextRequest) {
  try {
    const access = await ensureFsnAccess();
    if (!access.allowed) {
      return access.response;
    }

    const body = await request.json();
    const { fsn_product_id, comments } = body;

    if (!fsn_product_id) {
      return NextResponse.json(
        { success: false, error: 'Product ID is required' },
        { status: 400 }
      );
    }

    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      const result = await client.query(
        `UPDATE crm_fsn_product 
         SET fsn_product_comments = $1
         WHERE fsn_product_id = $2`,
        [comments || null, fsn_product_id]
      );

      if (result.rowCount === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { success: false, error: 'Product not found' },
          { status: 404 }
        );
      }

      await client.query('COMMIT');

      return NextResponse.json({
        success: true,
        message: 'Product comments updated successfully'
      });

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

  } catch (error: any) {
    console.error('Error updating product comments:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to update product comments', details: error.message },
      { status: 500 }
    );
  }
}

