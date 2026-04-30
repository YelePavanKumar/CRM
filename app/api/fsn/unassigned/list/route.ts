// app/api/fsn/unassigned/list/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const hodDepartmentId = searchParams.get('hod_department_id');
    const showAll = searchParams.get('show_all') === 'true';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const search = searchParams.get('search') || '';

    // If showAll is true (HR or Top Management), hodDepartmentId is not required
    if (!showAll && !hodDepartmentId) {
      return NextResponse.json(
        { error: 'HOD department ID is required' },
        { status: 400 }
      );
    }

    const offset = (page - 1) * limit;
    const limitNum = Number(limit);
    const offsetNum = Number(offset);

    // Build base query parameters
    const baseParams: any[] = [];
    
    // Build WHERE conditions
    const whereConditions: string[] = [];
    
    // Department filter condition (only for HODs, not for HR/Top Management)
    // Always filter by department for non-admin users to ensure they only see their department's products
    console.log('API - showAll:', showAll, 'hodDepartmentId:', hodDepartmentId);
    
    if (!showAll && hodDepartmentId) {
      const deptIdNum = parseInt(hodDepartmentId, 10);
      console.log('API - Parsed department ID:', deptIdNum);
      if (!isNaN(deptIdNum)) {
        whereConditions.push(`fp.fsn_department_id = $${baseParams.length + 1}`);
        baseParams.push(deptIdNum);
        console.log('API - Added department filter:', deptIdNum);
      } else {
        // Invalid department ID - return error
        console.error('API - Invalid department ID:', hodDepartmentId);
        return NextResponse.json(
          { error: 'Invalid department ID' },
          { status: 400 }
        );
      }
    } else if (!showAll) {
      // If showAll is false but no department ID provided, return error
      console.error('API - No department ID provided for HOD user');
      return NextResponse.json(
        { error: 'Department ID is required for HOD users' },
        { status: 400 }
      );
    }
    
    // Always filter for unassigned FSNs
    whereConditions.push('fp.fsn_product_assign_to IS NULL');
    
    // Search condition
    if (search) {
      const searchPattern = `%${search}%`;
      const paramIndex1 = baseParams.length + 1;
      const paramIndex2 = baseParams.length + 2;
      const paramIndex3 = baseParams.length + 3;
      const paramIndex4 = baseParams.length + 4;
      whereConditions.push(`(
        f.fsn_num LIKE $${paramIndex1} OR
        p.product_name LIKE $${paramIndex2} OR
        p.product_code LIKE $${paramIndex3} OR
        f.fsn_organization_name LIKE $${paramIndex4}
      )`);
      baseParams.push(searchPattern, searchPattern, searchPattern, searchPattern);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
    console.log('API - Final WHERE clause:', whereClause);
    console.log('API - Query parameters:', baseParams);

    // Get total count
    const countQuery = `SELECT COUNT(*) as total
       FROM crm_fsn_product fp
       INNER JOIN crm_fsn f ON fp.fsn_id = f.fsn_id
       LEFT JOIN crm_product p ON fp.product_id = p.product_id
       ${whereClause}`;
    
    const countResult = await pool.query(countQuery, baseParams);

    const total = countResult.rows[0]?.total || 0;

    // Get paginated FSN products
    // Note: LIMIT and OFFSET are used directly in the query string (not parameterized) for compatibility
    const listQuery = `SELECT 
         fp.fsn_product_id,
         fp.fsn_id,
         fp.product_id,
         fp.fsn_product_qty,
         fp.fsn_product_feasibility,
         fp.fsn_product_bom_cost,
         fp.fsn_product_comments,
         fp.fsn_department_id,
         f.fsn_num,
         f.fsn_date,
         f.fsn_organization_name,
         f.fsn_contact_name,
         f.fsn_target_date,
         f.fsn_created_on,
         p.product_name,
         p.product_code,
         d.department_name
       FROM crm_fsn_product fp
       INNER JOIN crm_fsn f ON fp.fsn_id = f.fsn_id
       LEFT JOIN crm_product p ON fp.product_id = p.product_id
       LEFT JOIN crm_department d ON fp.fsn_department_id = d.department_id
       ${whereClause}
       ORDER BY f.fsn_created_on DESC
       LIMIT ${limitNum} OFFSET ${offsetNum}`;
    
    const listResult = await pool.query(listQuery, baseParams);

    return NextResponse.json({
      success: true,
      data: listResult.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Error fetching unassigned FSN list:', error);
    return NextResponse.json(
      { error: 'Failed to fetch unassigned FSN list' },
      { status: 500 }
    );
  }
}

