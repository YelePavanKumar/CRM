import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import pool from '../../../lib/db';


interface EmployeeDepartmentRow {
  employee_id: number;
  department_id: number | null;
  department_name: string | null;
  employee_designation: string | null;
}

const RESTRICTED_DEPARTMENT_PATTERNS = [
  'r&d',
  'r & d',
  'research & development',
  'research and development',
  'software development',
];

// Allow all departments except Software Development and R&D to access enquiry pages
// The API will filter which enquiries they can see based on their role
const RESTRICTED_DEPARTMENT_IDS = new Set([1, 4]); // Software Development (1), R&D (4)
const TOP_MANAGEMENT_DEPARTMENT_IDS = [5, 6]; // Top Management can be department_id 5 or 6
const MARKETING_DEPARTMENT_ID = 3;
const HR_DEPARTMENT_ID = 2;

// Roles that can see all enquiries
const ALL_ACCESS_DESIGNATIONS = {
  [MARKETING_DEPARTMENT_ID]: [
    'business head',
    'branch head'
  ],
  [HR_DEPARTMENT_ID]: [
    'isr',
    'senior - isr',
    'senior isr',
    'senior manager - bd',
    'senior manager bd'
  ]
};

const normalizeString = (value: string | null | undefined) => {
  if (!value) return '';
  return value.trim().toLowerCase();
};

const canSeeAllEnquiries = (
  departmentId: number | null,
  departmentName: string | null,
  designation: string | null
): boolean => {
  // Top Management can see all enquiries (check by ID or name)
  const normalizedDeptName = normalizeString(departmentName);
  const isTopManagement = departmentId !== null && TOP_MANAGEMENT_DEPARTMENT_IDS.includes(departmentId);
  const isTopManagementByName = normalizedDeptName.includes('top management');
  
  if (isTopManagement || isTopManagementByName) {
    return true;
  }

  // Check if employee is in Application department with Associate director designation
  const normalizedDesignation = normalizeString(designation);
  
  if (normalizedDeptName === 'application' && normalizedDesignation === 'associate director') {
    return true;
  }

  // Check department-specific designations
  if (departmentId && ALL_ACCESS_DESIGNATIONS[departmentId]) {
    const allowedDesignations = ALL_ACCESS_DESIGNATIONS[departmentId];
    return allowedDesignations.some(allowed => 
      normalizedDesignation.includes(allowed) || allowed.includes(normalizedDesignation)
    );
  }

  return false;
};

export type EnquiryAccessCheck =
  | { 
      allowed: true; 
      employeeId: number; 
      departmentName: string | null;
      departmentId: number | null;
      designation: string | null;
      canSeeAll: boolean;
    }
  | { allowed: false; response: NextResponse };

const normalizeDepartmentName = (value: string | null | undefined) => {
  if (!value) return '';
  return value.trim().toLowerCase();
};

export async function ensureEnquiryAccess(): Promise<EnquiryAccessCheck> {
  const cookieStore = await cookies();
  const employeeIdCookie = cookieStore.get('employee_id')?.value;

  // Allow all users - authentication is optional
  // If no employee ID, return default access (can see all)
  if (!employeeIdCookie) {
    return {
      allowed: true,
      employeeId: 0,
      departmentName: null,
      departmentId: null,
      designation: null,
      canSeeAll: true, // Allow all if not logged in
    };
  }

  const employeeId = Number(employeeIdCookie);
  if (!employeeId || Number.isNaN(employeeId)) {
    return {
      allowed: true,
      employeeId: 0,
      departmentName: null,
      departmentId: null,
      designation: null,
      canSeeAll: true, // Allow all if invalid ID
    };
  }

  // Try to get employee info if logged in, but don't restrict if not found
  try {
    const result = await pool.query<EmployeeDepartmentRow>(
      `SELECT e.employee_id, e.department_id, e.employee_designation, d.department_name
       FROM crm_employee e
       LEFT JOIN crm_department d ON e.department_id = d.department_id
       WHERE e.employee_id = $1`,
      [employeeId]
    );

    if (result.rows.length > 0) {
      const departmentName = normalizeDepartmentName(result.rows[0].department_name);
      const departmentId = result.rows[0].department_id ?? null;
      const designation = result.rows[0].employee_designation ?? null;
      const canSeeAll = canSeeAllEnquiries(departmentId, result.rows[0].department_name, designation);

      return {
        allowed: true,
        employeeId,
        departmentName: result.rows[0].department_name,
        departmentId,
        designation,
        canSeeAll,
      };
    }
  } catch (error) {
    // Log error but don't block access - allow default access
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const isTimeout = errorMessage.includes('timeout') || 
                     errorMessage.includes('Connection terminated') ||
                     errorMessage.includes('connection timeout');
    
    if (isTimeout) {
      console.error('Database connection timeout when fetching employee info:', errorMessage);
    } else {
      console.error('Error fetching employee info:', error);
    }
    // Continue to return default access below
  }

  // Default: allow access even if employee not found
  return {
    allowed: true,
    employeeId: employeeId || 0,
    departmentName: null,
    departmentId: null,
    designation: null,
    canSeeAll: true, // Allow all by default
  };
}

