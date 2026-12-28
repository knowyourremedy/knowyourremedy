'use client';

import { useEffect, useMemo, useState } from 'react';
import type { RatingRecord } from '@/lib/ratingRecord';
import { isParkedBrowseRecord } from '@/lib/scan-preview/parkedBrowseIds';
import {
  categoriesFromRecords,
  withPreviewHonestNote,
} from '@/lib/scan-preview/previewClient';
import { fetchAllRatingRecords } from '@/lib/ratings/supabaseRatings';
import { canonicalBrand } from '@/lib/scan/brandNames';
import { applyApprovedPageLocks } from '@/lib/scan-preview/approvedPageLocks';
import { isSearchIndexStub } from '@/lib/search/searchIndex';

export type RatingCatalogStatus = 'loading' | 'ready' | 'error';

export type RatingCatalog = {
  status: RatingCatalogStatus;
  error: string | null;
  records: RatingRecord[];
  byId: ReadonlyMap<string, RatingRecord>;
  categories: string[];
  count: number;
};

const EMPTY: RatingCatalog = {
  status: 'loading',
  error: null,
  records: [],
  byId: new Map(),
  categories: [],
  count: 0,
};

function withCanonicalBrand(record: RatingRecord): RatingRecord {
  const brand = canonicalBrand(record.brand);
  return brand === record.brand ? record : { ...record, brand };
}

export function presentRatingRecord(record: RatingRecord): RatingRecord {
  try {
    if (record.id.startsWith('dog:')) return withCanonicalBrand(record);
    const shown = withCanonicalBrand(applyApprovedPageLocks(withPreviewHonestNote(record)));
    if (!isSearchIndexStub(record) && record.inactiveIngredients.length > 0) return shown;
    const verdict = record.verdict;
    const next = shown.verdict === verdict ? shown : { ...shown, verdict };
    if (!isSearchIndexStub(record)) return next;
    return next.searchIndexStub ? next : { ...next, searchIndexStub: true };
  } catch (err) {
    console.error('rating display overlay failed', record.id, err);
    return withCanonicalBrand(record);
  }
}

function indexRecords(records: readonly RatingRecord[]): Map<string, RatingRecord> {
  const byId = new Map<string, RatingRecord>();
  for (const record of records) byId.set(record.id, record);
  for (const record of records) {
    if (record.formulaId && !byId.has(record.formulaId)) {
      byId.set(record.formulaId, record);
    }
  }
  return byId;
}

export function useRatingCatalog(): RatingCatalog {
  const [status, setStatus] = useState<RatingCatalogStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [stored, setStored] = useState<RatingRecord[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchAllRatingRecords().then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setStored([]);
        setError(result.error);
        setStatus('error');
        return;
      }
      setStored(result.records.map(presentRatingRecord));
      setError(null);
      setStatus('ready');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return useMemo(() => {
    if (status === 'loading' && stored.length === 0) return EMPTY;
    const records = stored.filter((record) => !isParkedBrowseRecord(record));
    return {
      status,
      error,
      records,
      byId: indexRecords(stored),
      categories: categoriesFromRecords(records),
      count: stored.length,
    };
  }, [error, status, stored]);
}
