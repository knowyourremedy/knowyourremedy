'use client';

import { useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import { FamilyProfileMenu } from '@/components/account/FamilyProfileControls';
import { openQuickGuide } from '@/components/app/QuickGuide';
import { HEADER_CONTENT_ROW_PX } from '@/lib/account/profileName';
import { supabase } from '@/lib/supabase';

const GREEN = '#2d4a3e';
const SAGE = '#7a9e7e';
const CANVAS = '#faf7f2';
const MUTED = '#8a938e';

export type ScannerTab = 'home' | 'history' | 'search' | 'cabinet';
export type AppTab = ScannerTab | 'master';

export function KnowYourRemedyWordmark({ size = '1.35rem' }: { size?: string }) {
  const word = {
    fontFamily: 'var(--font-playfair), Georgia, serif',
    fontWeight: 700,
    fontSize: size,
    letterSpacing: '-0.01em',
    lineHeight: 1.1,
    whiteSpace: 'nowrap',
  } as const;
  return (
    <span style={word}>
      <span style={{ color: GREEN }}>Know</span>
      <span style={{ color: SAGE }}>Your</span>
      <span style={{ color: GREEN }}>Remedy</span>
    </span>
  );
}

export function AppHeader() {
  return (
    <header style={{
      position: 'relative',
      zIndex: 40,
      boxSizing: 'border-box',
      background: CANVAS,
      borderBottom: '1px solid #e1dace',
      flexShrink: 0,
      paddingTop: 'env(safe-area-inset-top)',
    }}>
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
        alignItems: 'center',
        columnGap: 4,
        height: HEADER_CONTENT_ROW_PX,
        padding: '0 4px',
        boxSizing: 'border-box',
        minWidth: 0,
      }}>
        <div aria-hidden="true" style={{ minWidth: 0 }} />
        <Link href="/" aria-label="Know Your Remedy" style={{ textDecoration: 'none', justifySelf: 'center', minWidth: 0, maxWidth: '100%' }}>
          <KnowYourRemedyWordmark size="clamp(0.84rem, 4.15vw, 1.18rem)" />
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4, minWidth: 0, overflow: 'hidden' }}>
          <FamilyProfileMenu />
          <button
            type="button"
            aria-label="Help"
            onClick={openQuickGuide}
            style={{
              width: 44,
              height: 44,
              flex: '0 0 44px',
              borderRadius: '50%',
              border: `1.5px solid ${GREEN}`,
              color: GREEN,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: '1.05rem',
              lineHeight: 1,
              background: CANVAS,
              cursor: 'pointer',
              fontFamily: 'inherit',
              padding: 0,
            }}
          >
            ?
          </button>
        </div>
      </div>
    </header>
  );
}

function TabGlyph({ tab }: { tab: ScannerTab | 'master' }) {
  const stroke = 'currentColor';
  if (tab === 'home') {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M8 5H6.2A1.2 1.2 0 0 0 5 6.2V8" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M16 5h1.8A1.2 1.2 0 0 1 19 6.2V8" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M19 16v1.8a1.2 1.2 0 0 1-1.2 1.2H16" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M8 19H6.2A1.2 1.2 0 0 1 5 17.8V16" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M5.5 12h13" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (tab === 'history') {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="7.2" stroke={stroke} strokeWidth="1.6" />
        <path d="M12 8.2V12l2.6 1.8" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (tab === 'search') {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="11" cy="11" r="6.2" stroke={stroke} strokeWidth="1.6" />
        <path d="M15.8 15.8L20 20" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (tab === 'cabinet') {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="4.2" y="4.8" width="15.6" height="15.2" rx="1.4" stroke={stroke} strokeWidth="1.6" />
        <path d="M12 4.8v15.2" stroke={stroke} strokeWidth="1.6" />
        <path d="M4.2 8.6h15.6" stroke={stroke} strokeWidth="1.6" />
        <circle cx="9.8" cy="14.2" r="0.75" fill={stroke} />
        <circle cx="14.2" cy="14.2" r="0.75" fill={stroke} />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3.6l6.4 2.4v5.1c0 3.7-2.6 6.6-6.4 8.3-3.8-1.7-6.4-4.6-6.4-8.3V6z" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M9.2 12.1l1.8 1.8 3.8-3.9" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const TAB_HREF: Record<AppTab, string> = {
  home: '/?tab=home',
  history: '/?tab=history',
  search: '/?tab=search',
  cabinet: '/?tab=cabinet',
  master: '/master',
};

function tabStyle(active: boolean): CSSProperties {
  return {
    flex: '1 1 0',
    minWidth: 0,
    background: 'none',
    border: 'none',
    padding: '0.65rem 0.15rem 0.75rem',
    minHeight: 56,
    cursor: 'pointer',
    color: active ? GREEN : MUTED,
    fontFamily: 'inherit',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 3,
    textDecoration: 'none',
  };
}

export function AppTabBar({
  active,
  isMaster,
  onSelect,
}: {
  active: AppTab | null;
  isMaster: boolean;
  onSelect?: (tab: ScannerTab) => void;
}) {
  const items: { key: ScannerTab; label: string }[] = [
    { key: 'home', label: 'Scan' },
    { key: 'history', label: 'History' },
    { key: 'search', label: 'Search' },
    { key: 'cabinet', label: 'Cabinet' },
  ];
  return (
    <nav aria-label="App" style={{
      display: 'flex',
      borderTop: '1px solid #e8e0d0',
      background: '#fff',
      flexShrink: 0,
      zIndex: 2,
      paddingBottom: 'env(safe-area-inset-bottom)',
    }}>
      {items.map((item) => {
        const selected = active === item.key;
        const label = (
          <span style={{ fontSize: '0.68rem', fontWeight: selected ? 700 : 500, letterSpacing: '0.01em' }}>{item.label}</span>
        );
        if (onSelect) {
          return (
            <button key={item.key} type="button" onClick={() => onSelect(item.key)} aria-current={selected ? 'page' : undefined} style={tabStyle(selected)}>
              <TabGlyph tab={item.key} />
              {label}
            </button>
          );
        }
        return (
          <a key={item.key} href={TAB_HREF[item.key]} aria-current={selected ? 'page' : undefined} style={tabStyle(selected)}>
            <TabGlyph tab={item.key} />
            {label}
          </a>
        );
      })}
      {isMaster ? (
        <a href="/master" aria-current={active === 'master' ? 'page' : undefined} style={tabStyle(active === 'master')}>
          <TabGlyph tab="master" />
          <span style={{ fontSize: '0.68rem', fontWeight: active === 'master' ? 700 : 500 }}>Master</span>
        </a>
      ) : null}
    </nav>
  );
}

function useDesktopFrame() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia('(min-width: 431px)');
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    },
    () => window.matchMedia('(min-width: 431px)').matches,
    () => false,
  );
}

export function AppShell({ active = null, children }: { active?: AppTab | null; children: ReactNode }) {
  const desktop = useDesktopFrame();
  const [isMaster, setIsMaster] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getSession().then(async ({ data }) => {
      const token = data.session?.access_token;
      if (!token) return;
      const response = await fetch('/api/master', { headers: { Authorization: `Bearer ${token}` } });
      const body = await response.json().catch(() => ({})) as { master?: boolean };
      if (!cancelled) setIsMaster(Boolean(body.master));
    });
    return () => { cancelled = true; };
  }, []);
  return (
    <main style={{
      background: CANVAS,
      height: '100dvh',
      maxHeight: '100dvh',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      padding: desktop ? '0.65rem 0.5rem 0' : 0,
      overflow: 'hidden',
      fontFamily: 'var(--font-inter), sans-serif',
    }}>
      <div style={{
        maxWidth: desktop ? 430 : '100%',
        margin: '0 auto',
        width: '100%',
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
      }}>
        <div style={{
          background: CANVAS,
          border: desktop ? '1px solid #e8e0d0' : 'none',
          borderRadius: desktop ? 16 : 0,
          overflow: 'hidden',
          boxShadow: desktop ? '0 8px 24px rgba(45, 74, 62, 0.06)' : 'none',
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
        }}>
          <AppHeader />
          <div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>{children}</div>
          <AppTabBar active={active} isMaster={isMaster} />
        </div>
      </div>
    </main>
  );
}
