'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { readSession } from '@/lib/account/readSession';
import { supabase } from '@/lib/supabase';
import { guideSeen, markGuideSeen, queuedGuide } from '@/lib/account/guideStore';

const ROYAL = '#1D4ED8';
const INK = '#1e3a8a';
const OPEN_EVENT = 'kyr-open-guide';

const PAGES = [
  { key: 'scan', title: 'Scan', body: 'Scan a barcode in-store for a grade.' },
  { key: 'history', title: 'History', body: 'Your past scans and pages viewed.' },
  { key: 'search', title: 'Search', body: 'Look up a product by name.' },
  { key: 'cabinet', title: 'Cabinet', body: "Save products and tap an ingredient to see why it's flagged." },
] as const;

export function openQuickGuide() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export default function QuickGuide() {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const forced = useRef(false);
  const scopeRef = useRef('');

  useEffect(() => {
    let cancelled = false;
    const consider = async () => {
      const { data } = await readSession();
      const userId = data.session?.user?.id;
      if (!userId || cancelled) return;
      const pending = queuedGuide();
      if (pending && !guideSeen(pending)) {
        scopeRef.current = pending;
        setOpen(true);
      }
    };
    void consider();
    const onOpen = () => {
      forced.current = true;
      void readSession().then(({ data }) => {
        const userId = data.session?.user?.id ?? 'signed-out';
        scopeRef.current = `user:${userId}`;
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
          maxHeight: '100%',
          minHeight: 0,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          boxSizing: 'border-box',
          background: '#eff6ff',
          color: INK,
          border: `1px solid ${ROYAL}`,
          borderRadius: '18px 18px 0 0',
          padding: '18px 16px 16px',
        }}
      >
        <p style={{ margin: 0, color: ROYAL, fontWeight: 800, fontSize: '0.78rem', letterSpacing: '0.04em' }}>QUICK GUIDE</p>
        <h2 style={{ margin: '0.35rem 0 0.85rem', fontSize: '1.35rem', lineHeight: 1.2, fontWeight: 750 }}>What each page is for</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {PAGES.map((page) => (
            <div key={page.key} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <PageMark kind={page.key} />
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, fontWeight: 800, fontSize: '1rem', lineHeight: 1.25 }}>{page.title}</p>
                <p style={{ margin: '0.15rem 0 0', fontSize: '0.95rem', lineHeight: 1.4 }}>{page.body}</p>
              </div>
            </div>
          ))}
        </div>
        <div style={{
          marginTop: 16,
          background: '#fff',
          border: `1.5px solid ${ROYAL}`,
          borderRadius: 14,
          padding: '12px 14px',
        }}>
          <p style={{ margin: 0, fontWeight: 800, fontSize: '1rem', lineHeight: 1.3 }}>Not in our catalog?</p>
          <p style={{ margin: '0.3rem 0 0', fontWeight: 800, fontSize: '1rem', lineHeight: 1.3 }}>You still get an answer.</p>
          <p style={{ margin: '0.35rem 0 0', fontSize: '0.95rem', lineHeight: 1.4 }}>
            Snap a label on Scan for an Instant Grade, or grade screenshots from Search — even if we don&apos;t have the product or barcode yet.
          </p>
        </div>
        <button type="button" onClick={finish} style={done}>Done</button>
        <a href="/help" style={{ display: 'inline-block', marginTop: 12, color: ROYAL, fontWeight: 700, fontSize: '0.85rem' }}>Help</a>
      </div>
    </div>,
    document.body,
  );
}

function PageMark({ kind }: { kind: (typeof PAGES)[number]['key'] }) {
  const stroke = ROYAL;
  return (
    <span aria-hidden="true" style={{ flex: '0 0 28px', width: 28, height: 28, color: ROYAL, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {kind === 'scan' ? (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <path d="M8 5H6.2A1.2 1.2 0 0 0 5 6.2V8" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M16 5h1.8A1.2 1.2 0 0 1 19 6.2V8" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M19 16v1.8a1.2 1.2 0 0 1-1.2 1.2H16" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M8 19H6.2A1.2 1.2 0 0 1 5 17.8V16" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M5.5 12h13" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      ) : null}
      {kind === 'history' ? (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="7.2" stroke={stroke} strokeWidth="1.6" />
          <path d="M12 8.2V12l2.6 1.8" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
      {kind === 'search' ? (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <circle cx="11" cy="11" r="6.2" stroke={stroke} strokeWidth="1.6" />
          <path d="M15.8 15.8L20 20" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      ) : null}
      {kind === 'cabinet' ? (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
          <rect x="4.2" y="4.8" width="15.6" height="15.2" rx="1.4" stroke={stroke} strokeWidth="1.6" />
          <path d="M12 4.8v15.2" stroke={stroke} strokeWidth="1.6" />
          <path d="M4.2 8.6h15.6" stroke={stroke} strokeWidth="1.6" />
          <circle cx="9.8" cy="14.2" r="0.75" fill={stroke} />
          <circle cx="14.2" cy="14.2" r="0.75" fill={stroke} />
        </svg>
      ) : null}
    </span>
  );
}

const done = {
  width: '100%',
  marginTop: 16,
  minHeight: 46,
  borderRadius: 999,
  border: 'none',
  background: ROYAL,
  color: '#fff',
  fontWeight: 700,
  fontSize: 16,
  fontFamily: 'inherit',
  cursor: 'pointer',
} as const;
