// app/api/enquiry/my-assignments/count/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import { ensureEnquiryAccess } from '../../_utils/access';

export async function GET(request: NextRequest) {
  try {
    const access = await ensureEnquiryAccess();
    if (!access.allowed || !access.employeeId) {
      return NextResponse.json({ count: 0 });
    }

    // Get seen enquiry IDs from query parameter
    const { searchParams } = new URL(request.url);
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
       FROM crm_enquiry
       WHERE enquiry_assigned_to = $1`;
    
    const params: any[] = [access.employeeId];
    
    if (seenIds.length > 0) {
      const placeholders = seenIds.map((_, index) => `$${index + 2}`).join(',');
      query += ` AND enquiry_id NOT IN (${placeholders})`;
      params.push(...seenIds);
    }

    const result = await pool.query(query, params);

    const count = result.rows[0]?.count || 0;

    return NextResponse.json({ count: Number(count) });
  } catch (error) {
    console.error('Error fetching assigned enquiries count:', error);
    return NextResponse.json(
      { count: 0 },
      { status: 500 }
    );
  }
}

