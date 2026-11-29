'use client';

import { useEffect, useMemo, useState } from 'react';
import type { RatingRecord } from '@/lib/ratingRecord';
import { isParkedBrowseRecord } from '@/lib/scan-preview/parkedBrowseIds';
import {
  categoriesFromRecords,
  withPreviewHonestNote,
} from '@/lib/scan-preview/previewCatalog';
import { fetchAllRatingRecords } from '@/lib/ratings/supabaseRatings';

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

export function presentRatingRecord(record: RatingRecord): RatingRecord {
  try {
    return withPreviewHonestNote(record);
  } catch (err) {
    console.error('rating display overlay failed', record.id, err);
    return record;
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
