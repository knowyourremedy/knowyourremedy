import type { RatingRecord, RecordStatus } from '@/lib/ratingRecord';
import type { Verdict } from '@/lib/clean-picks/verdictLabels';

function isVerdict(value: unknown): value is Verdict {
  return value === 'clean' || value === 'caution' || value === 'avoid';
}

function isStatus(value: unknown): value is RecordStatus {
  return value === 'unverified' || value === 'provisional-pending-review' || value === 'verified';
}

function asRecord(value: unknown): RatingRecord | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Partial<RatingRecord>;
  if (typeof row.id !== 'string' || typeof row.productName !== 'string') return null;
  if (typeof row.brand !== 'string' || typeof row.category !== 'string') return null;
  if (!isVerdict(row.verdict)) return null;
  return {
    ...row,
    id: row.id,
    productName: row.productName,
    brand: row.brand,
    category: row.category,
    verdict: row.verdict,
    activeIngredients: Array.isArray(row.activeIngredients) ? row.activeIngredients : [],
    inactiveIngredients: Array.isArray(row.inactiveIngredients) ? row.inactiveIngredients : [],
    retailers: Array.isArray(row.retailers) ? row.retailers : [],
    recordStatus: isStatus(row.recordStatus) ? row.recordStatus : 'provisional-pending-review',
  };
}

/** Fresh provisional rows. The response is not cached in the browser or the installed app. */
export async function fetchLiveProvisional(query: { id?: string; barcode?: string } = {}): Promise<RatingRecord[]> {
  try {
    const params = new URLSearchParams();
    if (query.id) params.set('id', query.id);
    if (query.barcode) params.set('barcode', query.barcode);
    const suffix = params.size > 0 ? `?${params.toString()}` : '';
    const response = await fetch(`/api/catalog/provisional${suffix}`, { cache: 'no-store' });
    if (!response.ok) return [];
    const body = await response.json() as { records?: unknown };
    if (!Array.isArray(body.records)) return [];
    return body.records.flatMap((item) => {
      const record = asRecord(item);
      return record ? [record] : [];
    });
  } catch (err) {
    console.error('provisional catalog read failed', err instanceof Error ? err.message : 'unknown');
    return [];
  }
}
