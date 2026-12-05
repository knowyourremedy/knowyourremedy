'use client';

import { useState, type CSSProperties } from 'react';
import { hintOff, setHintOff } from '@/lib/account/guideStore';
import { outOfScopeReason, SCOPE_REMINDER, SCOPE_SENTENCE } from '@/lib/scan/outOfScope';

const GREEN = '#2d4a3e';
const BLACK = '#111111';
const GRAY = '#8a918c';

const SEARCH_HEADLINE = 'No match in the catalog.';
const SEARCH_HOOK = 'Add photos of this bottle for an instant grade.';
const SEARCH_HELPER = 'Grade is from your label photos and pending verification. Not a verified catalog listing yet.';
const PHOTO_TOAST = 'Photo review coming soon.';

export { PHOTO_TOAST };

function BarcodeMissHint() {
  const [hidden, setHidden] = useState(() => hintOff('barcode-miss'));
  if (hidden) return null;
  return (
    <div style={hintCard}>
      <p style={hintText}>This product may still be in our system. Different stores and pack sizes use different barcodes. Try Search by name or Instant Grade.</p>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button type="button" onClick={() => setHidden(true)} style={hintQuiet}>Got it</button>
        <button type="button" onClick={() => { setHintOff('barcode-miss'); setHidden(true); }} style={hintQuiet}>Don&apos;t show again</button>
      </div>
    </div>
  );
}

function Magnifier() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
      <circle cx="24" cy="24" r="12" fill="none" stroke={BLACK} strokeWidth="2.4" />
      <path d="M33 33 L44 44" stroke={BLACK} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function ScanMissScreen({
  onSearchByName,
  onInstantGrade,
  onScanAnother,
  outOfScope,
  onCheckAnyway,
}: {
  isMaster?: boolean;
  onSearchByName: () => void;
  onInstantGrade: () => void;
  onScanAnother?: () => void;
  outOfScope?: { category: string; productName: string; brandName: string } | null;
  onCheckAnyway?: () => void;
}) {
  if (outOfScope) {
    const named = [outOfScope.brandName, outOfScope.productName].filter(Boolean).join(' ');
    return (
      <div style={screen}>
        <h1 style={missHeadline}>This item isn&apos;t in Know Your Remedy&apos;s scope.</h1>
        <p style={accentLine}>{outOfScopeReason(outOfScope.category, named || outOfScope.productName)}</p>
        <p style={scopeCopy}>{SCOPE_SENTENCE}</p>
        <button type="button" onClick={onScanAnother} style={instantHero}>Scan another item</button>
        {onCheckAnyway ? (
          <button type="button" onClick={onCheckAnyway} style={checkAnyway}>
            Actually a medicine or supplement? Check label anyway
          </button>
        ) : null}
      </div>
    );
  }
  return (
    <div style={screen}>
      <BarcodeMissHint />
      <h1 style={missHeadline}>Looks like that barcode isn&apos;t registered in our catalog yet.</h1>
      <p style={accentLine}>Not a problem, though.</p>
      <button type="button" onClick={onInstantGrade} style={instantHero}>
        Tap here for an Instant Grade
      </button>
      <button type="button" onClick={onSearchByName} style={searchSecondary}>
        Search by name
      </button>
      <p style={scopeReminder}>{SCOPE_REMINDER}</p>
    </div>
  );
}

export function SearchEmptyMiss({
  onAddPhotos,
}: {
  isMaster?: boolean;
  onAddPhotos: () => void;
}) {
  return (
    <div style={{ ...screen, padding: '1.1rem 0.2rem 0.4rem' }}>
      <Magnifier />
      <h2 style={headline}>{SEARCH_HEADLINE}</h2>
      <p style={hook}>{SEARCH_HOOK}</p>
      <p style={helper}>{SEARCH_HELPER}</p>
      <button type="button" onClick={onAddPhotos} style={primaryButton}>
        Add photos of this bottle
      </button>
    </div>
  );
}

export function SavedScanChip() {
  return (
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      marginTop: '0.65rem',
      background: '#fff',
      border: '1px solid #e5dfd4',
      borderRadius: 999,
      padding: '0.28rem 0.7rem',
      fontSize: '0.75rem',
      fontWeight: 600,
      color: '#3a433e',
    }}>
      Code saved from scan
    </div>
  );
}

const screen: CSSProperties = {
  background: '#f1ece2',
  minHeight: '100%',
  padding: '1.35rem 1.15rem 1.5rem',
  fontFamily: 'var(--font-inter), sans-serif',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  justifyContent: 'flex-start',
  boxSizing: 'border-box',
};

const missHeadline: CSSProperties = {
  margin: '0 0 0.35rem',
  fontSize: '1.25rem',
  fontWeight: 800,
  color: BLACK,
  lineHeight: 1.25,
  fontFamily: 'var(--font-inter), sans-serif',
};

const accentLine: CSSProperties = {
  margin: '0 0 1rem',
  fontSize: '1rem',
  fontWeight: 700,
  color: GREEN,
  lineHeight: 1.35,
};

const instantHero: CSSProperties = {
  width: '100%',
  margin: '0 0 0.85rem',
  padding: '1.15rem 1.1rem',
  background: GREEN,
  color: '#fff',
  border: 'none',
  borderRadius: 18,
  fontFamily: 'inherit',
  textAlign: 'center',
  fontWeight: 800,
  fontSize: '1.15rem',
  lineHeight: 1.3,
  cursor: 'pointer',
  boxShadow: '0 10px 24px rgba(45, 74, 62, 0.22)',
};

const scopeCopy: CSSProperties = {
  margin: '0 0 1.1rem',
  fontSize: '0.92rem',
  color: '#3a433e',
  lineHeight: 1.45,
};

const scopeReminder: CSSProperties = {
  margin: '1rem 0 0',
  fontSize: '0.78rem',
  color: GRAY,
  lineHeight: 1.4,
  textAlign: 'center',
};

const checkAnyway: CSSProperties = {
  width: '100%',
  margin: '0.15rem 0 0',
  padding: '0.7rem 0.9rem',
  background: 'transparent',
  color: '#5c665f',
  border: 'none',
  fontWeight: 600,
  fontSize: '0.82rem',
  lineHeight: 1.4,
  fontFamily: 'inherit',
  textAlign: 'center',
  cursor: 'pointer',
};

const searchSecondary: CSSProperties = {
  width: '100%',
  margin: '0 0 0.35rem',
  padding: '0.85rem 1rem',
  background: '#fff',
  color: GREEN,
  border: '1px solid #d9d3c7',
  borderRadius: 14,
  fontWeight: 600,
  fontSize: '0.95rem',
  lineHeight: 1.35,
  fontFamily: 'inherit',
  textAlign: 'center',
  cursor: 'pointer',
};

const hintCard: CSSProperties = {
  margin: '0 0 1rem',
  padding: '0.85rem 0.9rem',
  background: '#eff6ff',
  border: '1px solid #1D4ED8',
  borderRadius: 14,
  boxSizing: 'border-box',
};

const hintText: CSSProperties = {
  margin: 0,
  color: '#1e3a8a',
  fontSize: '0.92rem',
  lineHeight: 1.45,
  fontWeight: 650,
};

const hintQuiet: CSSProperties = {
  flex: 1,
  minHeight: 40,
  borderRadius: 999,
  border: '1px solid #1D4ED8',
  background: '#fff',
  color: '#1e3a8a',
  fontWeight: 700,
  fontSize: 14,
  fontFamily: 'inherit',
  cursor: 'pointer',
};

const headline: CSSProperties = {
  margin: '0.85rem 0 0.45rem',
  fontSize: '1.2rem',
  fontWeight: 700,
  color: BLACK,
  lineHeight: 1.25,
  fontFamily: 'var(--font-inter), sans-serif',
};

const hook: CSSProperties = {
  margin: '0 0 0.4rem',
  fontSize: '0.95rem',
  fontWeight: 700,
  color: GREEN,
  lineHeight: 1.45,
};

const helper: CSSProperties = {
  margin: '0 0 1rem',
  fontSize: '0.84rem',
  color: GRAY,
  lineHeight: 1.45,
};

const primaryButton: CSSProperties = {
  width: '100%',
  background: GREEN,
  color: '#fff',
  border: `1px solid ${GREEN}`,
  borderRadius: 999,
  padding: '0.75rem 0.9rem',
  fontSize: '0.9rem',
  fontWeight: 700,
  fontFamily: 'inherit',
  cursor: 'pointer',
};
