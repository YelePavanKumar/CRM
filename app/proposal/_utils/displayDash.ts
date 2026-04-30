/** Visible em dash when text/optional content is missing (read-only display). */
export function dashIfEmpty(value: string | null | undefined): string {
  const t = (value ?? '').toString().trim();
  return t || '—';
}

/** Read-only currency: dash only when value is null/undefined/NaN. */
export function inrOrDash(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Feasibility label for proposal product row / modal. */
export function feasibilityLabel(
  feasibility: string | null | undefined
): string {
  if (feasibility == null || feasibility === '') return '—';
  return feasibility === 'regretted' ? 'Not Feasible' : 'Feasible';
}
