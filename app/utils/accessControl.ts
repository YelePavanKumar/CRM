/**
 * Utility functions for access control
 */

/**
 * Checks if a user is an Associate Director in the Application department
 * @param departmentId - The department ID of the employee
 * @param departmentName - The department name of the employee
 * @param designation - The designation of the employee
 * @returns true if the user is an Associate Director in Application department
 */
export function isAssociateDirectorInApplication(
  departmentId: number | null | undefined,
  departmentName: string | null | undefined,
  designation: string | null | undefined
): boolean {
  if (!departmentName || !designation) {
    return false;
  }
  
  const normalizedDeptName = departmentName.trim().toLowerCase();
  const normalizedDesignation = designation.trim().toLowerCase();
  
  return normalizedDeptName === 'application' && normalizedDesignation === 'associate director';
}

/**
 * Checks if a user has full access to all menus and pages
 * This includes:
 * - Top Management (department_id = 6)
 * - Associate Directors in Application department
 * @param departmentId - The department ID of the employee
 * @param departmentName - The department name of the employee
 * @param designation - The designation of the employee
 * @returns true if the user has full access
 */
export function hasFullAccess(
  departmentId: number | null | undefined,
  departmentName: string | null | undefined,
  designation: string | null | undefined
): boolean {
  // Top Management
  if (departmentId === 6) {
    return true;
  }
  
  // Associate Director in Application department
  return isAssociateDirectorInApplication(departmentId, departmentName, designation);
}

/**
 * Checks if a user has access to enquiry/proposal/customer order pages
 * This includes:
 * - HR (department_id = 2)
 * - Marketing (department_id = 3)
 * - Top Management (department_id = 6)
 * - Associate Directors in Application department
 * @param departmentId - The department ID of the employee
 * @param departmentName - The department name of the employee
 * @param designation - The designation of the employee
 * @returns true if the user has access
 */
export function hasBusinessAccess(
  departmentId: number | null | undefined,
  departmentName: string | null | undefined,
  designation: string | null | undefined
): boolean {
  // HR, Marketing, or Top Management
  if (departmentId === 2 || departmentId === 3 || departmentId === 6) {
    return true;
  }
  
  // Associate Director in Application department
  return isAssociateDirectorInApplication(departmentId, departmentName, designation);
}

