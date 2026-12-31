'use client';

import { useEffect, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import { openQuickGuide } from '@/components/app/QuickGuide';
import { HEADER_CONTENT_ROW_PX } from '@/lib/account/profileName';
import { readSession } from '@/lib/account/readSession';
import { useFamilyProfiles } from '@/components/account/FamilyProfileControls';
import FeedbackSheet, { openFeedback } from '@/components/app/FeedbackSheet';

const GREEN = '#2d4a3e';
const SAGE = '#7a9e7e';
const CANVAS = '#faf7f2';
const MUTED = '#8a938e';

export type ScannerTab = 'home' | 'search' | 'deals' | 'history' | 'cabinet';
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

function masterPillStyle(active: boolean): CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 34,
    maxWidth: '100%',
    padding: '0 9px',
    borderRadius: 999,
    border: `1.5px solid ${GREEN}`,
    background: active ? GREEN : 'transparent',
    color: active ? '#eef5ef' : GREEN,
    textDecoration: 'none',
    fontFamily: 'inherit',
    fontWeight: 700,
    fontSize: '0.68rem',
    letterSpacing: '0.01em',
    lineHeight: 1,
    whiteSpace: 'nowrap',
    boxSizing: 'border-box',
  };
}

export function AppHeader({
  isMaster = false,
  active = null,
  dog = false,
}: {
  isMaster?: boolean;
  active?: AppTab | null;
  dog?: boolean;
}) {
  const masterOn = active === 'master';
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
        <div style={{ minWidth: 0, display: 'flex', alignItems: 'center', overflow: 'hidden' }}>
          {isMaster ? (
            <Link href="/master" aria-current={masterOn ? 'page' : undefined} style={masterPillStyle(masterOn)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3.6l6.4 2.4v5.1c0 3.7-2.6 6.6-6.4 8.3-3.8-1.7-6.4-4.6-6.4-8.3V6z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                <path d="M9.2 12.1l1.8 1.8 3.8-3.9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Master
            </Link>
          ) : null}
        </div>
        <Link href="/" aria-label="Know Your Remedy" style={{ textDecoration: 'none', justifySelf: 'center', minWidth: 0, maxWidth: '100%' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
            <KnowYourRemedyWordmark size="clamp(0.84rem, 4.15vw, 1.18rem)" />
            {dog ? <span aria-label="Dog profile" style={{ fontSize: '1.05rem', lineHeight: 1 }}>🐕</span> : null}
          </span>
        </Link>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 4, minWidth: 0, overflow: 'hidden' }}>
          <button
            type="button"
            aria-label="Send feedback"
            onClick={openFeedback}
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
              background: CANVAS,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3.5" y="5.5" width="17" height="13" rx="2" stroke="currentColor" strokeWidth="1.8" />
              <path d="M4.2 7.2 12 13l7.8-5.8" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
          </button>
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

function TabGlyph({ tab }: { tab: ScannerTab }) {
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
  if (tab === 'deals') {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M10.2 4.8h6.2a1.4 1.4 0 0 1 1.4 1.4v6.2a1.6 1.6 0 0 1-.5 1.1l-7.2 7.2a1.6 1.6 0 0 1-2.3 0l-5.3-5.3a1.6 1.6 0 0 1 0-2.3l7.2-7.2a1.6 1.6 0 0 1 1.1-.5z" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="15.2" cy="8.2" r="1.15" fill={stroke} />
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
  return null;
}

const TAB_HREF: Record<ScannerTab, string> = {
  home: '/?tab=home',
  search: '/?tab=search',
  deals: '/?tab=deals',
  history: '/?tab=history',
  cabinet: '/?tab=cabinet',
};

const TAB_ITEMS: { key: ScannerTab; label: string }[] = [
  { key: 'home', label: 'Scan' },
  { key: 'search', label: 'Search' },
  { key: 'deals', label: 'Deal$' },
  { key: 'history', label: 'History' },
  { key: 'cabinet', label: 'Cabinet' },
];

const TAB_SELECTED: Record<ScannerTab, string> = {
  home: '#2d4a3e',
  search: '#187C86',
  deals: '#0C9B57',
  history: '#80517F',
  cabinet: '#C5623C',
};

function tabStyle(active: boolean, tab: ScannerTab): CSSProperties {
  const fill = TAB_SELECTED[tab];
  return {
    flex: '1 1 0',
    minWidth: 0,
    background: active ? fill : 'transparent',
    border: 'none',
    borderRadius: 16,
    margin: '6px 2px',
    padding: '6px 1px 7px',
    minHeight: 52,
    cursor: 'pointer',
    color: active ? '#ffffff' : MUTED,
    boxShadow: active ? `0 4px 10px ${fill}33` : 'none',
    fontFamily: 'inherit',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    textDecoration: 'none',
  };
}

export function AppTabBar({
  active,
  onSelect,
  onWarm,
}: {
  active: AppTab | null;
  onSelect?: (tab: ScannerTab) => void;
  onWarm?: (tab: AppTab) => void;
  dog?: boolean;
}) {
  return (
    <nav aria-label="App" style={{
      display: 'flex',
      borderTop: '1px solid #e1dace',
      background: CANVAS,
      flexShrink: 0,
      zIndex: 2,
      paddingBottom: 'env(safe-area-inset-bottom)',
    }}>
      {TAB_ITEMS.map((item) => {
        const selected = active === item.key;
        const label = (
          <span style={{ fontSize: '0.64rem', fontWeight: selected ? 700 : 500, letterSpacing: '0.01em', lineHeight: 1.1 }}>{item.label}</span>
        );
        const icon = (
          <span style={{ color: selected ? '#ffffff' : 'currentColor', display: 'flex' }}>
            <TabGlyph tab={item.key} />
          </span>
        );
        if (onSelect) {
          const warm = () => onWarm?.(item.key);
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelect(item.key)}
              onPointerDown={warm}
              onFocus={warm}
              onMouseEnter={warm}
              aria-current={selected ? 'page' : undefined}
              style={tabStyle(selected, item.key)}
            >
              {icon}
              {label}
            </button>
          );
        }
        return (
          <a key={item.key} href={TAB_HREF[item.key]} aria-current={selected ? 'page' : undefined} style={tabStyle(selected, item.key)}>
            {icon}
            {label}
          </a>
        );
      })}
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

export function AppShell({
  active = null,
  initialMaster,
  children,
}: {
  active?: AppTab | null;
  initialMaster?: boolean;
  children: ReactNode;
}) {
  const desktop = useDesktopFrame();
  const [fetchedMaster, setFetchedMaster] = useState(false);
  const isMaster = initialMaster !== undefined ? initialMaster : fetchedMaster;
  const family = useFamilyProfiles();
  const dog = family.profiles.some((profile) => profile.id === family.activeId && profile.relationship === 'dog');
  useEffect(() => {
    if (initialMaster !== undefined) return;
    let cancelled = false;
    void readSession().then(async ({ data }) => {
      const token = data.session?.access_token;
      if (!token) return;
      const response = await fetch('/api/master', { headers: { Authorization: `Bearer ${token}` } });
      const body = await response.json().catch(() => ({})) as { master?: boolean };
      if (!cancelled) setFetchedMaster(Boolean(body.master));
    });
    return () => { cancelled = true; };
  }, [initialMaster]);
  return (
    <main style={{
      position: 'fixed',
      inset: 0,
      width: '100%',
      zIndex: 1,
      background: CANVAS,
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
          <AppHeader isMaster={isMaster} active={active} dog={dog} />
          <FeedbackSheet />
          <div style={{ flex: 1, minHeight: 0, overflow: 'auto', WebkitOverflowScrolling: 'touch' }}>{children}</div>
          <AppTabBar active={active} />
        </div>
      </div>
    </main>
  );
}
