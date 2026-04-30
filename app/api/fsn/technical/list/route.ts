import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../../lib/db';

type SortDirection = 'asc' | 'desc';

const PRODUCT_STATUS_DEFAULT = 'feasibility analysis';
const PRODUCT_STATUS_FILTERS = new Set<string>([
  'draft',
  'submitted to technical',
  'assign employee',
  'feasibility analysis',
  'waiting for approval',
  'approved',
  'rejected'
]);

const SORTABLE_COLUMNS: Record<string, string> = {
  fsn_num: 'cf.fsn_num',
  crm_enquiry_number: 'crm_enquiry_number',
  fsn_organization_name: 'cf.fsn_organization_name',
  fsn_contact_name: 'cf.fsn_contact_name',
  fsn_date: 'cf.fsn_date',
  fsn_target_date: 'cf.fsn_target_date',
  status: 'fsn_flag_status',
  fsn_flag_status: 'cf.fsn_flag_status',
  created_on: 'cf.fsn_created_on',
  modified_on: 'cf.fsn_modified_on',
  products_count: 'products_count'
};

interface ParsedFilters {
  page: number;
  limit: number;
  search: string;
  status: string;
  dateFrom: string;
  dateTo: string;
  organization: string;
  flagStatus: string;
  employeeId: string;
  departmentId: number | null;
  designation: string;
  sortBy: string;
  sortDirection: SortDirection;
}

function parseFilters(request: NextRequest): ParsedFilters {
  const { searchParams } = new URL(request.url);

  const page = Math.max(parseInt(searchParams.get('page') ?? '1', 10), 1);
  const limit = Math.max(parseInt(searchParams.get('limit') ?? '10', 10), 1);
  const status = (searchParams.get('status') ?? '').toLowerCase();
  const sortDirectionParam = (searchParams.get('sortDirection') ?? 'desc').toLowerCase() as SortDirection;

  const departmentIdParam = searchParams.get('departmentId');
  const departmentId = departmentIdParam ? parseInt(departmentIdParam, 10) : null;

  return {
    page,
    limit,
    search: searchParams.get('search') ?? '',
    status,
    dateFrom: searchParams.get('dateFrom') ?? '',
    dateTo: searchParams.get('dateTo') ?? '',
    organization: searchParams.get('organization') ?? '',
    flagStatus: searchParams.get('flagStatus') ?? '',
    employeeId: searchParams.get('employee_id') ?? '',
    departmentId: Number.isNaN(departmentId) ? null : departmentId,
    designation: (searchParams.get('designation') ?? '').toLowerCase(),
    sortBy: searchParams.get('sortBy') ?? 'created_on',
    sortDirection: sortDirectionParam === 'asc' ? 'asc' : 'desc'
  };
}

function resolveSortColumn(sortBy: string): string {
  return SORTABLE_COLUMNS[sortBy] ?? 'cf.fsn_created_on';
}

function buildStatusConditions(status: string, whereConditions: string[], queryParams: any[]) {
  if (!status) {
    return;
  }

  switch (status) {
    case 'waiting for approval':
      whereConditions.push('cf.fsn_flag_status = 2');
      break;
    case 'approved':
      whereConditions.push('cf.fsn_flag_status = 3');
      break;
    case 'draft':
      whereConditions.push('cf.fsn_flag_status = 0');
      break;
    case 'rejected':
      whereConditions.push(`
        EXISTS (
          SELECT 1
          FROM crm_fsn_product fp_rej
          WHERE fp_rej.fsn_id = cf.fsn_id
            AND fp_rej.fsn_status = 'rejected'
        )
      `);
      break;
    default:
      // Handled in product filter clause
      break;
  }
}

function isManagerRole(designation: string) {
  return designation.includes('manager') || designation.includes('hod');
}

function buildProductFilterConditions(filters: ParsedFilters, alias: string) {
  const conditions: string[] = [];
  const params: any[] = [];
  let paramIndex = 1;

  const productStatus =
    filters.status && PRODUCT_STATUS_FILTERS.has(filters.status)
      ? filters.status
      : PRODUCT_STATUS_DEFAULT;

  conditions.push(`${alias}.fsn_status = $${paramIndex}`);
  params.push(productStatus);
  paramIndex++;

  if (filters.departmentId) {
    conditions.push(`(${alias}.fsn_department_id = $${paramIndex} OR ${alias}.fsn_department_id IS NULL)`);
    params.push(filters.departmentId);
    paramIndex++;
  }

  if (filters.employeeId && !isManagerRole(filters.designation)) {
    conditions.push(`${alias}.fsn_product_assign_to = $${paramIndex}`);
    params.push(filters.employeeId);
    paramIndex++;
  }

  return {
    clause: conditions.join(' AND '),
    params
  };
}

function buildWhereClause(filters: ParsedFilters) {
  const whereConditions: string[] = [];
  const queryParams: any[] = [];

  const { clause: productFilterClause, params: productFilterParams } =
    buildProductFilterConditions(filters, 'fp');

  whereConditions.push(`
    EXISTS (
      SELECT 1
      FROM crm_fsn_product fp
      WHERE fp.fsn_id = cf.fsn_id
        AND ${productFilterClause}
    )
  `);
  queryParams.push(...productFilterParams);

  let paramIndex = productFilterParams.length + 1;

  if (filters.search) {
    const searchLike = `%${filters.search}%`;
    whereConditions.push(`
      (
        cf.fsn_num LIKE $${paramIndex} OR
        ce.enquiry_number LIKE $${paramIndex + 1} OR
        cf.fsn_organization_name LIKE $${paramIndex + 2} OR
        cf.fsn_contact_name LIKE $${paramIndex + 3}
      )
    `);
    queryParams.push(searchLike, searchLike, searchLike, searchLike);
    paramIndex += 4;
  }

  buildStatusConditions(filters.status, whereConditions, queryParams);
  // Note: buildStatusConditions doesn't use parameters, so paramIndex doesn't change

  if (filters.flagStatus) {
    whereConditions.push(`cf.fsn_flag_status = $${paramIndex}`);
    queryParams.push(parseInt(filters.flagStatus, 10));
    paramIndex++;
  }

  if (filters.dateFrom) {
    whereConditions.push(`cf.fsn_date >= $${paramIndex}`);
    queryParams.push(filters.dateFrom);
    paramIndex++;
  }

  if (filters.dateTo) {
    whereConditions.push(`cf.fsn_date <= $${paramIndex}`);
    queryParams.push(filters.dateTo);
    paramIndex++;
  }

  if (filters.organization) {
    whereConditions.push(`cf.fsn_organization_name LIKE $${paramIndex}`);
    queryParams.push(`%${filters.organization}%`);
    paramIndex++;
  }

  const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

  return {
    whereClause,
    queryParams,
    productFilterClause,
    productFilterParams
  };
}

export async function GET(request: NextRequest) {
  try {
    const filters = parseFilters(request);
    const offset = (filters.page - 1) * filters.limit;

    const {
      whereClause,
      queryParams,
      productFilterClause,
      productFilterParams
    } = buildWhereClause(filters);

    const countQuery = `
      SELECT COUNT(DISTINCT cf.fsn_id) AS total
      FROM crm_fsn cf
      LEFT JOIN crm_enquiry ce ON cf.enquiry_id = ce.enquiry_id
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = countResult.rows[0]?.total ?? 0;

    // productFilterParams are already in queryParams (added at the start in buildWhereClause)
    // So the subqueries can reuse productFilterClause as-is since parameters $1, $2, etc. 
    // will match the first parameters in queryParams

    const productNamesSubquery = `
      SELECT STRING_AGG(DISTINCT p.product_name, ' || ' ORDER BY p.product_name)
      FROM crm_fsn_product fp
      LEFT JOIN crm_product p ON p.product_id = fp.product_id
      WHERE fp.fsn_id = cf.fsn_id
        AND ${productFilterClause}
    `;

    const productCountSubquery = `
      SELECT COUNT(*)
      FROM crm_fsn_product fp
      WHERE fp.fsn_id = cf.fsn_id
        AND ${productFilterClause}
    `;

    const includeAssignedCount = filters.employeeId && !isManagerRole(filters.designation);

    let assignedProductsCountSelect = '0 AS assigned_products_count';
    let assignedProductParams: any[] = [];
    
    if (includeAssignedCount) {
      const assignedProductFilter = buildProductFilterConditions(filters, 'cfp');
      // Renumber assigned product filter parameters to continue from queryParams
      let renumberedAssignedClause = assignedProductFilter.clause;
      const startParamIndex = queryParams.length + 1;
      assignedProductFilter.params.forEach((_, index) => {
        const oldPlaceholder = `$${index + 1}`;
        const newPlaceholder = `$${startParamIndex + index}`;
        renumberedAssignedClause = renumberedAssignedClause.replace(
          new RegExp(`\\$${index + 1}\\b`, 'g'),
          newPlaceholder
        );
      });
      
      assignedProductsCountSelect = `
        (
          SELECT COUNT(*)
          FROM crm_fsn_product cfp
          WHERE cfp.fsn_id = cf.fsn_id
            AND ${renumberedAssignedClause}
        ) AS assigned_products_count
      `;
      assignedProductParams = assignedProductFilter.params;
    }

    const recordsQuery = `
      SELECT
        cf.fsn_id,
        cf.enquiry_id AS fsn_enquiry_id,
        ce.enquiry_number AS crm_enquiry_number,
        cf.enquiry_date AS fsn_enquiry_date,
        cf.fsn_num,
        cf.fsn_date,
        cf.fsn_organization_name,
        cf.fsn_contact_name,
        cf.fsn_target_date,
        cf.fsn_required_delivery_schedules,
        cf.fsn_test_procedures,
        cf.fsn_created_on AS created_on,
        cf.fsn_modified_on AS modified_on,
        CASE
          WHEN cf.fsn_flag_status = 4 THEN 'technical approved'
          WHEN cf.fsn_flag_status = 3 THEN 'approved'
          WHEN cf.fsn_flag_status = 2 THEN 'waiting for approval'
          WHEN cf.fsn_flag_status = 1 AND EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = cf.fsn_id
              AND fp_stage.fsn_status = 'waiting for Tech Approval'
          ) THEN 'waiting for tech approval'
          WHEN cf.fsn_flag_status = 1 AND EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = cf.fsn_id
              AND fp_stage.fsn_status = 'feasibility analysis'
          ) THEN 'feasibility analysis'
          WHEN cf.fsn_flag_status = 1 AND EXISTS (
            SELECT 1 FROM crm_fsn_product fp_stage
            WHERE fp_stage.fsn_id = cf.fsn_id
              AND fp_stage.fsn_status = 'assign employee'
          ) THEN 'assign employee'
          WHEN cf.fsn_flag_status = 1 THEN 'submitted to technical'
          ELSE 'draft'
        END AS status,
        cf.fsn_flag_status,
        (${productCountSubquery}) AS products_count,
        (${productNamesSubquery}) AS product_names,
        ${assignedProductsCountSelect}
      FROM crm_fsn cf
      LEFT JOIN crm_enquiry ce ON cf.enquiry_id = ce.enquiry_id
      ${whereClause}
      ORDER BY ${resolveSortColumn(filters.sortBy)} ${filters.sortDirection.toUpperCase()}
      LIMIT ${filters.limit}
      OFFSET ${offset}
    `;

    const recordsParams = [...queryParams, ...assignedProductParams];

    const result = await pool.query(recordsQuery, recordsParams);

    return NextResponse.json({
      success: true,
      data: result.rows,
      pagination: {
        total,
        page: filters.page,
        limit: filters.limit,
        totalPages: Math.ceil(total / filters.limit)
      }
    });
  } catch (error) {
    console.error('Error fetching FSN records:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to fetch FSN records'
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const { ids } = body ?? {};

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'No FSN IDs provided for deletion'
        },
        { status: 400 }
      );
    }

    const fsnIds = ids.map((value) => {
      const parsed = parseInt(String(value), 10);
      if (Number.isNaN(parsed)) {
        throw new Error(`Invalid FSN ID: ${value}`);
      }
      return parsed;
    });

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const placeholders = fsnIds.map((_, index) => `$${index + 1}`).join(',');

      await client.query(
        `DELETE FROM crm_fsn_attachment WHERE fsn_id IN (${placeholders})`,
        fsnIds
      );
      await client.query(
        `DELETE FROM crm_fsn_product WHERE fsn_id IN (${placeholders})`,
        fsnIds
      );

      const deleteResult = await client.query(
        `DELETE FROM crm_fsn WHERE fsn_id IN (${placeholders})`,
        fsnIds
      );

      await client.query('COMMIT');

      if (deleteResult.rowCount === 0) {
        return NextResponse.json(
          {
            success: false,
            error: 'No FSN records found with the provided IDs'
          },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        message: `Successfully deleted ${deleteResult.rowCount} FSN record(s)`,
        deletedCount: deleteResult.rowCount
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error deleting FSN records:', error);

    if (error instanceof Error) {
      if (error.message.includes('foreign key constraint')) {
        return NextResponse.json(
          {
            success: false,
            error:
              'Cannot delete FSN records as they have associated data. Please remove related records first.'
          },
          { status: 409 }
        );
      }

      if (error.message.startsWith('Invalid FSN ID')) {
        return NextResponse.json(
          {
            success: false,
            error: error.message
          },
          { status: 400 }
        );
      }
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Failed to delete FSN records'
      },
      { status: 500 }
    );
  }
}

