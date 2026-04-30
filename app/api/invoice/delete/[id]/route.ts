// app/api/invoice/delete/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let client;
  
  try {
    const { id } = await params;
    const invoiceId = parseInt(id);

    if (isNaN(invoiceId)) {
      return NextResponse.json(
        { success: false, message: 'Invalid invoice ID' },
        { status: 400 }
      );
    }

    // Get client for transaction
    client = await pool.connect();
    await client.query('BEGIN');

    // Check if invoice exists
    const checkQuery = `
      SELECT invoice_id, invoice_num 
      FROM public."crm_invoice" 
      WHERE invoice_id = $1
    `;
    const checkResult = await client.query(checkQuery, [invoiceId]);

    if (checkResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { success: false, message: 'Invoice not found' },
        { status: 404 }
      );
    }

    // Delete invoice products first (due to foreign key constraint)
    await client.query(
      'DELETE FROM public."crm_invoice_products" WHERE invoice_id = $1',
      [invoiceId]
    );

    // Delete the invoice
    await client.query(
      'DELETE FROM public."crm_invoice" WHERE invoice_id = $1',
      [invoiceId]
    );

    // Commit transaction
    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      message: 'Invoice deleted successfully',
    });

  } catch (error: any) {
    // Rollback on error
    if (client) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Rollback error:', rollbackError);
      } finally {
        client.release();
      }
    }

    console.error('Error deleting invoice:', error);
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to delete invoice' },
      { status: 500 }
    );
  }
}
