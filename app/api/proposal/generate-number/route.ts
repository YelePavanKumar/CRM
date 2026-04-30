// app/api/proposal/generate-number/route.ts
import { NextRequest, NextResponse } from 'next/server';
import pool from '../../../lib/db';
import { checkProposalAuthorization } from '../_utils/auth';

// Map customer type ENUM to proposal code
const getCustomerTypeCode = (customerType: string | null): string => {
  if (!customerType) return 'GEN'; // Default for unknown
  
  const type = customerType.toUpperCase().trim();
  // Map ENUM values ('PB', 'BQ', 'A') to proposal codes
  switch (type) {
    case 'PB': // Corporate -> BQ in proposal
      return 'BQ';
    case 'BQ': // Defence -> BQ in proposal (same code)
      return 'BQ';
    case 'A': // Academic -> A in proposal
      return 'A';
    case 'CORPORATE': // Legacy support
      return 'BQ';
    case 'ACADEMIC': // Legacy support
      return 'A';
    case 'DEFENCE': // Legacy support
      return 'BQ';
    default:
      return 'GEN';
  }
};

// Calculate financial year (Indian FY: April to March)
const getFinancialYear = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0-11
  
  // If month is March (2) or earlier, it's part of previous FY
  // If month is April (3) or later, it's part of current FY
  let fyStartYear = month < 3 ? year - 1 : year;
  let fyEndYear = month < 3 ? year : year + 1;
  
  // Format: 2025-26
  const fyEndYearShort = fyEndYear.toString().slice(-2);
  return `${fyStartYear}-${fyEndYearShort}`;
};

export async function POST(request: NextRequest) {
  try {
    const authCheck = await checkProposalAuthorization();
    if (!authCheck.authorized) {
      return NextResponse.json(
        { error: authCheck.error || 'Unauthorized access' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { branchId, customerId } = body;

    if (!branchId || !customerId) {
      return NextResponse.json(
        { error: 'Branch ID and Customer ID are required' },
        { status: 400 }
      );
    }

    const client = await pool.connect();

    try {
      // Get branch short name
      const branchResult = await client.query(
        'SELECT branch_short_name FROM crm_branch WHERE branch_id = $1',
        [branchId]
      );
      const branchRows = branchResult.rows;

      if (!Array.isArray(branchRows) || branchRows.length === 0) {
        return NextResponse.json(
          { error: 'Branch not found' },
          { status: 404 }
        );
      }

      const branchShortName = (branchRows[0] as any).branch_short_name;
      if (!branchShortName) {
        return NextResponse.json(
          { error: 'Branch short name not found' },
          { status: 404 }
        );
      }

      // Get customer short name and type
      const customerResult = await client.query(
        'SELECT customer_short_name, customer_type FROM crm_customer WHERE customer_id = $1',
        [customerId]
      );
      const customerRows = customerResult.rows;

      if (!Array.isArray(customerRows) || customerRows.length === 0) {
        return NextResponse.json(
          { error: 'Customer not found' },
          { status: 404 }
        );
      }

      const customer = customerRows[0] as any;
      const customerShortName = customer.customer_short_name || '';
      const customerTypeCode = getCustomerTypeCode(customer.customer_type);

      if (!customerShortName) {
        return NextResponse.json(
          { error: 'Customer short name not found' },
          { status: 404 }
        );
      }

      // Calculate financial year
      const financialYear = getFinancialYear();

      // Build prefix: TSPL-HYD/ICFAI/A/2025-26 — year is in the prefix, so each FY
      // gets its own sequence starting at 1 (no carry-over from previous years).
      const prefix = `${branchShortName}/${customerShortName}/${customerTypeCode}/${financialYear}`;

      // Max numeric suffix for this prefix/year (not string sort — avoids 9 vs 10 ordering bugs)
      const proposalResult = await client.query(
        `SELECT COALESCE(
           MAX((regexp_match(proposal_num, '/([0-9]+)$'))[1]::integer),
           0
         ) AS max_serial
         FROM crm_proposals
         WHERE proposal_num LIKE $1`,
        [`${prefix}/%`]
      );
      const maxSerial = Number((proposalResult.rows[0] as { max_serial?: unknown })?.max_serial ?? 0) || 0;
      const nextSerial = maxSerial + 1;

      // Generate proposal number
      const proposalNumber = `${prefix}/${nextSerial}`;

      return NextResponse.json({
        success: true,
        proposalNumber,
        prefix,
        serialNumber: nextSerial,
        financialYear,
        branchShortName,
        customerShortName,
        customerTypeCode
      });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error generating proposal number:', error);
    return NextResponse.json(
      { 
        error: 'Failed to generate proposal number', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    );
  }
}

