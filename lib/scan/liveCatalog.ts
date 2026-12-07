import type { RatingRecord } from '@/lib/ratingRecord';
import { barcodeCandidates } from '@/lib/scan/barcodeCandidates';
import { catalogHistoryFront } from '@/lib/scan/catalogFrontPhoto';
import { isParkedBrowseRecord } from '@/lib/scan-preview/parkedBrowseIds';

/** Digit forms for one scanned or stored code, including UPC-A and EAN-13. */
export function barcodeLookupKeys(code: string): string[] {
  return barcodeCandidates(code);
}

/** True when a stored barcode token is the same product code, with or without a leading zero. */
export function storedBarcodeMatches(stored: string | null | undefined, code: string): boolean {
  const wanted = new Set(barcodeLookupKeys(code));
  if (wanted.size === 0) return false;
  for (const token of (stored ?? '').split(/\s+/)) {
    for (const key of barcodeLookupKeys(token)) {
      if (wanted.has(key)) return true;
    }
  }
  return false;
}

export function findCatalogBarcode(
  records: readonly Pick<RatingRecord, 'barcode'>[],
  code: string,
): number {
  return records.findIndex((record) => storedBarcodeMatches(record.barcode, code));
}

function withLiveCatalogFront(record: RatingRecord, liveById: ReadonlyMap<string, RatingRecord>): RatingRecord {
  if (catalogHistoryFront(record)) return record;
  const live = liveById.get(record.id);
  const front = live ? catalogHistoryFront(live) : '';
  if (!front || !live?.productImage) return record;
  return { ...record, productImage: live.productImage };
}

/**
 * Append live provisional rows that are not already in the static index.
 * Same id, or the same barcode in either UPC-A or EAN-13 form, stays one row.
 * A live catalog front photo is copied onto that existing row. The index itself has no productImage.
 */
export function mergeProvisionalRecords(
  base: readonly RatingRecord[],
  live: readonly RatingRecord[],
): RatingRecord[] {
  const liveById = new Map(live.filter((record) => record.id).map((record) => [record.id, record]));
  const painted = base.map((record) => withLiveCatalogFront(record, liveById));
  const ids = new Set(painted.map((record) => record.id));
  const barcodes = new Set<string>();
  for (const record of painted) {
    for (const token of (record.barcode ?? '').split(/\s+/)) {
      for (const key of barcodeLookupKeys(token)) barcodes.add(key);
    }
  }
  const extra: RatingRecord[] = [];
  for (const record of live) {
    if (!record.id || ids.has(record.id) || isParkedBrowseRecord(record)) continue;
    const keys = (record.barcode ?? '').split(/\s+/).flatMap((token) => barcodeLookupKeys(token));
    if (keys.some((key) => barcodes.has(key))) continue;
    extra.push(record);
    ids.add(record.id);
    for (const key of keys) barcodes.add(key);
  }
  return extra.length === 0 ? painted : [...painted, ...extra];
}
