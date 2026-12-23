import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Verdict } from '@/lib/clean-picks/verdictLabels';

const TABLE = 'clean_picks';

export type CleanPickRow = {
  id: string;
  name: string;
  category: string;
  rank: number;
  why: string;
  verdict: Verdict | null;
  rating_record_id: string | null;
};

export type CleanPickReadResult =
  | { ok: true; rows: CleanPickRow[] }
  | { ok: false; error: string };

const MISSING_ENV =
  'Clean Picks are unavailable. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.';

let client: SupabaseClient | null = null;

function cleanPicksClient(): { client: SupabaseClient } | { error: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.error(MISSING_ENV);
    return { error: MISSING_ENV };
  }
  if (!client) {
    try {
      client = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Could not open Clean Picks.';
      console.error(error);
      return { error };
    }
  }
  return { client };
}

function isVerdict(value: unknown): value is Verdict {
  return value === 'clean' || value === 'caution' || value === 'avoid';
}

export function mapCleanPickRow(row: Record<string, unknown>): CleanPickRow | null {
  if (typeof row.id !== 'string' || typeof row.name !== 'string') return null;
  if (typeof row.category !== 'string' || typeof row.why !== 'string') return null;
  const rank = typeof row.rank === 'number' ? row.rank : Number(row.rank);
  if (!Number.isInteger(rank)) return null;
  let verdict: Verdict | null = null;
  if (row.verdict != null) {
    if (!isVerdict(row.verdict)) return null;
    verdict = row.verdict;
  }
  const ratingRecordId = row.rating_record_id == null
    ? null
    : typeof row.rating_record_id === 'string'
      ? row.rating_record_id
      : null;
  if (row.rating_record_id != null && ratingRecordId === null) return null;
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    rank,
    why: row.why,
    verdict,
    rating_record_id: ratingRecordId,
  };
}

export async function fetchCleanPicks(): Promise<CleanPickReadResult> {
  const opened = cleanPicksClient();
  if ('error' in opened) return { ok: false, error: opened.error };
  const { data, error } = await opened.client
    .from(TABLE)
    .select('id, name, category, rank, why, verdict, rating_record_id')
    .order('category', { ascending: true })
    .order('rank', { ascending: true });
  if (error) {
    const message = `clean_picks read failed: ${error.message}`;
    console.error(message);
    return { ok: false, error: message };
  }
  const rows: CleanPickRow[] = [];
  for (const item of data ?? []) {
    if (!item || typeof item !== 'object') {
      console.error('clean_picks row was not an object');
      continue;
    }
    const mapped = mapCleanPickRow(item as unknown as Record<string, unknown>);
    if (!mapped) {
      console.error('clean_picks row did not match the editorial shape', (item as { id?: unknown }).id);
      continue;
    }
    rows.push(mapped);
  }
  return { ok: true, rows };
}
