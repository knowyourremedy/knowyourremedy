export const FEEDBACK_BULK_CAP = 50;

export type FeedbackStatus = 'new' | 'read' | 'archived';

export type FeedbackCounts = { new: number; read: number; archived: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isFeedbackStatus(value: unknown): value is FeedbackStatus {
  return value === 'new' || value === 'read' || value === 'archived';
}

export function readFeedbackIds(body: { id?: unknown; ids?: unknown }): { ids: string[]; error?: string } {
  const raw = Array.isArray(body.ids) ? body.ids : typeof body.id === 'string' ? [body.id] : [];
  if (raw.length === 0) return { ids: [], error: 'Missing feedback update.' };
  if (raw.length > FEEDBACK_BULK_CAP) return { ids: [], error: `Select up to ${FEEDBACK_BULK_CAP} notes at a time.` };
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const value of raw) {
    if (typeof value !== 'string' || !UUID.test(value)) return { ids: [], error: 'Missing feedback update.' };
    if (seen.has(value)) continue;
    seen.add(value);
    ids.push(value);
  }
  return { ids };
}

export function recountFeedback(rows: { status: FeedbackStatus }[]): FeedbackCounts {
  return {
    new: rows.filter((row) => row.status === 'new').length,
    read: rows.filter((row) => row.status === 'read').length,
    archived: rows.filter((row) => row.status === 'archived').length,
  };
}

export function feedbackMatchesType(category: string, type: string): boolean {
  if (type === 'all') return true;
  if (type === 'concern') return category === 'concern' || category === 'correction';
  return category === type;
}

export function deleteConfirmTitle(count: number): string {
  return `Delete ${count} notes?`;
}
