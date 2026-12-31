'use client';

import { useEffect, useState, type ReactNode } from 'react';
import AuthForm from '@/components/AuthForm';
import BrandLoadingScreen from '@/components/BrandLoadingScreen';
import { readSession } from '@/lib/account/readSession';
import { readSignupUnfinished } from '@/lib/account/readSignupUnfinished';
import { subscribeSignupProgress } from '@/lib/account/signupProgress';
import { supabase } from '@/lib/supabase';

const SESSION_HINT_KEY = 'kyr_has_session_hint';

function readHint(): boolean {
  try {
    return window.localStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function writeHint(on: boolean) {
  try {
    if (on) window.localStorage.setItem(SESSION_HINT_KEY, '1');
    else window.localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // The hint is only a display preference. Auth still decides access.
  }
}

function clearStoredAuthToken() {
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (/^sb-.*-auth-token/.test(key)) window.localStorage.removeItem(key);
    }
  } catch {
    // Best effort after an explicit Sign out if the local sign-out timed out.
  }
}

async function signOutLocally(): Promise<void> {
  let timer: number | undefined;
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = window.setTimeout(() => resolve('timeout'), 2000);
  });
  const signedOut = supabase.auth.signOut({ scope: 'local' }).then(() => 'done' as const).catch(() => 'done' as const);
  const result = await Promise.race([signedOut, timeout]);
  if (timer != null) window.clearTimeout(timer);
  if (result === 'timeout') clearStoredAuthToken();
}

export default function ScannerAuthGate({
  children,
  signedOut,
}: {
  children: ReactNode;
  signedOut?: ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [signupOpen, setSignupOpen] = useState(false);
  const [signupChecked, setSignupChecked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const sync = () => {
      void readSession().then(async (result) => {
        const userId = result.data.session?.user.id;
        if (!userId) {
          if (!cancelled) {
            setSignupOpen(false);
            setSignupChecked(true);
          }
          return;
        }
        const unfinished = await readSignupUnfinished(userId);
        if (!cancelled) {
          setSignupOpen(unfinished);
          setSignupChecked(true);
        }
      });
    };
    sync();
    const stop = subscribeSignupProgress(sync);
    const { data } = supabase.auth.onAuthStateChange(() => { sync(); });
    return () => {
      cancelled = true;
      stop();
      data.subscription.unsubscribe();
    };
  }, [attempt]);

  useEffect(() => {
    let cancelled = false;
    const settle = (sessionPresent: boolean, transient: boolean) => {
      if (cancelled) return;
      if (sessionPresent) {
        writeHint(true);
        setSignedIn(true);
        setRecovering(false);
        setReady(true);
        return;
      }
      if (transient && readHint()) {
        setSignedIn(false);
        setRecovering(true);
        setReady(true);
        return;
      }
      writeHint(false);
      setSignedIn(false);
      setRecovering(false);
      setReady(true);
    };

    void readSession().then((result) => {
      const transient = result.timedOut || Boolean(result.error);
      settle(Boolean(result.data.session), transient && !result.data.session);
    }).catch(() => {
      settle(false, true);
    });

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        writeHint(false);
        setSignedIn(false);
        setRecovering(false);
        setReady(true);
        return;
      }
      if (session) {
        writeHint(true);
        setSignedIn(true);
        setRecovering(false);
        setReady(true);
      }
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, [attempt]);

  if (!ready || (signedIn && !signupChecked)) {
    return (
      <main style={{ minHeight: '100dvh', background: '#faf7f2', paddingTop: 'env(safe-area-inset-top)' }}>
        <BrandLoadingScreen />
      </main>
    );
  }

  if (recovering) {
    return (
      <main style={{ minHeight: '100dvh', background: '#faf7f2', padding: '2.5rem 1.25rem', paddingTop: 'env(safe-area-inset-top)' }}>
        <BrandLoadingScreen subtitle="Still signing you back in…" />
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, marginTop: 8 }}>
          <button
            type="button"
            onClick={() => {
              setReady(false);
              setRecovering(false);
              setAttempt((value) => value + 1);
            }}
            style={{
              minHeight: 44,
              padding: '0 22px',
              border: 'none',
              borderRadius: 999,
              background: '#2d4a3e',
              color: '#fff',
              fontWeight: 700,
              fontFamily: 'inherit',
            }}
          >
            Try again
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              minHeight: 40,
              border: 'none',
              background: 'transparent',
              color: '#2d4a3e',
              fontWeight: 700,
              fontFamily: 'inherit',
            }}
          >
            Reload
          </button>
          <button
            type="button"
            onClick={() => {
              writeHint(false);
              void signOutLocally().finally(() => {
                setRecovering(false);
                setSignedIn(false);
                setReady(true);
              });
            }}
            style={{
              minHeight: 40,
              border: 'none',
              background: 'transparent',
              color: '#5c574e',
              fontWeight: 600,
              fontFamily: 'inherit',
            }}
          >
            Sign out
          </button>
        </div>
      </main>
    );
  }

  if (!signedIn) return signedOut ?? <AuthForm showBackLink={false} />;
  if (signupOpen) return <AuthForm showBackLink={false} initialMode="signup" />;
  return children;
}
