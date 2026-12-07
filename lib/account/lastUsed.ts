export function localDay(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function lastUsedLine(
  email: string | null,
  lastActiveAt: string | null,
  usedAt: string | null,
  format: (iso: string) => string = (iso) => new Date(iso).toLocaleString(),
): string {
  const who = email || 'a tester';
  const when = lastActiveAt || usedAt;
  return when ? `Last used by ${who} · ${format(when)}` : `Last used by ${who}`;
}
