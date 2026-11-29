/**
 * Server-only master check. MASTER_EMAILS is a comma-separated allow-list.
 * It is not a NEXT_PUBLIC variable, so the list is not shipped to the browser.
 * Unset or empty means nobody is master.
 */

export function isMaster(email: string | null | undefined): boolean {
  if (!email) return false;
  const allow = (process.env.MASTER_EMAILS ?? '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0);
  return allow.includes(email.trim().toLowerCase());
}
