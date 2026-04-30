// app/api/fsn/generate-fsn-num/route.ts
import { NextResponse } from 'next/server';
import pool from '../../../lib/db';


interface FsnRow {
  fsn_num: string;
}

export async function GET() {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const year = new Date().getFullYear();
    const month = String(new Date().getMonth() + 1).padStart(2, '0');
    const pattern = `FSN${year}${month}%`;

    // Use SELECT FOR UPDATE to lock rows and prevent concurrent access
    // This ensures that only one request can read and generate the next number at a time
    // Note: If FOR UPDATE doesn't work with LIKE, we'll fall back to retry logic below
    let rows: RowDataPacket[] = [];
    try {
      const result = await client.query(
        `SELECT fsn_num FROM crm_fsn 
         WHERE fsn_num LIKE $1 
         ORDER BY fsn_num DESC 
         LIMIT 1
         FOR UPDATE`,
        [pattern]
      );
      result.rows = (result[0] as RowDataPacket[]) || [];
    } catch (lockError: any) {
      // If FOR UPDATE fails, try without it (fallback)
      console.warn('FOR UPDATE failed, using fallback method:', lockError.message);
      const result = await client.query(
        `SELECT fsn_num FROM crm_fsn 
         WHERE fsn_num LIKE $1 
         ORDER BY fsn_num DESC 
         LIMIT 1`,
        [pattern]
      );
      result.rows = (result[0] as RowDataPacket[]) || [];
    }

    let nextNumber = 1;
    if (result.rows && Array.isArray(result.rows) && result.result.rows.length > 0) {
      const rowData = result.result.rows[0] as FsnRow;
      if (rowData && rowData.fsn_num) {
        const lastFsnNo = rowData.fsn_num;
        // Extract the last 4 digits (the sequential number part)
        const lastNumber = parseInt(lastFsnNo.slice(-4));
        if (!isNaN(lastNumber) && lastNumber > 0) {
          nextNumber = lastNumber + 1;
        }
      }
    }

    // Generate the new FSN number
    let fsnNum = `FSN${year}${month}${String(nextNumber).padStart(4, '0')}`;

    // Retry logic: if number exists, increment until we find a free one
    let attempts = 0;
    const maxAttempts = 100; // Safety limit
    
    while (attempts < maxAttempts) {
      // Check if the number already exists
      const checkResult = await client.query(
        `SELECT fsn_id FROM crm_fsn WHERE fsn_num = $1 LIMIT 1`,
        [fsnNum]
      );
      const checkRows = (checkResult[0] as RowDataPacket[]) || [];

      if (!checkRows || !Array.isArray(checkRows) || checkRows.length === 0) {
        // Number is available, commit and return
        await client.query('COMMIT');
        return NextResponse.json({ fsn_num: fsnNum });
      }

      // Number exists, try next number
      nextNumber += 1;
      fsnNum = `FSN${year}${month}${String(nextNumber).padStart(4, '0')}`;
      attempts += 1;
    }

    // If we exhausted all attempts, rollback and return error
    await client.query('ROLLBACK');
    console.error('Failed to generate unique FSN number after', maxAttempts, 'attempts');
    return NextResponse.json(
      { error: 'Failed to generate unique FSN number. Please try again.' },
      { status: 500 }
    );
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error generating FSN number:', error);
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack');
    return NextResponse.json(
      { 
        error: 'Failed to generate FSN number', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}