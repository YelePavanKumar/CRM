// app/api/fsn/approval/list/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';
import { cookies } from 'next/headers';

interface FSNProduct {
  fsn_product_id: number;
  product_id: number;
  product_name: string;
  product_code: string;
  fsn_product_qty: number;
  fsn_status: string;
  fsn_department_id: number | null;
  department_name: string | null;
}

interface FSNApprovalItem {
  fsn_id: number;
  fsn_num: string;
  fsn_date: string;
  enquiry_id: number;
  enquiry_number: string | null;
  fsn_organization_name: string;
  fsn_contact_name: string;
  fsn_target_date: string;
  fsn_status: 'draft' | 'submitted to technical' | 'assign employee' | 'feasibility analysis' | 'waiting for tech approval' | 'waiting for approval' | 'technical approved' | 'approved' | 'rejected';
  fsn_created_on: string;
  fsn_created_by: number;
  created_by_name: string;
  product_count: number;
  pending_products: number;
  approved_products: number;
  rejected_products: number;
  products?: FSNProduct[];
}

export async function GET(request: NextRequest) {
  const client = await pool.connect();

  try {
    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || '';
    const dateFrom = searchParams.get('dateFrom') || '';
    const dateTo = searchParams.get('dateTo') || '';
    const organization = searchParams.get('organization') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const departmentIdParam = searchParams.get('departmentId');
    const departmentId = departmentIdParam ? parseInt(departmentIdParam, 10) : null;

    if (departmentIdParam && (Number.isNaN(departmentId!) || departmentId! <= 0)) {
      return NextResponse.json(
        { success: false, error: 'Invalid department ID' },
        { status: 400 }
      );
    }

    // Sanitize pagination values (ensure they're positive integers)
    const sanitizedLimit = Math.max(1, Math.min(limit, 1000)); // Max 1000 records per page
    const sanitizedOffset = Math.max(0, (page - 1) * sanitizedLimit);


    // Get employee info to check if user is business head or CEO
    let isBusinessHeadOrCEO = false;
    try {
      const cookieStore = await cookies();
      const employeeIdStr = cookieStore.get('employee_id')?.value;
      
      if (employeeIdStr) {
        const employeeId = parseInt(employeeIdStr);
        if (!isNaN(employeeId)) {
          const employeeResult = await client.query(
            `SELECT e.employee_id, e.department_id, e.employee_designation, d.department_name
             FROM crm_employee e
             LEFT JOIN crm_department d ON e.department_id = d.department_id
             WHERE e.employee_id = $1
             AND (e.employee_date_of_reliving IS NULL OR e.employee_date_of_reliving > CURRENT_DATE)`,
            [employeeId]
          );
          const employeeRows = employeeResult.rows;

          if (employeeRows.length > 0) {
            const { department_id, employee_designation, department_name } = employeeRows[0];
            const deptId = Number(department_id);
            const designation = (employee_designation || '').toLowerCase().trim();
            const deptName = (department_name || '').toLowerCase().trim();
            
            // Check if user is Top Management (CEO) or Business Head
            const isTopManagement = deptId === 5 || deptId === 6;
            const isBusinessHead = designation === 'business head' || designation.includes('business head');
            
            isBusinessHeadOrCEO = isTopManagement || isBusinessHead;
          }
        }
      }
    } catch (error) {
      console.error('Error checking employee role:', error);
      // Continue with default behavior if error occurs
    }

    // Build WHERE clause and parameters
    let queryParams: any[] = [];
    const conditions: string[] = [];

    const approvalReadyStatuses = `('waiting for approval', 'technical approved', 'approved', 'rejected')`;

    // For business head/CEO, show FSNs with flag_status=2 without requiring product assignments
    // For technical managers/HODs, require product assignments
    if (isBusinessHeadOrCEO) {
      // Business head/CEO can see all FSNs with flag_status=2 (waiting for approval)
      // No product assignment requirement
    } else {
      // Technical managers/HODs need product assignments
      if (departmentId) {
        conditions.push(`EXISTS (
          SELECT 1 FROM crm_fsn_product fp_assign
          WHERE fp_assign.fsn_id = f.fsn_id
            AND fp_assign.fsn_department_id = ${departmentId}
            AND fp_assign.fsn_product_assign_to IS NOT NULL
            AND fp_assign.fsn_status IN ${approvalReadyStatuses}
        )`);
      } else {
        conditions.push(`EXISTS (
          SELECT 1 FROM crm_fsn_product fp_assign
          WHERE fp_assign.fsn_id = f.fsn_id
            AND fp_assign.fsn_product_assign_to IS NOT NULL
            AND fp_assign.fsn_status IN ${approvalReadyStatuses}
        )`);
      }
    }

    // Search filter
    if (search.trim()) {
      conditions.push(`(
        f.fsn_num LIKE $1 OR 
        f.fsn_organization_name LIKE $2 OR 
        f.fsn_contact_name LIKE $3
      )`);
      const searchTerm = `%${search.trim()}%`;
      queryParams.push(searchTerm, searchTerm, searchTerm);
    }

    // Status filter
    if (status && status !== 'all') {
      if (status === 'completed') {
        // For business head/CEO, "completed" means flag_status = 2 (waiting for approval)
        // For technical managers/HODs, check product statuses
        if (isBusinessHeadOrCEO) {
          conditions.push('f.fsn_flag_status = 2');
        } else {
          if (departmentId) {
            conditions.push(`NOT EXISTS (
              SELECT 1 FROM crm_fsn_product fp_pending
              WHERE fp_pending.fsn_id = f.fsn_id
                AND fp_pending.fsn_department_id = ${departmentId}
                AND fp_pending.fsn_status IN ('draft', 'submitted to technical', 'assign employee', 'feasibility analysis')
            )`);
          } else {
            conditions.push(`NOT EXISTS (
              SELECT 1 FROM crm_fsn_product fp_pending
              WHERE fp_pending.fsn_id = f.fsn_id
                AND fp_pending.fsn_status IN ('draft', 'submitted to technical', 'assign employee', 'feasibility analysis')
            )`);
          }
        }
      } else if (status === 'waiting for tech approval') {
        // Status filtering is handled in baseWhereClause, no need to add condition here
        // This condition is intentionally left empty to avoid duplicate filtering
      } else if (status === 'waiting for approval') {
        // Status filtering is handled in baseWhereClause, no need to add condition here
        // This condition is intentionally left empty to avoid duplicate filtering
      } else if (status === 'approved') {
        conditions.push('f.fsn_flag_status = 3');
      } else if (status === 'rejected') {
        // For business head/CEO, skip product-based rejection check
        if (!isBusinessHeadOrCEO) {
          conditions.push(`EXISTS (
            SELECT 1 FROM crm_fsn_product fp_rej
            WHERE fp_rej.fsn_id = f.fsn_id
              AND fp_rej.fsn_status = 'rejected'
          )`);
        }
      } else if (status === 'draft') {
        conditions.push('f.fsn_flag_status = 0');
      }
    }

    // Date range filter
    if (dateFrom) {
      conditions.push('f.fsn_date >= $1');
      queryParams.push(dateFrom);
    }

    if (dateTo) {
      conditions.push('f.fsn_date <= $2');
      queryParams.push(dateTo);
    }

    // Organization filter
    if (organization.trim()) {
      conditions.push('f.fsn_organization_name LIKE $3');
      queryParams.push(`%${organization.trim()}%`);
    }

    // Build additional conditions (without WHERE keyword, since main query already has WHERE)
    const additionalConditions = conditions.length > 0 ? conditions.join(' AND ') : '';

    // Build product stats subquery - total product count should always be unfiltered
    // Department filter only applies to pending/approved/rejected counts for business logic
    const productStatsWhere = departmentId ? `WHERE fp.fsn_department_id = ${departmentId}`  : '';

    // Main query with LEFT JOINs to get product statistics
    // Filter to show FSNs based on product fsn_status (not fsn_flag_status):
    // 1. "waiting for approval" - products with status 'waiting for approval'
    // 2. "technical approved" - products with status 'technical approved'
    // Default: show both 'waiting for approval' and 'technical approved'
    const baseWhereClause = status === 'waiting for approval'
      ? `EXISTS (
          SELECT 1 FROM crm_fsn_product fp_waiting
          WHERE fp_waiting.fsn_id = f.fsn_id
            AND fp_waiting.fsn_status = 'waiting for approval'
        )`
      : status === 'technical approved'
      ? `EXISTS (
          SELECT 1 FROM crm_fsn_product fp_waiting
          WHERE fp_waiting.fsn_id = f.fsn_id
            AND fp_waiting.fsn_status = 'technical approved'
        )`
      : // Default: show both 'waiting for approval' and 'technical approved'
        `EXISTS (
          SELECT 1 FROM crm_fsn_product fp_waiting
          WHERE fp_waiting.fsn_id = f.fsn_id
            AND fp_waiting.fsn_status IN ('waiting for approval', 'technical approved')
        )`;

    const mainQuery = `
      SELECT 
        f.fsn_id,
        f.enquiry_id,
        ce.enquiry_number,
        f.fsn_num,
        TO_CHAR(f.fsn_date, 'YYYY-MM-DD') as fsn_date,
        f.fsn_organization_name,
        f.fsn_contact_name,
        TO_CHAR(f.fsn_target_date, 'YYYY-MM-DD') as fsn_target_date,
        f.fsn_required_delivery_schedules,
        f.fsn_test_procedures,
        CASE
          WHEN EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = f.fsn_id
              AND fp_stage.fsn_status = 'technical approved'
          ) THEN 'technical approved'
          WHEN EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = f.fsn_id
              AND fp_stage.fsn_status = 'approved'
          ) THEN 'approved'
          WHEN EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = f.fsn_id
              AND fp_stage.fsn_status = 'waiting for approval'
          ) THEN 'waiting for approval'
          WHEN EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = f.fsn_id
              AND fp_stage.fsn_status = 'waiting for Tech Approval'
          ) THEN 'waiting for tech approval'
          WHEN EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = f.fsn_id
              AND fp_stage.fsn_status = 'feasibility analysis'
          ) THEN 'feasibility analysis'
          WHEN EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = f.fsn_id
              AND fp_stage.fsn_status = 'assign employee'
          ) THEN 'assign employee'
          WHEN EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = f.fsn_id
              AND fp_stage.fsn_status = 'submitted to technical'
          ) THEN 'submitted to technical'
          ELSE 'draft'
        END AS fsn_status,
        f.fsn_flag_status,
        f.fsn_created_on,
        f.fsn_created_by,
        e.employee_first_name || ' ' || e.employee_last_name as created_by_name,
        (
          SELECT COUNT(*) 
          FROM crm_fsn_product cfp
          WHERE cfp.fsn_id = f.fsn_id
        ) AS product_count,
        COALESCE(product_stats.pending_products, 0) as pending_products,
        COALESCE(product_stats.approved_products, 0) as approved_products,
        COALESCE(product_stats.rejected_products, 0) as rejected_products
      FROM crm_fsn f
      LEFT JOIN crm_employee e ON f.fsn_created_by = e.employee_id
      LEFT JOIN crm_enquiry ce ON f.enquiry_id = ce.enquiry_id
      LEFT JOIN (
        SELECT 
          fp.fsn_id,
          SUM(CASE WHEN fp.fsn_status IN ('waiting for approval', 'waiting for Tech Approval', 'technical approved', 'approved', 'rejected') THEN 0 ELSE 1 END) as pending_products,
          SUM(CASE WHEN fp.fsn_status = 'approved' THEN 1 ELSE 0 END) as approved_products,
          SUM(CASE WHEN fp.fsn_status = 'rejected' THEN 1 ELSE 0 END) as rejected_products
        FROM crm_fsn_product fp
        ${productStatsWhere}
        GROUP BY fp.fsn_id
      ) product_stats ON f.fsn_id = product_stats.fsn_id
      WHERE ${baseWhereClause}
      ${additionalConditions ? `AND ${additionalConditions}` : ''}
      ORDER BY 
        CASE 
          WHEN EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = f.fsn_id
              AND fp_stage.fsn_status = 'waiting for approval'
          ) THEN 1
          WHEN EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = f.fsn_id
              AND fp_stage.fsn_status = 'technical approved'
          ) THEN 2
          WHEN EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = f.fsn_id
              AND fp_stage.fsn_status = 'feasibility analysis'
          ) THEN 3
          WHEN EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = f.fsn_id
              AND fp_stage.fsn_status = 'assign employee'
          ) THEN 4
          WHEN EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = f.fsn_id
              AND fp_stage.fsn_status = 'submitted to technical'
          ) THEN 5
          WHEN EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = f.fsn_id
              AND fp_stage.fsn_status = 'approved'
          ) THEN 6
          ELSE 7
        END,
        f.fsn_created_on DESC
      LIMIT ${sanitizedLimit} OFFSET ${sanitizedOffset}
    `;

    // Execute main query
    const fsnResult = await client.query(mainQuery, queryParams);
    const fsnResults = fsnResult.rows;

    // Count query for pagination - must match the WHERE clause structure of mainQuery
    const countQuery = `
      SELECT COUNT(*) as total
      FROM crm_fsn f
      WHERE ${baseWhereClause}
      ${additionalConditions ? `AND ${additionalConditions}` : ''}
    `;

    // Use the same parameters (no pagination parameters needed for count query)
    const countParams = queryParams;
    const countResult = await client.query(countQuery, countParams);
    const total = parseInt(countResult.rows[0]?.total || '0');

    // Format the results
    const fsnList: FSNApprovalItem[] = (fsnResults as any[]).map(row => ({
      fsn_id: row.fsn_id,
      fsn_num: row.fsn_num,
      fsn_date: row.fsn_date,
      enquiry_id: row.enquiry_id,
      enquiry_number: row.enquiry_number || null,
      fsn_organization_name: row.fsn_organization_name || '',
      fsn_contact_name: row.fsn_contact_name || '',
      fsn_target_date: row.fsn_target_date,
      fsn_status: row.fsn_status,
      fsn_created_on: row.fsn_created_on,
      fsn_created_by: row.fsn_created_by,
      created_by_name: row.created_by_name || '',
      product_count: Number(row.product_count) || 0,
      pending_products: parseInt(row.pending_products || '0'),
      approved_products: parseInt(row.approved_products || '0'),
      rejected_products: parseInt(row.rejected_products || '0'),
      products: [] // Will be populated below for "waiting for approval" status
    }));

    // Fetch products with "waiting for approval" status for all FSNs in the list
    // This ensures we show waiting products even if FSN overall status is 'approved' or 'technical approved'
    const allFsnIds = fsnList.map(fsn => fsn.fsn_id);

    if (allFsnIds.length > 0) {
      const placeholders = allFsnIds.map((_, i) => `$${i + 1}`).join(',');
      const productsQuery = `
        SELECT 
          cfp.fsn_product_id,
          cfp.fsn_id,
          cfp.product_id,
          cfp.fsn_product_qty,
          cfp.fsn_status,
          cfp.fsn_department_id,
          p.product_name,
          p.product_code,
          d.department_name
        FROM crm_fsn_product cfp
        LEFT JOIN crm_product p ON p.product_id = cfp.product_id
        LEFT JOIN crm_department d ON cfp.fsn_department_id = d.department_id
        WHERE cfp.fsn_id IN (${placeholders})
          AND cfp.fsn_status = 'waiting for approval'
        ORDER BY cfp.fsn_id, cfp.fsn_product_id
      `;

      const productsResult = await client.query(productsQuery, allFsnIds);
      const productsResults = productsResult.rows;
      const productsByFsnId = new Map<number, FSNProduct[]>();

      productsResults.forEach((product: any) => {
        if (!productsByFsnId.has(product.fsn_id)) {
          productsByFsnId.set(product.fsn_id, []);
        }
        productsByFsnId.get(product.fsn_id)!.push({
          fsn_product_id: product.fsn_product_id,
          product_id: product.product_id,
          product_name: product.product_name || '',
          product_code: product.product_code || '',
          fsn_product_qty: Number(product.fsn_product_qty) || 0,
          fsn_status: product.fsn_status,
          fsn_department_id: product.fsn_department_id,
          department_name: product.department_name || null
        });
      });

      // Attach products to FSN items - always set products array (empty if no waiting products)
      fsnList.forEach(fsn => {
        const waitingProducts = productsByFsnId.get(fsn.fsn_id) || [];
        fsn.products = waitingProducts; // Always set, even if empty array
      });
    }

    const response = {
      success: true,
      fsnList,
      pagination: {
        page,
        limit: sanitizedLimit,
        total,
        totalPages: Math.ceil(total / sanitizedLimit),
        hasNext: page * sanitizedLimit < total,
        hasPrev: page > 1
      },
      filters: {
        search,
        status,
        dateFrom,
        dateTo,
        organization
      }
    };

    return NextResponse.json(response);

  } catch (error) {
    console.error('Error fetching FSN approval list:', error);

    return NextResponse.json({
      success: false,
      error: 'Failed to fetch FSN approval list',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });

  } finally {
    if (client) {
      client.release();
    }
  }
}