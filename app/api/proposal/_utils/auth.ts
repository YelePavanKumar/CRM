// app/api/proposal/_utils/auth.ts
import { cookies } from 'next/headers';
import pool from '../../../lib/db';
import { isProposalFsnBypassEmail } from '../../../lib/proposalAuthorizedEmail';

/**
 * Proposal module access: HR (2), Marketing (3), Top Management (5/6 or name), Application + Associate Director.
 * Not allowed: Software Development (1), R&D (4) unless caught by rules above.
 *
 * `fsn_bypass_allowed` is true only for anusha@techfluent.in — used to skip FSN prerequisites (enquiry dropdown + add validation).
 */
export async function checkProposalAuthorization(): Promise<{
  authorized: boolean;
  employee_id?: number;
  department_id?: number;
  employee_email?: string;
  /** True when logged-in user may create proposals without an approved FSN (Anusha only). */
  fsn_bypass_allowed?: boolean;
  error?: string;
}> {
  try {
    const cookieStore = await cookies();
    const loggedIn = cookieStore.get('loggedIn')?.value;
    const employeeIdStr = cookieStore.get('employee_id')?.value;

    if (loggedIn !== 'true' || !employeeIdStr) {
      return {
        authorized: false,
        error: 'Not authenticated'
      };
    }

    const employeeId = parseInt(employeeIdStr);
    if (isNaN(employeeId)) {
      return {
        authorized: false,
        error: 'Invalid employee ID'
      };
    }

    const result = await pool.query(
      `SELECT e.employee_id, e.department_id, e.employee_designation, e.employee_email, d.department_name
       FROM crm_employee e
       LEFT JOIN crm_department d ON e.department_id = d.department_id
       WHERE e.employee_id = $1
       AND (e.employee_date_of_reliving IS NULL OR e.employee_date_of_reliving > CURRENT_DATE)`,
      [employeeId]
    );

    if (result.rows.length === 0) {
      return {
        authorized: false,
        error: 'Employee not found or inactive'
      };
    }

    const { department_id, department_name, employee_designation, employee_email } = result.rows[0];
    const deptId = Number(department_id);
    const deptName = String(department_name || '');
    const designation = String(employee_designation || '');

    const isAssociateDirector =
      deptName.toLowerCase() === 'application' && designation.toLowerCase() === 'associate director';
    const isTopManagement =
      deptId === 5 || deptId === 6 || deptName.toLowerCase().includes('top management');
    const isAuthorized = deptId === 2 || deptId === 3 || isTopManagement || isAssociateDirector;

    if (!isAuthorized) {
      return {
        authorized: false,
        employee_id: employeeId,
        department_id: deptId,
        error:
          'Unauthorized: Only HR, Marketing, Top Management, and Associate Directors in Application department can access proposals'
      };
    }

    const emailStr = employee_email != null ? String(employee_email) : '';

    return {
      authorized: true,
      employee_id: employeeId,
      department_id: deptId,
      employee_email: emailStr || undefined,
      fsn_bypass_allowed: isProposalFsnBypassEmail(emailStr)
    };
  } catch (error) {
    console.error('Error checking proposal authorization:', error);
    return {
      authorized: false,
      error: 'Internal server error during authorization check'
    };
  }
}

/**
 * CEO (Sham) proposal approval: designation CEO or employee_short_name sham.
 */
export async function checkProposalCeoApprovalAuthorization(): Promise<{
  authorized: boolean;
  employee_id?: number;
  error?: string;
}> {
  try {
    const cookieStore = await cookies();
    const loggedIn = cookieStore.get('loggedIn')?.value;
    const employeeIdStr = cookieStore.get('employee_id')?.value;

    if (loggedIn !== 'true' || !employeeIdStr) {
      return { authorized: false, error: 'Not authenticated' };
    }

    const employeeId = parseInt(employeeIdStr, 10);
    if (isNaN(employeeId)) {
      return { authorized: false, error: 'Invalid employee ID' };
    }

    const result = await pool.query(
      `SELECT e.employee_id,
              LOWER(TRIM(COALESCE(e.employee_short_name, ''))) AS short_name,
              LOWER(TRIM(COALESCE(e.employee_designation, ''))) AS designation
       FROM crm_employee e
       WHERE e.employee_id = $1
         AND (e.employee_date_of_reliving IS NULL OR e.employee_date_of_reliving > CURRENT_DATE)`,
      [employeeId]
    );

    if (result.rows.length === 0) {
      return { authorized: false, error: 'Employee not found or inactive' };
    }

    const { short_name, designation } = result.rows[0];
    const isCeo = designation === 'ceo';
    const isShamShortName = short_name === 'sham';

    if (!isCeo && !isShamShortName) {
      return {
        authorized: false,
        employee_id: employeeId,
        error: 'Only the CEO can perform this action',
      };
    }

    return { authorized: true, employee_id: employeeId };
  } catch (error) {
    console.error('checkProposalCeoApprovalAuthorization:', error);
    return { authorized: false, error: 'Internal server error during authorization check' };
  }
}

