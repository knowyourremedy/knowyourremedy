import { lastActiveDue, lastActiveLanded } from '@/lib/account/lastActiveGate';
import { readSession } from '@/lib/account/readSession';
import { supabase } from '@/lib/supabase';

const SAVED_KEY = 'kyr_last_active_at';

export { lastUsedLine, localDay } from '@/lib/account/lastUsed';

/** At most one profile write per hour, and only after the stored time actually moves. */
export async function touchLastActive(): Promise<void> {
  if (typeof window === 'undefined') return;
  let saved: string | null = null;
  try {
    saved = window.localStorage.getItem(SAVED_KEY);
  } catch {
    saved = null;
  }
  if (!lastActiveDue(saved, Date.now())) return;
  const { data } = await readSession();
  const id = data.session?.user?.id;
  if (!id) return;
  const sent = new Date().toISOString();
  const { data: row, error } = await supabase
    .from('profiles')
    .update({ last_active_at: sent })
    .eq('id', id)
    .select('last_active_at')
    .maybeSingle();
  if (error || !row) return;
  const returned = typeof row.last_active_at === 'string' ? row.last_active_at : null;
  if (!lastActiveLanded(sent, returned)) return;
  try {
    window.localStorage.setItem(SAVED_KEY, returned ?? sent);
  } catch {
    // The write landed. The next open can try again if this browser could not remember it.
  }
}
