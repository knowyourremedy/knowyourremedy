'use client';

import type { CSSProperties } from 'react';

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

function MasterExtras() {
  return (
    <div style={{ marginTop: '1.1rem' }}>
      <div style={{
        display: 'inline-block',
        background: GREEN,
        color: '#fff',
        borderRadius: 999,
        padding: '0.2rem 0.65rem',
        fontSize: '0.72rem',
        fontWeight: 700,
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
        marginBottom: '0.65rem',
      }}>
        Master
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button type="button" disabled aria-disabled="true" style={disabledButton}>
          Publish provisional grade
        </button>
        <button type="button" disabled aria-disabled="true" style={disabledButton}>
          Force-save to inbox
        </button>
      </div>
      <p style={{ margin: '0.45rem 0 0', fontSize: '0.75rem', color: GRAY, lineHeight: 1.4 }}>
        Publish is not wired. No live write.
      </p>
    </div>
  );
}

const disabledButton: CSSProperties = {
  background: '#f3f1ec',
  color: '#8a918c',
  border: '1px solid #e0dbd2',
  borderRadius: 999,
  padding: '0.7rem 0.9rem',
  fontSize: '0.86rem',
  fontWeight: 700,
  fontFamily: 'inherit',
  cursor: 'not-allowed',
};

export function ScanMissScreen({
  isMaster,
  onSearchByName,
  onInstantGrade,
}: {
  isMaster: boolean;
  onSearchByName: () => void;
  onInstantGrade: () => void;
}) {
  return (
    <div style={screen}>
      <p style={missLine}>We can grade this bottle from the label in your hand.</p>
      <button type="button" onClick={onInstantGrade} style={instantHero}>
        <span style={heroTitle}>Not in our catalog yet — grade it right now</span>
        <span style={heroSub}>Snap the inactive ingredients label for an Instant Grade</span>
      </button>
      <button type="button" onClick={onSearchByName} style={searchSecondary}>
        Search by name
      </button>
      {isMaster ? <MasterExtras /> : null}
    </div>
  );
}

export function SearchEmptyMiss({
  isMaster,
  onAddPhotos,
}: {
  isMaster: boolean;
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
      {isMaster ? <MasterExtras /> : null}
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
  background: '#faf7f2',
  minHeight: '100%',
  padding: '1.35rem 1.15rem 1.5rem',
  fontFamily: 'var(--font-inter), sans-serif',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  justifyContent: 'flex-start',
  boxSizing: 'border-box',
};

const missLine: CSSProperties = {
  margin: '0 0 0.85rem',
  fontSize: '0.95rem',
  fontWeight: 500,
  color: '#3a433e',
  lineHeight: 1.45,
};

const instantHero: CSSProperties = {
  width: '100%',
  margin: '0 0 0.85rem',
  padding: '1.25rem 1.15rem',
  background: GREEN,
  color: '#fff',
  border: 'none',
  borderRadius: 18,
  fontFamily: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  boxShadow: '0 10px 24px rgba(45, 74, 62, 0.22)',
};

const heroTitle: CSSProperties = {
  display: 'block',
  fontSize: '1.28rem',
  fontWeight: 800,
  lineHeight: 1.25,
  letterSpacing: '-0.01em',
};

const heroSub: CSSProperties = {
  display: 'block',
  marginTop: '0.45rem',
  fontSize: '0.95rem',
  fontWeight: 500,
  lineHeight: 1.4,
  color: 'rgba(255,255,255,0.92)',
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
