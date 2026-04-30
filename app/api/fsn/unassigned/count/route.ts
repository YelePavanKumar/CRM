// app/api/fsn/unassigned/count/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const hodDepartmentId = searchParams.get('hod_department_id');

    if (!hodDepartmentId) {
      return NextResponse.json(
        { error: 'HOD department ID is required' },
        { status: 400 }
      );
    }

    // Get seen FSN product IDs from query parameter
    const seenIdsParam = searchParams.get('seen_ids');
    let seenIds: number[] = [];
    
    if (seenIdsParam) {
      try {
        seenIds = JSON.parse(seenIdsParam).map((id: string) => parseInt(id)).filter((id: number) => !isNaN(id));
      } catch (err) {
        console.error('Error parsing seen_ids:', err);
      }
    }

    // Build query to exclude seen IDs
    let query = `SELECT COUNT(*) as count
       FROM crm_fsn_product fp
       INNER JOIN crm_fsn f ON fp.fsn_id = f.fsn_id
       WHERE fp.fsn_department_id = $1
         AND fp.fsn_product_assign_to IS NULL`;
    
    const params: any[] = [hodDepartmentId];
    
    if (seenIds.length > 0) {
      query += ` AND fp.fsn_product_id NOT IN (${seenIds.map(() => '$1').join(',')})`;
      params.push(...seenIds);
    }

    const [rows] = await db.execute<any[]>(query, params);

    const count = result.result.rows[0]?.count || 0;

    return NextResponse.json({ count: Number(count) });
  } catch (error) {
    console.error('Error fetching unassigned FSN count:', error);
    return NextResponse.json(
      { error: 'Failed to fetch unassigned FSN count' },
      { status: 500 }
    );
  }
}

