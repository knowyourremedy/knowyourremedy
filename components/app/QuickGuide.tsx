'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { readSession } from '@/lib/account/readSession';
import { supabase } from '@/lib/supabase';
import { guideSeen, markGuideSeen, queuedGuide } from '@/lib/account/guideStore';
import { DEALS_ACCESS_EVENT } from '@/lib/deals/dealsAccessEvent';
import { isFoundingPlan, showLiveDeals } from '@/lib/deals/dealsGate';
import { useFamilyProfiles } from '@/components/account/FamilyProfileControls';
import AddDogModal from '@/components/dog/AddDogModal';
import AddFamilyMemberModal from '@/components/account/AddFamilyMemberModal';
import { GuideDogArt, GuideHouseholdHero, GuidePawWatermark } from '@/components/app/GuideHouseholdArt';
import { GradeMeaningsPanel } from '@/components/app/GradeMeanings';

const GREEN = '#2d4a3e';
const OPEN_EVENT = 'kyr-open-guide';

const FEATURES = [
  { key: 'scan', title: 'Scan', accent: '#2d4a3e', text: '#2d4a3e', tint: '#e4ece7', border: '#c5d4cb', shadow: 'rgba(45,74,62,.25)', body: 'Scan a barcode and get a grade in seconds. Tap any ingredient to see why it got its grade.' },
  { key: 'search', title: 'Search', accent: '#187C86', text: '#126772', tint: '#def0ef', border: '#c5dfdf', shadow: 'rgba(24,124,134,.24)', body: 'Look up 11,000+ medicines and supplements by name.' },
  { key: 'deals', title: 'Deal$', accent: '#0C9B57', text: '#0B6B3C', tint: '#e5f6ec', border: '#b7e0c6', shadow: 'rgba(12,155,87,.25)', body: 'Find live deal$ on Clean products, plus items saved in your Cabinet.' },
  { key: 'history', title: 'History', accent: '#80517F', text: '#70436f', tint: '#efe5ef', border: '#dfcfe0', shadow: 'rgba(128,81,127,.23)', body: "Every scan and product you've viewed, in one place." },
  { key: 'cabinet', title: 'Cabinet', accent: '#C5623C', text: '#aa4f2d', tint: '#f9e6da', border: '#edd0bf', shadow: 'rgba(197,98,60,.23)', body: 'Save what your family uses, with a Cabinet for each person and dog.' },
] as const;

export function openQuickGuide() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export default function QuickGuide({ dealsPreview = false }: { dealsPreview?: boolean }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState<1 | 2 | 3>(1);
  const [liveDeals, setLiveDeals] = useState(dealsPreview);
  const [master, setMaster] = useState(false);
  const [dogOpen, setDogOpen] = useState(false);
  const [memberOpen, setMemberOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const forced = useRef(false);
  const scopeRef = useRef('');
  const accessSeq = useRef(0);
  const family = useFamilyProfiles();

  useEffect(() => {
    let cancelled = false;
    const refreshAccess = async () => {
      const seq = ++accessSeq.current;
      const { data } = await readSession();
      if (cancelled || seq !== accessSeq.current) return;
      const userId = data.session?.user?.id;
      const token = data.session?.access_token;
      let isMaster = false;
      let founding = false;
      if (token && userId) {
        const masterRes = await fetch('/api/master', { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
        if (masterRes?.ok) {
          const body = await masterRes.json() as { master?: unknown };
          isMaster = body.master === true;
        }
        const plan = await supabase.from('profiles').select('plan_status').eq('id', userId).maybeSingle();
        founding = !plan.error && isFoundingPlan(plan.data?.plan_status);
      }
      if (cancelled || seq !== accessSeq.current) return;
      setMaster(isMaster);
      setLiveDeals(showLiveDeals({ isMaster, isFounding: founding, signedIn: Boolean(userId), dealsPreview }));
    };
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
      await refreshAccess();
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
    const onAccess = () => { void refreshAccess(); };
    const { data: auth } = supabase.auth.onAuthStateChange(() => { void consider(); });
    window.addEventListener(OPEN_EVENT, onOpen);
    window.addEventListener(DEALS_ACCESS_EVENT, onAccess);
    return () => {
      cancelled = true;
      auth.subscription.unsubscribe();
      window.removeEventListener(OPEN_EVENT, onOpen);
      window.removeEventListener(DEALS_ACCESS_EVENT, onAccess);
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
  const activeDog = family.profiles.find((profile) => profile.id === family.activeId && profile.relationship === 'dog') ?? null;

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
          background: '#F4EFE6',
          color: '#1a2e27',
          padding: '18px 16px 18px',
          fontFamily: 'var(--font-inter), sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          {page > 1 ? (
            <button type="button" aria-label="Back" onClick={() => setPage(page === 3 ? 2 : 1)} style={{ border: 0, background: 'transparent', color: '#2F4A3A', fontSize: 22, fontWeight: 700, padding: 0, lineHeight: 1 }}>←</button>
          ) : null}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, background: '#fff', border: '1px solid #dfd6c7', borderRadius: 999, padding: '6px 11px', fontSize: 12, fontWeight: 750, color: '#2F4A3A' }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#d49b32' }} />
            Quick Guide · {page} of 3
          </span>
          <span aria-hidden="true" style={{ display: 'flex', gap: 5, marginLeft: 'auto' }}>
            <span style={{ width: 22, height: 6, borderRadius: 9, background: '#2F4A3A' }} />
            <span style={{ width: 22, height: 6, borderRadius: 9, background: page >= 2 ? '#2F4A3A' : '#d9d0c1' }} />
            <span style={{ width: 22, height: 6, borderRadius: 9, background: page === 3 ? '#2F4A3A' : '#d9d0c1' }} />
          </span>
        </div>

        {page === 1 ? (
          <>
            <h1 style={{ margin: '13px 0 0', fontFamily: 'var(--font-playfair), serif', fontSize: 34, lineHeight: 1.04, fontWeight: 800, letterSpacing: '-0.025em', color: '#233f30' }}>
              Here&apos;s how <span style={{ color: '#b85f35' }}>it works</span>
            </h1>
            <p style={{ margin: '7px 0 0', color: '#55564c', fontSize: 14, lineHeight: 1.35 }}>A quick tour to help you know what&apos;s inside.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
              {cards.map((feature) => (
                <div key={feature.key} style={{
                  display: 'flex',
                  gap: 12,
                  alignItems: 'center',
                  borderRadius: 16,
                  padding: '8px 8px 8px 10px',
                  background: `linear-gradient(100deg, ${feature.tint} 0%, #fff 72%)`,
                  border: `1px solid ${feature.border}`,
                  boxShadow: '0 2px 5px rgba(47,74,58,.045)',
                }}>
                  <span style={{
                    position: 'relative',
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    background: feature.accent,
                    color: '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flex: '0 0 48px',
                    boxShadow: `0 4px 8px ${feature.shadow}, inset 0 1px 0 rgba(255,255,255,.25)`,
                  }}>
                    <FeatureIcon kind={feature.key} />
                    {feature.key === 'deals' ? <span style={{ position: 'absolute', right: -6, top: -6, width: 21, height: 21, borderRadius: '50%', background: '#e5f6ec', color: '#0B6B3C', border: '1.5px solid #0C9B57', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 900 }}>$</span> : null}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <p style={{ margin: '0 0 4px', fontWeight: 800, color: feature.text, fontSize: 17, lineHeight: 1.1 }}>{feature.title}</p>
                    <p style={{ margin: 0, fontSize: 12.8, lineHeight: 1.32, color: '#3f4039' }}>{feature.body}</p>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 12, position: 'relative', overflow: 'hidden', background: '#2F4A3A', color: '#fff', borderRadius: 18, padding: 14, display: 'flex', gap: 12, alignItems: 'center', boxShadow: '0 6px 14px rgba(47,74,58,.15)' }}>
              <span style={{ flex: '0 0 44px', width: 44, height: 44, borderRadius: 13, background: '#f5d780', color: '#2F4A3A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CameraIcon />
              </span>
              <div>
                <p style={{ margin: '0 0 5px', fontWeight: 800, fontSize: 16 }}>Can&apos;t find a product?</p>
                <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.4, color: '#f4efe6' }}>
                  On Scan, tap <strong style={{ color: '#f8dc91', fontWeight: 750 }}>Instant Grade</strong> and photograph the ingredient label. We&apos;ll grade it right away, even if it isn&apos;t in our catalog yet.
                </p>
              </div>
            </div>
            <button type="button" onClick={() => setPage(2)} style={primary}>Next →</button>
          </>
        ) : page === 2 ? (
          <>
            <GradeMeaningsPanel dog={Boolean(activeDog)} dogName={activeDog?.name} />
            <button type="button" onClick={() => setPage(3)} style={primary}>Next →</button>
          </>
        ) : (
          <>
            <GuideHouseholdHero />
            <h1 style={{ margin: 0, fontFamily: 'var(--font-playfair), serif', fontSize: 32, lineHeight: 1.08, fontWeight: 800, letterSpacing: '-0.03em', color: '#233f30' }}>
              Add a family member or <span style={{ color: '#b85f35' }}>even your dog(s)</span> to give each their own <span style={{ background: 'linear-gradient(180deg, transparent 58%, #f0c85a 58%, #f0c85a 92%, transparent 92%)', padding: '0 3px 1px', margin: '0 1px', borderRadius: 2, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>Cabinet</span>
            </h1>
            <div style={{ position: 'relative', marginTop: 15, display: 'flex', alignItems: 'center', gap: 14, overflow: 'hidden', border: '1.5px solid #e7c985', borderRadius: 22, padding: '17px 16px', background: 'linear-gradient(140deg,#fff3cf 0%,#fbe7bb 100%)', boxShadow: '0 4px 12px rgba(120,91,35,.08)' }}>
              <span style={{ position: 'absolute', right: -15, bottom: -20, color: 'rgba(154,112,35,.09)', transform: 'rotate(-18deg)' }}><GuidePawWatermark /></span>
              <span style={{ width: 60, height: 60, borderRadius: '50%', background: '#f3cf70', border: '2px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <GuideDogArt size={48} />
              </span>
              <p style={{ margin: 0, position: 'relative', zIndex: 1, fontSize: 16, lineHeight: 1.43, fontWeight: 600, color: '#2c3d2f' }}>
                <strong style={{ fontWeight: 800, color: '#263f30' }}>Yes, really:</strong> we grade dog supplements and treats with separate dog rules, sized to your dog&apos;s weight.
              </p>
            </div>
            <button type="button" onClick={() => setDogOpen(true)} style={{ ...primary, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9 }}><GuideDogArt size={22} /> Add a dog</button>
            <button type="button" onClick={() => setMemberOpen(true)} style={{ ...secondary, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9 }}><PeopleIcon /> Add a family member</button>
            <button type="button" onClick={finish} style={{ ...later, textDecoration: 'underline', textUnderlineOffset: 3, fontSize: 14 }}>Maybe later</button>
            <p style={{ margin: '12px 0 0', paddingTop: 10, borderTop: '1px solid #e0d7c9', textAlign: 'center', color: '#626358', fontSize: 12, lineHeight: 1.45 }}>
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

function FeatureIcon({ kind }: { kind: 'scan' | 'search' | 'deals' | 'history' | 'cabinet' }) {
  const stroke = 'currentColor';
  if (kind === 'scan') {
    return (
      <svg width="27" height="27" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3M21 16v3a2 2 0 0 1-2 2h-3" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" />
        <path d="M7 7v10M10 7v10M14 7v10M17 7v10" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'search') {
    return (
      <svg width="27" height="27" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="10.8" cy="10.8" r="6.8" stroke={stroke} strokeWidth="2.1" />
        <path d="m16 16 5 5" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'deals') {
    return (
      <svg width="27" height="27" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
        <circle cx="7.6" cy="7.6" r="1.3" fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'history') {
    return (
      <svg width="27" height="27" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" />
        <path d="M3.5 3.5v5h5" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" />
        <path d="M12 7.5V12l3.2 2" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="27" height="27" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="3" width="16" height="17" rx="2" stroke={stroke} strokeWidth="2.1" />
      <path d="M12 3v17M9 10v3M15 10v3M7 20v2M17 20v2" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg width="25" height="25" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7h3l1.7-3h6.6L17 7h3a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 4 7Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="12" cy="13" r="3.6" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function PeopleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="2" />
      <path d="M3 20v-1.5A5 5 0 0 1 8 13.5h2a5 5 0 0 1 5 5V20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 5.2a3 3 0 0 1 0 5.8M18 13.8a4.5 4.5 0 0 1 3.5 4.4V20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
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
