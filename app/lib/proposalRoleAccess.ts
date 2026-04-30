/**
 * Mirrors server checkProposalAuthorization (department / designation rules).
 * Used by proposal UI to gate pages; API enforces the same rules.
 */
export function canAccessProposalByRole(employee: {
  department_id?: number | null;
  department_name?: string | null;
  employee_designation?: string | null;
}): boolean {
  const departmentId =
    employee.department_id !== undefined && employee.department_id !== null
      ? Number(employee.department_id)
      : null;
  const deptName = (employee.department_name || '').toLowerCase();
  const designation = (employee.employee_designation || '').toLowerCase();

  if (deptName.includes('top management') || departmentId === 5 || departmentId === 6) {
    return true;
  }
  if (departmentId === 2 || departmentId === 3) {
    return true;
  }
  if (deptName === 'application' && designation === 'associate director') {
    return true;
  }
  return false;
}
