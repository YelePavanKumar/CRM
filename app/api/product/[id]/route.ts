// app/api/product/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';

// Fetch product by ID
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!id || isNaN(Number(id))) {
      return NextResponse.json({ error: 'Invalid product ID' }, { status: 400 });
    }

    const result = await pool.query('SELECT * FROM crm_product WHERE product_id = $1', [id]);

    if (!Array.isArray(result.rows) || result.rows.length === 0) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json({ product: result.rows[0] });
  } catch (error) {
    console.error('GET error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// Update product by ID
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    
    const {
      product_name,
      product_code,
      product_short_name,
      product_type,
      product_model_number,
      product_description,
      product_uom,
    } = body;

    if (!id || isNaN(Number(id))) {
      return NextResponse.json({ error: 'Invalid product ID' }, { status: 400 });
    }

    await pool.query(
      `UPDATE crm_product SET
        product_name = $1,
        product_code = $2,
        product_short_name = $3,
        product_type = $4,
        product_model_number = $5,
        product_description = $6,
        product_uom = $7
      WHERE product_id = $8`,
      [
        product_name,
        product_code,
        product_short_name,
        product_type,
        product_model_number,
        product_description ?? null,
        product_uom,
        id,
      ]
    );

    return NextResponse.json({ message: 'Product updated successfully' });
  } catch (error) {
    console.error('PUT error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

// Delete product by ID
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    if (!id || isNaN(Number(id))) {
      return NextResponse.json({ error: 'Invalid product ID' }, { status: 400 });
    }

    await pool.query('DELETE FROM crm_product WHERE product_id = $1', [id]);
    return NextResponse.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('DELETE error:', error);
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
}

