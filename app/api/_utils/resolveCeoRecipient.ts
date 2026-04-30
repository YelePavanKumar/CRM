import type { Pool } from 'pg';

export type CeoRecipient = { email: string; name: string };

type Queryable = Pick<Pool, 'query'>;

/**
 * Resolves who should receive "CEO" notification emails.
 *
 * 1. `CEO_NOTIFICATION_EMAIL` — optional override (use if DB designation does not match).
 * 2. Database — employee with designation matching CEO / Chief Executive Officer (common variants).
 */
export async function getCeoNotificationRecipient(db: Queryable): Promise<CeoRecipient | null> {
  const override = process.env.CEO_NOTIFICATION_EMAIL?.trim();
  if (override) {
    const name = process.env.CEO_NOTIFICATION_NAME?.trim() || 'CEO';
    return { email: override, name };
  }

  const result = await db.query(
    `SELECT employee_email,
            TRIM(COALESCE(employee_first_name, '') || ' ' || COALESCE(employee_last_name, '')) AS full_name,
            employee_designation
     FROM crm_employee
     WHERE (employee_date_of_reliving IS NULL OR employee_date_of_reliving > CURRENT_DATE)
       AND employee_email IS NOT NULL
       AND TRIM(employee_email) <> ''
       AND (
         LOWER(TRIM(COALESCE(employee_designation, ''))) = 'ceo'
         OR LOWER(TRIM(COALESCE(employee_designation, ''))) LIKE '%chief executive officer%'
         OR LOWER(TRIM(COALESCE(employee_designation, ''))) LIKE 'chief executive%'
       )
     ORDER BY CASE
       WHEN LOWER(TRIM(COALESCE(employee_designation, ''))) = 'ceo' THEN 0
       WHEN LOWER(TRIM(COALESCE(employee_designation, ''))) LIKE '%chief executive officer%' THEN 1
       ELSE 2
     END
     LIMIT 1`
  );

  if (result.rows.length === 0) return null;
  const row = result.rows[0];
  const email = String(row.employee_email || '').trim();
  if (!email) return null;
  const name = String(row.full_name || 'CEO').trim() || 'CEO';
  return { email, name };
}
