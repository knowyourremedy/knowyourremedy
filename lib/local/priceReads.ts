import type { LocalPriceRead } from '@/lib/local/adapters/types';

export type PriceReadCounts = { priced: number; absent: number; failed: number };

/** A null batch means every UPC's request failed. Absent UPCs are left out of the rate. */
export function tallyPriceReads(upcs: string[], reads: Record<string, LocalPriceRead> | null): PriceReadCounts {
  const counts: PriceReadCounts = { priced: 0, absent: 0, failed: 0 };
  for (const upc of upcs) {
    const read = reads?.[upc];
    if (!reads || !read || read.outcome === 'failed') counts.failed += 1;
    else if (read.outcome === 'absent') counts.absent += 1;
    else counts.priced += 1;
  }
  return counts;
}
