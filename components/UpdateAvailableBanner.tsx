'use client';

import { useEffect, useRef, useState } from 'react';

const DISMISS_KEY = 'kyr_update_dismissed_version';
const MIN_GAP_MS = 30_000;
const VISIBLE_POLL_MS = 5 * 60 * 1000;

const ROYAL = '#1D4ED8';
const ROYAL_EDGE = '#1E3A8A';
const WHITE = '#ffffff';

type VersionPayload = { version?: unknown };

/** A production version newer than the one this page loaded, and not dismissed. */
export function nextUpdateOffer(
  loaded: string | null,
  fetched: string,
  dismissed: string | null,
): string | null {
  const version = fetched.trim();
  if (!version || version === 'dev') return null;
  if (!loaded || loaded === 'dev' || version === loaded) return null;
  if (dismissed && dismissed === version) return null;
  return version;
}

async function readVersion(): Promise<string | null> {
  try {
    const response = await fetch('/api/version', { cache: 'no-store' });
    if (!response.ok) return null;
    const body = (await response.json()) as VersionPayload;
    return typeof body.version === 'string' ? body.version : null;
  } catch {
    return null;
  }
}

function dismissedVersion(): string | null {
  try {
    return window.localStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

export default function UpdateAvailableBanner() {
  const loadedRef = useRef<string | null>(null);
  const lastCheckRef = useRef(0);
  const generationRef = useRef(0);
  const [offer, setOffer] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;

    async function check(bypassGap = false) {
      const now = Date.now();
      if (!bypassGap && now - lastCheckRef.current < MIN_GAP_MS) return;
      const token = ++generationRef.current;
      lastCheckRef.current = now;
      const fetched = await readVersion();
      if (cancelled || token !== generationRef.current || fetched == null) return;
      if (loadedRef.current == null) {
        loadedRef.current = fetched;
        return;
      }
      setOffer(nextUpdateOffer(loadedRef.current, fetched, dismissedVersion()));
    }

    function armPoll() {
      if (timer || document.visibilityState !== 'visible') return;
      timer = window.setInterval(() => { void check(); }, VISIBLE_POLL_MS);
    }

    function onVisibility() {
      if (document.visibilityState !== 'visible') {
        window.clearInterval(timer);
        timer = 0;
        return;
      }
      armPoll();
      void check();
    }

    function onFocus() {
      void check();
    }

    armPoll();
    void check(true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  if (!offer) return null;
  const version = offer;

  function refresh() {
    window.location.reload();
  }

  function dismiss() {
    try {
      window.localStorage.setItem(DISMISS_KEY, version);
    } catch {
      // Hide for this visit even when storage is blocked.
    }
    setOffer(null);
  }

  return (
    <div
      role="region"
      aria-label="Update available"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1200,
        background: ROYAL,
        color: WHITE,
        paddingTop: 'env(safe-area-inset-top)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
        borderBottom: `1px solid ${ROYAL_EDGE}`,
        boxShadow: '0 4px 14px rgba(29, 78, 216, 0.32)',
      }}
    >
      <div style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        minHeight: 34,
        padding: '0 40px',
        fontSize: '0.84rem',
        fontWeight: 600,
        lineHeight: 1,
        letterSpacing: '0.01em',
      }}>
        <span>Update available</span>
        <button
          type="button"
          onClick={refresh}
          style={{
            background: WHITE,
            color: ROYAL,
            boxShadow: '0 1px 2px rgba(15, 23, 42, 0.18)',
            border: 'none',
            borderRadius: 999,
            padding: '5px 11px',
            fontWeight: 700,
            fontSize: '0.78rem',
            letterSpacing: '0.01em',
            lineHeight: 1,
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          Refresh
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss"
          style={{
            position: 'absolute',
            right: 4,
            top: '50%',
            transform: 'translateY(-50%)',
            width: 32,
            height: 32,
            background: 'transparent',
            border: 'none',
            color: WHITE,
            fontSize: '1.15rem',
            lineHeight: 1,
            cursor: 'pointer',
            fontFamily: 'inherit',
            padding: 0,
          }}
        >
          ×
        </button>
      </div>
    </div>
  );
}
