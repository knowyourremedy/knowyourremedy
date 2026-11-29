'use client';

import { useEffect, useState } from 'react';
import { fetchCleanPicks, type CleanPickRow } from '@/lib/clean-picks/supabaseCleanPicks';

export type CleanPicksState = {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  rows: CleanPickRow[];
};

export function useCleanPicks(): CleanPicksState {
  const [state, setState] = useState<CleanPicksState>({
    status: 'loading',
    error: null,
    rows: [],
  });

  useEffect(() => {
    let cancelled = false;
    fetchCleanPicks().then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        setState({ status: 'error', error: result.error, rows: [] });
        return;
      }
      setState({ status: 'ready', error: null, rows: result.rows });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
