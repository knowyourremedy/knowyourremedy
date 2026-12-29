'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { readSession } from '@/lib/account/readSession';
import { supabase } from '@/lib/supabase';
import { guideSeen, markGuideSeen, queuedGuide } from '@/lib/account/guideStore';
import { isFoundingPlan, showLiveDeals } from '@/lib/deals/dealsGate';
import { useFamilyProfiles } from '@/components/account/FamilyProfileControls';
import AddDogModal from '@/components/dog/AddDogModal';
import AddFamilyMemberModal from '@/components/account/AddFamilyMemberModal';
import { Paw } from '@/components/dog/DogStrip';

const GREEN = '#2d4a3e';
const TERRACOTTA = '#C5623C';
const OPEN_EVENT = 'kyr-open-guide';

const FEATURES = [
  { key: 'scan', title: 'Scan', color: '#2E7D4F', body: 'Scan a barcode and get a grade in seconds. Tap any ingredient to see why it got its grade.' },
  { key: 'search', title: 'Search', color: '#187C86', body: 'Look up 11,000+ medicines and supplements by name.' },
  { key: 'deals', title: 'Deal$', color: '#E9B93F', body: 'Find live deal$ on Clean products, plus items saved in your Cabinet.' },
  { key: 'history', title: 'History', color: '#80517F', body: "Every scan and product you've viewed, in one place." },
  { key: 'cabinet', title: 'Cabinet', color: '#C5623C', body: 'Save what your family uses, with a Cabinet for each person and dog.' },
] as const;

export function openQuickGuide() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export default function QuickGuide({ dealsPreview = false }: { dealsPreview?: boolean }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<1 | 2>(1);
  const [liveDeals, setLiveDeals] = useState(dealsPreview);
  const [master, setMaster] = useState(false);
  const [dogOpen, setDogOpen] = useState(false);
  const [memberOpen, setMemberOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const forced = useRef(false);
  const scopeRef = useRef('');
  const family = useFamilyProfiles();

  useEffect(() => {
    let cancelled = false;
    const consider = async () => {
      const { data } = await readSession();
      const userId = data.session?.user?.id;
      if (!userId || cancelled) return;
      const pending = queuedGuide();
      if (pending && !guideSeen(pending)) {
        scopeRef.current = pending;
        setPage(1);
        setOpen(true);
      }
      const token = data.session?.access_token;
      let isMaster = false;
      let founding = false;
      if (token) {
        const masterRes = await fetch('/api/master', { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
        if (masterRes?.ok) {
          const body = await masterRes.json() as { master?: unknown };
          isMaster = body.master === true;
        }
        const plan = await supabase.from('profiles').select('plan_status').eq('id', userId).maybeSingle();
        founding = !plan.error && isFoundingPlan(plan.data?.plan_status);
      }
      if (!cancelled) {
        setMaster(isMaster);
        setLiveDeals(showLiveDeals({ isMaster, isFounding: founding, signedIn: Boolean(userId), dealsPreview }));
      }
    };
    void consider();
    const onOpen = () => {
      forced.current = true;
      void readSession().then(({ data }) => {
        const userId = data.session?.user?.id ?? 'signed-out';
        scopeRef.current = `user:${userId}`;
        setPage(1);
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
  }, [dealsPreview]);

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
    setDogOpen(false);
    setMemberOpen(false);
    setOpen(false);
  }

  if (!open || typeof document === 'undefined') return null;
  const cards = FEATURES.filter((feature) => feature.key !== 'deals' || liveDeals);

  return createPortal(
    <div
      role="presentation"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1300,
        background: '#faf7f2',
        display: 'flex',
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
          width: 'min(430px, 100%)',
          maxWidth: '100%',
          height: '100%',
          overflowY: 'auto',
          boxSizing: 'border-box',
          background: '#faf7f2',
          color: '#1a2e27',
          padding: '14px 16px 18px',
          fontFamily: 'var(--font-inter), sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          {page === 2 ? (
            <button type="button" aria-label="Back" onClick={() => setPage(1)} style={{ border: 0, background: 'transparent', color: GREEN, fontSize: 22, fontWeight: 700, padding: 0, lineHeight: 1 }}>←</button>
          ) : <span style={{ width: 22 }} />}
          <span style={{ background: '#fff', border: '1px solid #e4ddd2', borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 750, color: GREEN }}>
            Quick Guide · {page} of 2
          </span>
          <span aria-hidden="true" style={{ display: 'flex', gap: 5 }}>
            <span style={{ width: 7, height: 7, borderRadius: 99, background: page === 1 ? GREEN : '#d5ccb9' }} />
            <span style={{ width: 7, height: 7, borderRadius: 99, background: page === 2 ? GREEN : '#d5ccb9' }} />
          </span>
        </div>

        {page === 1 ? (
          <>
            <h1 style={{ margin: '14px 0 0', fontFamily: 'var(--font-playfair), serif', fontSize: '1.85rem', lineHeight: 1.15, fontWeight: 600 }}>
              Here&apos;s how <span style={{ color: TERRACOTTA }}>it works</span>
            </h1>
            <p style={{ margin: '6px 0 12px', color: '#5c665f', fontSize: '0.92rem' }}>A quick tour to help you know what&apos;s inside.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {cards.map((feature) => (
                <div key={feature.key} style={{
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                  borderRadius: 16,
                  padding: '10px 12px',
                  background: `linear-gradient(135deg, ${feature.color}22, #fff 72%)`,
                  border: `1px solid ${feature.color}33`,
                }}>
                  <span style={{
                    width: 36,
                    height: 36,
                    borderRadius: 12,
                    background: feature.color,
                    color: feature.key === 'deals' ? '#1a2e27' : '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    flex: '0 0 36px',
                  }}>
                    {feature.key === 'deals' ? '$' : <FeatureIcon kind={feature.key} />}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ margin: 0, fontWeight: 800, color: feature.color, fontSize: '0.95rem' }}>{feature.title}</p>
                    <p style={{ margin: '2px 0 0', fontSize: '0.82rem', lineHeight: 1.35, color: '#3a3a3a' }}>{feature.body}</p>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 10, background: GREEN, color: '#fff', borderRadius: 16, padding: '12px 14px' }}>
              <p style={{ margin: 0, fontWeight: 800 }}>Can&apos;t find a product?</p>
              <p style={{ margin: '4px 0 0', fontSize: '0.82rem', lineHeight: 1.4 }}>
                On Scan, tap Instant Grade and photograph the ingredient label. We&apos;ll grade it right away, even if it isn&apos;t in our catalog yet.
              </p>
            </div>
            <button type="button" onClick={() => setPage(2)} style={primary}>Next →</button>
          </>
        ) : (
          <>
            <div style={{ marginTop: 14, background: GREEN, color: '#fff', borderRadius: 18, padding: '16px 14px 14px' }}>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 10 }}>
                {['#f3d2c4', '#d7e4dc', '#e7d7c8'].map((tone) => (
                  <span key={tone} style={{ width: 42, height: 42, borderRadius: '50%', background: tone, border: '2px solid #fff' }} />
                ))}
                <span style={{ width: 42, height: 42, borderRadius: '50%', background: '#e6edf2', border: '2px solid #fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Paw size={20} />
                </span>
              </div>
              <h1 style={{ margin: 0, fontFamily: 'var(--font-playfair), serif', fontSize: '1.45rem', lineHeight: 1.2, fontWeight: 600, textAlign: 'center' }}>
                Add a family member or <span style={{ color: TERRACOTTA }}>even your dog(s)</span> to give each their own Cabinet
              </h1>
            </div>
            <div style={{ marginTop: 12, background: '#fef7e6', border: '1px solid #f0d99a', borderRadius: 14, padding: '12px 14px' }}>
              <p style={{ margin: 0, color: '#5c4a1f', fontSize: '0.9rem', lineHeight: 1.4 }}>
                Yes, really: we grade dog supplements and treats with separate dog rules, sized to your dog&apos;s weight.
              </p>
            </div>
            <button type="button" onClick={() => setDogOpen(true)} style={primary}>Add a dog</button>
            <button type="button" onClick={() => setMemberOpen(true)} style={secondary}>Add a family member</button>
            <button type="button" onClick={finish} style={later}>Maybe later</button>
            <p style={{ margin: '12px 0 0', textAlign: 'center', color: '#5c665f', fontSize: '0.78rem', lineHeight: 1.4 }}>
              You can always add them later from the dropdown on your Cabinet title.
            </p>
          </>
        )}
      </div>
      {dogOpen && family.userId ? (
        <AddDogModal userId={family.userId} onClose={() => setDogOpen(false)} onSaved={() => setDogOpen(false)} />
      ) : null}
      {memberOpen && family.userId ? (
        <AddFamilyMemberModal
          userId={family.userId}
          profiles={family.profiles}
          masterExempt={master}
          onClose={() => setMemberOpen(false)}
          onSaved={() => setMemberOpen(false)}
        />
      ) : null}
    </div>,
    document.body,
  );
}

function FeatureIcon({ kind }: { kind: 'scan' | 'search' | 'history' | 'cabinet' }) {
  const stroke = '#fff';
  if (kind === 'scan') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M8 5H6.2A1.2 1.2 0 0 0 5 6.2V8" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M16 5h1.8A1.2 1.2 0 0 1 19 6.2V8" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M19 16v1.8a1.2 1.2 0 0 1-1.2 1.2H16" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M8 19H6.2A1.2 1.2 0 0 1 5 17.8V16" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
        <path d="M5.5 12h13" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'search') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="11" cy="11" r="6.2" stroke={stroke} strokeWidth="1.8" />
        <path d="M15.8 15.8L20 20" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'history') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="7.2" stroke={stroke} strokeWidth="1.8" />
        <path d="M12 8.2V12l2.6 1.8" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4.2" y="4.8" width="15.6" height="15.2" rx="1.4" stroke={stroke} strokeWidth="1.8" />
      <path d="M12 4.8v15.2" stroke={stroke} strokeWidth="1.8" />
      <path d="M4.2 8.6h15.6" stroke={stroke} strokeWidth="1.8" />
    </svg>
  );
}

const primary = {
  width: '100%',
  marginTop: 12,
  minHeight: 46,
  borderRadius: 999,
  border: 'none',
  background: GREEN,
  color: '#fff',
  fontWeight: 750,
  fontSize: 16,
  fontFamily: 'inherit',
  outline: 'none',
} as const;

const secondary = {
  ...primary,
  marginTop: 8,
  background: '#fff',
  color: GREEN,
  border: `1.5px solid ${GREEN}`,
} as const;

const later = {
  ...primary,
  marginTop: 8,
  background: 'transparent',
  color: GREEN,
  border: 'none',
} as const;
