// app/api/fsn/technical/submit/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';


export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { fsn_id, employee_id } = body;

    if (!fsn_id || !employee_id) {
      return NextResponse.json(
        { success: false, error: 'FSN ID and Employee ID are required' },
        { status: 400 }
      );
    }

    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // Verify that the employee has assigned products in this FSN
      const [assignedProducts] = await client.query<any[]>(
        `SELECT fsn_product_id FROM crm_fsn_product 
         WHERE fsn_id = $1 AND fsn_product_assign_to = $2`,
        [fsn_id, employee_id]
      );

      if (!assignedProducts || assignedProducts.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { success: false, error: 'No assigned products found for this employee' },
          { status: 403 }
        );
      }

      // Update product status to 'waiting for Tech Approval' for all assigned products
      await client.query<ResultSetHeader>(
        `UPDATE crm_fsn_product 
         SET fsn_status = 'waiting for Tech Approval', fsn_product_created_on = NOW()
         WHERE fsn_id = $1 AND fsn_product_assign_to = $2 AND fsn_status IN ('feasibility analysis', 'assign employee')`,
        [fsn_id, employee_id]
      );

      // Keep main FSN flag at 1 to indicate "waiting for tech approval"
      // When fsn_flag_status = 1 AND products have status 'waiting for Tech Approval', 
      // the status will be "waiting for tech approval" (not "waiting for approval")
      // Only update modified_on timestamp, don't change flag_status
      await client.query<ResultSetHeader>(
        `UPDATE crm_fsn 
         SET fsn_modified_on = NOW()
         WHERE fsn_id = $1 AND fsn_flag_status IN (0, 1)`,
        [fsn_id]
      );

      await client.query('COMMIT');

      return NextResponse.json({
        success: true,
        message: 'FSN assessment submitted successfully. It will now go to Tech FSN approval.'
      });

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

  } catch (error: any) {
    console.error('Error submitting FSN assessment:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to submit FSN assessment' },
      { status: 500 }
    );
  }
}

