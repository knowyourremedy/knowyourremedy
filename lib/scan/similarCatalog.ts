import type { RatingRecord } from '@/lib/ratingRecord';
import { isParkedBrowseRecord } from '@/lib/scan-preview/parkedBrowseIds';

export type LabelIdentity = {
  productName: string;
  category: string;
  actives: string[];
};

const STOP = new Set([
  'the', 'and', 'with', 'for', 'from', 'that', 'this', 'tablet', 'tablets',
  'capsule', 'capsules', 'caplet', 'caplets', 'softgel', 'softgels', 'liquid',
  'gummy', 'gummies', 'count', 'original', 'extra', 'strength', 'adult',
  'adults', 'children', 'childrens', 'kids', 'bottle', 'value', 'pack',
]);

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((token) => token.length >= 5 && !STOP.has(token));
}

/** Clean or Usable catalog rows only. Usable is the display label for verdict caution. Not clean (avoid) is excluded. */
export function similarCleanOrUsable(records: RatingRecord[], identity: LabelIdentity): RatingRecord[] {
  const needles = new Set<string>();
  for (const active of identity.actives) {
    for (const token of tokens(active)) needles.add(token);
  }
  for (const token of tokens(identity.productName)) needles.add(token);
  if (needles.size === 0) return [];

  const seen = new Set<string>();
  const matches: RatingRecord[] = [];
  for (const record of records) {
    if (record.verdict !== 'clean' && record.verdict !== 'caution') continue;
    if (isParkedBrowseRecord(record)) continue;
    const hay = `${record.productName} ${record.brand}`.toLowerCase();
    if (![...needles].some((token) => hay.includes(token))) continue;
    const key = record.formulaId || record.id;
    if (seen.has(key)) continue;
    seen.add(key);
    matches.push(record);
    if (matches.length >= 6) break;
  }
  return matches;
}
