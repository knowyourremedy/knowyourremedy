'use client';

import { useEffect, useMemo, useState } from 'react';
import type { RatingRecord } from '@/lib/ratingRecord';
import { categoriesFromRecords } from '@/lib/scan-preview/previewClient';
import { fetchSearchIndex } from '@/lib/search/searchIndex';

export type SearchIndexStatus = 'loading' | 'ready' | 'error';

export function useSearchIndex(): {
  status: SearchIndexStatus;
  error: string | null;
  records: RatingRecord[];
  byId: ReadonlyMap<string, RatingRecord>;
  categories: string[];
} {
  const [status, setStatus] = useState<SearchIndexStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [records, setRecords] = useState<RatingRecord[]>([]);

  useEffect(() => {
    let cancelled = false;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.error('search cache failed', err instanceof Error ? err.message : 'unknown');
      });
    }
    fetchSearchIndex().then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setRecords([]);
        setError(result.error);
        setStatus('error');
        return;
      }
      setRecords(result.records);
      setError(null);
      setStatus('ready');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const byId = useMemo(() => {
    const map = new Map<string, RatingRecord>();
    for (const record of records) {
      map.set(record.id, record);
      if (record.formulaId && !map.has(record.formulaId)) map.set(record.formulaId, record);
    }
    return map;
  }, [records]);

  const categories = useMemo(() => categoriesFromRecords(records), [records]);

  return { status, error, records, byId, categories };
}
