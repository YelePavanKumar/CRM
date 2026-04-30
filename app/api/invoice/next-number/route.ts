// app/api/invoice/next-number/route.ts
import { NextResponse } from 'next/server';
import pool from '../../../lib/db';

// Get current fiscal year (April to March)
function getCurrentFiscalYear(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1-12 (January = 1)
  
  // Fiscal year starts in April (month 4)
  // If current month is April or later, fiscal year is current year - next year
  // If current month is before April, fiscal year is previous year - current year
  if (month >= 4) {
    return `${year}-${year + 1}`;
  } else {
    return `${year - 1}-${year}`;
  }
}

export async function GET() {
  try {
    // Get current fiscal year
    const fiscalYear = getCurrentFiscalYear();
    
    // Check if invoice table exists
    try {
      await pool.query("SELECT 1 FROM crm_invoice LIMIT 1");
    } catch (tableError: any) {
      if (tableError.code === '42P01') {
        // Table doesn't exist - return default number for current fiscal year
        return NextResponse.json({
          success: true,
          invoiceNum: `${fiscalYear}/01`,
        });
      }
      throw tableError;
    }

    // Get the last invoice number for the current fiscal year
    const query = `
      SELECT invoice_num
      FROM crm_invoice
      WHERE invoice_num LIKE $1
      ORDER BY invoice_id DESC
      LIMIT 1
    `;

    const fiscalYearPattern = `${fiscalYear}/%`;
    const result = await pool.query(query, [fiscalYearPattern]);

    let nextInvoiceNum = `${fiscalYear}/01`;

    if (result.rows.length > 0) {
      const lastInvoiceNum = result.rows[0].invoice_num;
      // Match format: YYYY-YYYY/NN
      const match = lastInvoiceNum.match(/^\d{4}-\d{4}\/(\d+)$/);
     
      if (match) {
        const lastNum = parseInt(match[1], 10);
        const nextNum = lastNum + 1;
        nextInvoiceNum = `${fiscalYear}/${nextNum.toString().padStart(2, '0')}`;
      }
    }

    return NextResponse.json({
      success: true,
      invoiceNum: nextInvoiceNum,
    });
  } catch (error: any) {
    console.error('Error fetching next invoice number:', error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}
