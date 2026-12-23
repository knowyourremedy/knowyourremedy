import { supabase } from '@/lib/supabase';

type SessionResult = Awaited<ReturnType<typeof supabase.auth.getSession>>;

export type SessionRead = {
  data: SessionResult['data'];
  error: SessionResult['error'];
  timedOut: boolean;
};

const SESSION_TIMEOUT_MS = 8000;

let inflight: Promise<SessionRead> | null = null;

function timeoutRead(): SessionRead {
  return {
    data: { session: null },
    error: null,
    timedOut: true,
  };
}

/** One in-flight session read. A timeout clears the shared promise so a later retry can start fresh. */
export function readSession(): Promise<SessionRead> {
  if (!inflight) {
    const pending: Promise<SessionRead> = supabase.auth.getSession()
      .then((result) => ({ ...result, timedOut: false }))
      .catch((error: unknown): SessionRead => ({
        data: { session: null },
        error: error as SessionResult['error'],
        timedOut: false,
      }));
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<SessionRead>((resolve) => {
      timer = setTimeout(() => resolve(timeoutRead()), SESSION_TIMEOUT_MS);
    });
    inflight = Promise.race([pending, timeout]).finally(() => {
      if (timer) clearTimeout(timer);
      inflight = null;
    });
  }
  return inflight;
}
