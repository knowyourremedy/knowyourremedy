export function acknowledgedLine(iso: string | null, format: (value: string) => string = localAckTime): string {
  if (!iso) return 'Has not acknowledged “I understand” yet';
  return `Acknowledged “I understand” · ${format(iso)}`;
}

export function localAckTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Mirrors guard_grade_notice_ack for a signed-in update of the person's own row. */
export function guardedAckTime(oldAt: string | null, nowIso: string, ownRow: boolean): string | null {
  if (!ownRow) return oldAt;
  if (oldAt) return oldAt;
  return nowIso;
}
