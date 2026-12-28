import type { RatingRecord } from '@/lib/ratingRecord';
import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import { isParkedBrowseRecord } from '@/lib/scan-preview/parkedBrowseIds';
import type { PreviouslyScannedItem, ViewedEntry } from '@/lib/scan-preview/previewClient';
import { catalogHistoryFront, isCatalogFrontUrl } from '@/lib/scan/catalogFrontPhoto';
import { barcodeDigits, digitsOnly, normalizeHistoryTitle } from '@/lib/scan/historyDedupe';

export type HistoryProduct = {
  kind: 'product';
  record: RatingRecord;
  at?: string;
  legacyIndex: number;
  front?: string;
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

function frontOf(row: HistoryRow): string {
  if (row.kind === 'scan') return row.item.front;
  return row.front ?? '';
}

/** A catalog pack photo wins. Otherwise keep the newer local thumb, then the older one. */
function preferFront(newer: string, older: string): string {
  if (isCatalogFrontUrl(newer)) return newer;
  if (isCatalogFrontUrl(older)) return older;
  return newer || older;
}

function productFront(record: RatingRecord, localFront?: string): string | undefined {
  const catalog = catalogHistoryFront(record);
  if (catalog) return catalog;
  if (localFront) return localFront;
  return undefined;
}

function rowKeys(row: HistoryRow): string[] {
  if (row.kind === 'product') {
    const keys = [`id:${row.record.id}`];
    for (const digits of barcodeDigits(row.record.barcode)) keys.push(`upc:${digits}`);
    return keys;
  }
  const upc = digitsOnly(row.item.upc);
  if (upc) return [`upc:${upc}`];
  const title = normalizeHistoryTitle(row.item.title);
  if (title) return [`title:${title}`];
  return [`scan:${row.item.id}`];
}

function preferHistoryRow(newer: HistoryRow, older: HistoryRow): HistoryRow {
  const at = later(rowAt(newer), rowAt(older));
  const front = preferFront(frontOf(newer), frontOf(older));
  const product = newer.kind === 'product' ? newer : older.kind === 'product' ? older : null;
  if (product) {
    return {
      ...product,
      at,
      legacyIndex: at ? -1 : product.legacyIndex,
      front: front || product.front,
    };
  }
  if (newer.kind !== 'scan') return newer;
  return { kind: 'scan', item: { ...newer.item, front: front || newer.item.front } };
}

export function collapseHistoryRows(rows: HistoryRow[]): HistoryRow[] {
  const dated = rows.filter((row) => rowAt(row)).sort((a, b) => (rowAt(a)! < rowAt(b)! ? 1 : -1));
  const undated = rows.filter((row) => !rowAt(row));
  const slots: Array<HistoryRow | null> = [];
  const owner = new Map<string, number>();
  for (const row of [...dated, ...undated]) {
    const keys = rowKeys(row);
    const hits = [...new Set(keys.map((key) => owner.get(key)).filter((index): index is number => index != null && slots[index] != null))];
    if (hits.length === 0) {
      const index = slots.length;
      slots.push(row);
      for (const key of keys) owner.set(key, index);
      continue;
    }
    const target = hits[0];
    let merged = slots[target] as HistoryRow;
    merged = preferHistoryRow(merged, row);
    for (const other of hits.slice(1)) {
      const extra = slots[other];
      if (extra) merged = preferHistoryRow(merged, extra);
      slots[other] = null;
    }
    slots[target] = merged;
    for (const key of [...rowKeys(merged), ...keys]) owner.set(key, target);
  }
  return slots.filter((row): row is HistoryRow => row != null);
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
    const already = products.get(record.id);
    const front = productFront(record, isCatalogFrontUrl(entry.front) ? entry.front : already?.front);
    if (already) {
      const at = later(already.at, entry.at);
      products.set(record.id, {
        ...already,
        at,
        legacyIndex: at ? -1 : already.legacyIndex,
        front: front || already.front,
      });
      continue;
    }
    products.set(record.id, {
      kind: 'product',
      record,
      at: entry.at,
      legacyIndex: entry.at ? -1 : legacyIndex,
      ...(front ? { front } : {}),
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
    const front = productFront(upgraded, item.front);
    if (!existing) {
      products.set(upgraded.id, {
        kind: 'product',
        record: upgraded,
        at: item.at,
        legacyIndex: -1,
        ...(front ? { front } : {}),
      });
      continue;
    }
    const at = later(existing.at, item.at);
    products.set(upgraded.id, {
      ...existing,
      at,
      legacyIndex: at ? -1 : existing.legacyIndex,
      front: preferFront(front ?? '', existing.front ?? ''),
    });
  }

  const rows = [...products.values(), ...scans];
  const dated = rows
    .filter((row) => rowAt(row))
    .sort((a, b) => (rowAt(a)! < rowAt(b)! ? 1 : rowAt(a)! > rowAt(b)! ? -1 : 0));
  const undated = rows
    .filter((row): row is HistoryProduct => row.kind === 'product' && !row.at)
    .sort((a, b) => a.legacyIndex - b.legacyIndex);
  return collapseHistoryRows([...dated, ...undated]);
}

export function historyResult(row: HistoryRow): Verdict | 'cant' {
  if (row.kind === 'product' ? row.record.honestNote === 'Not rated yet' : row.item.honestNote === 'Not rated yet') return 'cant';
  if (row.kind === 'product') return row.record.verdict;
  return row.item.verdict ?? 'cant';
}

/** Local rows that collapsed into this visible History card. Cabinet stars stay. */
export function historyRemovalTargets(
  row: HistoryRow,
  viewed: readonly ViewedEntry[],
  scanned: readonly PreviouslyScannedItem[],
  find: (id: string) => RatingRecord | undefined,
  upgrades: ReadonlyMap<string, RatingRecord | null>,
): { viewedIds: string[]; scanIds: string[] } {
  type Source = { viewedId?: string; scanId?: string; keys: string[] };
  const sources: Source[] = [];
  for (const entry of viewed) {
    const record = find(entry.id);
    if (!record || isParkedBrowseRecord(record)) continue;
    sources.push({
      viewedId: entry.id,
      keys: rowKeys({ kind: 'product', record, legacyIndex: 0 }),
    });
  }
  for (const item of scanned) {
    const upgraded = item.verdict === null ? upgrades.get(item.id) : undefined;
    if (upgraded) {
      sources.push({
        scanId: item.id,
        keys: rowKeys({ kind: 'product', record: upgraded, legacyIndex: -1, front: item.front }),
      });
      continue;
    }
    sources.push({ scanId: item.id, keys: rowKeys({ kind: 'scan', item }) });
  }

  const keys = new Set(rowKeys(row));
  const chosen = new Set<number>();
  let grew = true;
  while (grew) {
    grew = false;
    sources.forEach((source, index) => {
      if (chosen.has(index)) return;
      if (!source.keys.some((key) => keys.has(key))) return;
      chosen.add(index);
      for (const key of source.keys) keys.add(key);
      grew = true;
    });
  }

  const viewedIds: string[] = [];
  const scanIds: string[] = [];
  sources.forEach((source, index) => {
    if (!chosen.has(index)) return;
    if (source.viewedId && !viewedIds.includes(source.viewedId)) viewedIds.push(source.viewedId);
    if (source.scanId && !scanIds.includes(source.scanId)) scanIds.push(source.scanId);
  });
  return { viewedIds, scanIds };
}

export function remoteHistoryIds(viewedIds: readonly string[], scanIds: readonly string[]): string[] {
  return [...viewedIds.map((id) => `viewed:${id}`), ...scanIds];
}
