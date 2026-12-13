'use client';

import { type CSSProperties } from 'react';
import { outOfScopeReason, SCOPE_REMINDER, SCOPE_SENTENCE } from '@/lib/scan/outOfScope';

const GREEN = '#2d4a3e';
const BLACK = '#111111';
const GRAY = '#8a918c';

const SEARCH_HEADLINE = 'No match in the catalog.';
const SEARCH_HOOK = 'Add photos of this bottle for an instant grade.';
const SEARCH_HELPER = 'Grade is from your label photos and pending verification. Not a verified catalog listing yet.';
const PHOTO_TOAST = 'Photo review coming soon.';

export { PHOTO_TOAST };

function Magnifier() {
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
      <circle cx="24" cy="24" r="12" fill="none" stroke={BLACK} strokeWidth="2.4" />
      <path d="M33 33 L44 44" stroke={BLACK} strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function BarcodeMark() {
  return (
    <svg width="22" height="16" viewBox="0 0 22 16" aria-hidden="true">
      <path d="M1 1.5v13M4 1.5v13M6.2 1.5v13M9.2 1.5v13M11 1.5v13M14.2 1.5v13M16.4 1.5v13M19 1.5v13M21 1.5v13" stroke="#2d4a3e" strokeWidth="1.4" strokeLinecap="butt" />
    </svg>
  );
}

export function ScanMissScreen({
  onSearchByName,
  onInstantGrade,
  onScanAnother,
  onScanAgain,
  storeBarcode,
  outOfScope,
  onCheckAnyway,
}: {
  isMaster?: boolean;
  onSearchByName: () => void;
  onInstantGrade: () => void;
  onScanAnother?: () => void;
  onScanAgain?: () => void;
  storeBarcode?: string | null;
  outOfScope?: { category: string; productName: string; brandName: string } | null;
  onCheckAnyway?: () => void;
}) {
  if (storeBarcode) {
    return (
      <div style={storeScreen}>
        <h1 style={missHeadline}>That looks like a store sticker, not the product’s barcode.</h1>
        <div style={stickerPill}>
          <BarcodeMark />
          <span style={stickerCode}>{storeBarcode}</span>
          <span style={stickerDivider} />
          <span style={stickerKind}>Amazon X00 label</span>
        </div>
        <div style={stickerCard}>
          <strong style={{ color: GREEN }}>X00</strong>
          {' '}stickers are Amazon warehouse labels, not the product’s real barcode. Scan the brand’s own barcode with numbers underneath instead.
        </div>
        <p style={storeGradeLine}>Or grade it from the label.</p>
        <button type="button" onClick={onInstantGrade} style={instantHero}>
          Tap here for an Instant Grade
        </button>
        <button type="button" onClick={onSearchByName} style={searchSecondary}>
          Search by name
        </button>
        <button type="button" onClick={onScanAgain} style={scanAgain}>
          Scan another barcode
        </button>
        <p style={scopeReminder}>{SCOPE_REMINDER}</p>
      </div>
    );
  }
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

const storeScreen: CSSProperties = {
  ...screen,
  padding: '1.05rem 1.1rem 1rem',
};

const stickerPill: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  alignSelf: 'flex-start',
  maxWidth: '100%',
  margin: '0.15rem 0 0.75rem',
  background: '#fff',
  borderRadius: 999,
  padding: '0.4rem 0.75rem',
  border: '1px solid #e6dfd4',
};

const stickerCode: CSSProperties = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontWeight: 700,
  fontSize: '0.92rem',
  color: BLACK,
  letterSpacing: '0.02em',
};

const stickerDivider: CSSProperties = {
  width: 1,
  alignSelf: 'stretch',
  background: '#e4ddd2',
};

const stickerKind: CSSProperties = {
  color: GRAY,
  fontSize: '0.78rem',
  fontWeight: 600,
};

const stickerCard: CSSProperties = {
  background: '#fff',
  borderRadius: 16,
  padding: '0.8rem 0.9rem',
  margin: '0 0 0.7rem',
  fontSize: '0.92rem',
  lineHeight: 1.4,
  color: '#1a1a1a',
};

const storeGradeLine: CSSProperties = {
  margin: '0 0 0.7rem',
  fontSize: '1rem',
  fontWeight: 700,
  color: GREEN,
  lineHeight: 1.3,
};

const scanAgain: CSSProperties = {
  width: '100%',
  margin: '0.15rem 0 0',
  padding: '0.55rem 0.5rem',
  background: 'transparent',
  color: '#1D4ED8',
  border: 'none',
  fontWeight: 700,
  fontSize: '0.98rem',
  lineHeight: 1.3,
  fontFamily: 'inherit',
  textAlign: 'center',
  cursor: 'pointer',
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
