import { supabase } from '@/lib/supabase';

type SessionResult = Awaited<ReturnType<typeof supabase.auth.getSession>>;

let inflight: Promise<SessionResult> | null = null;

/** One in-flight session read. A later call starts a new read after this one settles. */
export function readSession(): Promise<SessionResult> {
  if (!inflight) {
    inflight = supabase.auth.getSession().finally(() => {
      inflight = null;
    });
  }
  return inflight;
}
