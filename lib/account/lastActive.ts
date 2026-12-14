import { readSession } from '@/lib/account/readSession';
import { supabase } from '@/lib/supabase';
import { localDay } from '@/lib/account/lastUsed';

const DAY_KEY = 'kyr_last_active_day';

export { lastUsedLine, localDay } from '@/lib/account/lastUsed';

/** At most one profile write per local day. The database also keeps one UTC day. */
export async function touchLastActive(): Promise<void> {
  if (typeof window === 'undefined') return;
  const today = localDay();
  try {
    if (window.localStorage.getItem(DAY_KEY) === today) return;
  } catch {
    // Private mode can block storage. The server still refuses a second write today.
  }
  const { data } = await readSession();
  const id = data.session?.user?.id;
  if (!id) return;
  const { data: row, error } = await supabase
    .from('profiles')
    .update({ last_active_at: new Date().toISOString() })
    .eq('id', id)
    .select('id')
    .maybeSingle();
  if (error || !row) return;
  try {
    window.localStorage.setItem(DAY_KEY, today);
  } catch {
    // The write already landed. The next attempt is still guarded on the server.
  }
}
