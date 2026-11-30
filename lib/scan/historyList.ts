import type { RatingRecord } from '@/lib/ratingRecord';
import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import { isParkedBrowseRecord } from '@/lib/scan-preview/parkedBrowseIds';
import type { PreviouslyScannedItem, ViewedEntry } from '@/lib/scan-preview/previewClient';

export type HistoryProduct = {
  kind: 'product';
  record: RatingRecord;
  at?: string;
  legacyIndex: number;
};

export type HistoryScan = {
  kind: 'scan';
  item: PreviouslyScannedItem;
};

export type HistoryRow = HistoryProduct | HistoryScan;

export type ResultFilter = 'clean' | 'caution' | 'avoid' | 'cant';

function later(left?: string, right?: string): string | undefined {
  if (left && right) return left > right ? left : right;
  return left || right;
}

function rowAt(row: HistoryRow): string | undefined {
  return row.kind === 'product' ? row.at : row.item.at;
}

export function buildHistoryList(
  viewed: ViewedEntry[],
  scanned: PreviouslyScannedItem[],
  find: (id: string) => RatingRecord | undefined,
  upgrades: ReadonlyMap<string, RatingRecord | null>,
): HistoryRow[] {
  const products = new Map<string, HistoryProduct>();
  let legacyIndex = 0;
  for (const entry of viewed) {
    const record = find(entry.id);
    if (!record || isParkedBrowseRecord(record)) continue;
    if (products.has(record.id)) continue;
    products.set(record.id, {
      kind: 'product',
      record,
      at: entry.at,
      legacyIndex: entry.at ? -1 : legacyIndex,
    });
    if (!entry.at) legacyIndex += 1;
  }

  const scans: HistoryScan[] = [];
  for (const item of scanned) {
    if (item.verdict !== null) {
      scans.push({ kind: 'scan', item });
      continue;
    }
    const upgraded = upgrades.get(item.id);
    if (!upgraded) {
      scans.push({ kind: 'scan', item });
      continue;
    }
    const existing = products.get(upgraded.id);
    if (!existing) {
      products.set(upgraded.id, {
        kind: 'product',
        record: upgraded,
        at: item.at,
        legacyIndex: -1,
      });
      continue;
    }
    const at = later(existing.at, item.at);
    products.set(upgraded.id, {
      ...existing,
      at,
      legacyIndex: at ? -1 : existing.legacyIndex,
    });
  }

  const rows = [...products.values(), ...scans];
  const dated = rows
    .filter((row) => rowAt(row))
    .sort((a, b) => (rowAt(a)! < rowAt(b)! ? 1 : rowAt(a)! > rowAt(b)! ? -1 : 0));
  const undated = rows
    .filter((row): row is HistoryProduct => row.kind === 'product' && !row.at)
    .sort((a, b) => a.legacyIndex - b.legacyIndex);
  return [...dated, ...undated];
}

export function historyResult(row: HistoryRow): Verdict | 'cant' {
  if (row.kind === 'product') return row.record.verdict;
  return row.item.verdict ?? 'cant';
}
