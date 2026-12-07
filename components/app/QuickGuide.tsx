'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '@/lib/supabase';
import { guideSeen, markGuideSeen, queuedGuide } from '@/lib/account/guideStore';

const ROYAL = '#1D4ED8';
const INK = '#1e3a8a';
const OPEN_EVENT = 'kyr-open-guide';

const CARDS = [
  {
    title: 'Scan or Search',
    body: 'Scan in-store, or search any product by name.',
  },
  {
    title: 'Instant Grade',
    body: 'Snap a label in-store, or grade screenshots from Search when shopping online.',
  },
  {
    title: 'Your Cabinet',
    body: "Save products and tap any ingredient to see why it's flagged.",
  },
];

export function openQuickGuide() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export default function QuickGuide() {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const forced = useRef(false);
  const scopeRef = useRef('');

  useEffect(() => {
    let cancelled = false;
    const consider = async () => {
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user?.id;
      if (!userId || cancelled) return;
      const pending = queuedGuide();
      if (pending && !guideSeen(pending)) {
        scopeRef.current = pending;
        setIndex(0);
        setOpen(true);
      }
    };
    void consider();
    const onOpen = () => {
      forced.current = true;
      void supabase.auth.getSession().then(({ data }) => {
        const userId = data.session?.user?.id ?? 'signed-out';
        scopeRef.current = `user:${userId}`;
        setIndex(0);
        setOpen(true);
      });
    };
    const { data: auth } = supabase.auth.onAuthStateChange(() => { void consider(); });
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      cancelled = true;
      auth.subscription.unsubscribe();
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    window.history.pushState({ ...(window.history.state && typeof window.history.state === 'object' ? window.history.state : {}), kyrGuide: true }, '');
    let fromPop = false;
    const onPop = () => {
      fromPop = true;
      if (scopeRef.current && !forced.current) markGuideSeen(scopeRef.current);
      forced.current = false;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (scopeRef.current && !forced.current) markGuideSeen(scopeRef.current);
        forced.current = false;
        setOpen(false);
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll<HTMLElement>('button, a')];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('popstate', onPop);
    document.addEventListener('keydown', onKey);
    dialogRef.current?.querySelector('button')?.focus();
    return () => {
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('keydown', onKey);
      const state = window.history.state as { kyrGuide?: boolean } | null;
      if (!fromPop && state?.kyrGuide) window.history.back();
    };
  }, [open]);

  function finish() {
    if (scopeRef.current && !forced.current) markGuideSeen(scopeRef.current);
    forced.current = false;
    setOpen(false);
  }

  if (!open || typeof document === 'undefined') return null;
  const card = CARDS[index];
  const last = index === CARDS.length - 1;

  return createPortal(
    <div
      role="presentation"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1300,
        background: 'rgba(15, 23, 42, 0.45)',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        paddingTop: 'env(safe-area-inset-top)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        boxSizing: 'border-box',
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Quick guide"
        style={{
          width: 'min(520px, 100%)',
          maxWidth: '100%',
          boxSizing: 'border-box',
          background: '#eff6ff',
          color: INK,
          border: `1px solid ${ROYAL}`,
          borderRadius: '18px 18px 0 0',
          padding: '18px 16px 16px',
        }}
      >
        <p style={{ margin: 0, color: ROYAL, fontWeight: 800, fontSize: '0.78rem', letterSpacing: '0.04em' }}>QUICK GUIDE</p>
        <h2 style={{ margin: '0.35rem 0 0.4rem', fontSize: '1.25rem' }}>{card.title}</h2>
        <p style={{ margin: 0, lineHeight: 1.45, fontSize: '1rem' }}>{card.body}</p>
        <div style={{ display: 'flex', gap: 6, marginTop: 16 }} aria-hidden="true">
          {CARDS.map((item, dot) => (
            <span key={item.title} style={{ width: 8, height: 8, borderRadius: 99, background: dot === index ? ROYAL : '#bfdbfe' }} />
          ))}
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
          <button type="button" onClick={finish} style={quiet}>Skip</button>
          <button type="button" onClick={() => { if (last) finish(); else setIndex((value) => value + 1); }} style={primary}>
            {last ? 'Done' : 'Next'}
          </button>
        </div>
        <a href="/help" style={{ display: 'inline-block', marginTop: 12, color: ROYAL, fontWeight: 700, fontSize: '0.85rem' }}>Help</a>
      </div>
    </div>,
    document.body,
  );
}

const quiet = {
  flex: 1,
  minHeight: 46,
  borderRadius: 999,
  border: `1px solid ${ROYAL}`,
  background: '#fff',
  color: INK,
  fontWeight: 700,
  fontSize: 16,
  fontFamily: 'inherit',
} as const;

const primary = {
  flex: 1,
  minHeight: 46,
  borderRadius: 999,
  border: 'none',
  background: ROYAL,
  color: '#fff',
  fontWeight: 700,
  fontSize: 16,
  fontFamily: 'inherit',
} as const;
