'use client';

import { useEffect, useMemo, useState } from 'react';
import type { RatingRecord } from '@/lib/ratingRecord';
import { mergeProvisionalRecords } from '@/lib/scan/liveCatalog';
import { fetchSearchIndex } from '@/lib/search/searchIndex';
import { fetchLiveProvisional } from '@/lib/search/liveProvisional';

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
  const [live, setLive] = useState<RatingRecord[]>([]);
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.error('search cache failed', err instanceof Error ? err.message : 'unknown');
      });
    }
    fetchSearchIndex().then(async (result) => {
      if (cancelled) return;
      if (!result.ok) {
        setRecords([]);
        setError(result.error);
        setStatus('error');
        return;
      }
      const [{ presentRatingRecord }, { categoriesFromRecords }] = await Promise.all([
        import('@/lib/ratings/useRatingCatalog'),
        import('@/lib/scan-preview/previewClient'),
      ]);
      if (cancelled) return;
      const shown = result.records.map(presentRatingRecord);
      setRecords(shown);
      setCategories(categoriesFromRecords(shown));
      setError(null);
      setStatus('ready');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    let lastSuccessAt = 0;
    let signature = '';
    const load = (background: boolean) => {
      if (inFlight) return;
      if (background && lastSuccessAt > 0 && Date.now() - lastSuccessAt < 60_000) return;
      inFlight = true;
      fetchLiveProvisional().then(async (rows) => {
        const { presentRatingRecord } = await import('@/lib/ratings/useRatingCatalog');
        const next = rows.map(presentRatingRecord);
        const nextSignature = JSON.stringify(next);
        lastSuccessAt = Date.now();
        if (!cancelled && nextSignature !== signature) {
          signature = nextSignature;
          setLive(next);
        }
      }).finally(() => {
        inFlight = false;
      });
    };
    load(false);
    const onShow = () => {
      if (document.visibilityState === 'visible') load(true);
    };
    const onFocus = () => load(true);
    document.addEventListener('visibilitychange', onShow);
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onShow);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const merged = useMemo(() => mergeProvisionalRecords(records, live), [records, live]);

  const byId = useMemo(() => {
    const map = new Map<string, RatingRecord>();
    for (const record of merged) {
      map.set(record.id, record);
      if (record.formulaId && !map.has(record.formulaId)) map.set(record.formulaId, record);
    }
    return map;
  }, [merged]);

  useEffect(() => {
    if (status !== 'ready') return;
    let cancelled = false;
    void import('@/lib/scan-preview/previewClient').then(({ categoriesFromRecords }) => {
      if (!cancelled) setCategories(categoriesFromRecords(merged));
    });
    return () => {
      cancelled = true;
    };
  }, [merged, status]);

  return { status, error, records: merged, byId, categories };
}
