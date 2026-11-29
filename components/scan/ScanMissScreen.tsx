'use client';

import type { CSSProperties } from 'react';

const GREEN = '#2d4a3e';
const BLACK = '#111111';
const GRAY = '#8a918c';

const MISS_HEADLINE = 'This barcode isn’t registered yet.';
const MISS_HOOK = 'Search the name on the bottle — the product may already be in the catalog.';
const MISS_HELPER = 'We’ll keep this code so you don’t have to scan again.';
const SEARCH_HEADLINE = 'No match in the catalog.';
const SEARCH_HOOK = 'Add photos of this bottle for an instant grade.';
const SEARCH_HELPER = 'Grade is from your label photos and pending verification. Not a verified catalog listing yet.';
const PHOTO_TOAST = 'Photo review coming soon.';

export { PHOTO_TOAST };

function BarcodeSlash() {
  return (
    <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true">
      <g fill={BLACK}>
        <rect x="10" y="16" width="4" height="40" />
        <rect x="18" y="16" width="2" height="40" />
        <rect x="24" y="16" width="6" height="40" />
        <rect x="34" y="16" width="2" height="40" />
        <rect x="40" y="16" width="4" height="40" />
        <rect x="48" y="16" width="2" height="40" />
        <rect x="54" y="16" width="6" height="40" />
      </g>
      <path d="M14 54 L58 18" stroke={BLACK} strokeWidth="3" strokeLinecap="round" />
    </svg>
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
      <BarcodeSlash />
      <h2 style={headline}>{MISS_HEADLINE}</h2>
      <p style={hook}>{MISS_HOOK}</p>
      <p style={helper}>{MISS_HELPER}</p>
      <button type="button" onClick={onSearchByName} style={searchByName}>
        <span>This product might already be in our catalog under a different barcode.</span>
        <span>Tap to search by name.</span>
      </button>
      <button type="button" onClick={onInstantGrade} style={instantButton}>
        <span>Not in our database yet</span>
        <span>Tap for an instant grade</span>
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
  alignItems: 'flex-start',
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

const searchByName: CSSProperties = {
  width: '100%',
  margin: '0 0 0.75rem',
  padding: 0,
  background: 'none',
  border: 'none',
  color: GREEN,
  fontWeight: 700,
  fontSize: '0.95rem',
  lineHeight: 1.45,
  fontFamily: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
};

const instantButton: CSSProperties = {
  width: '100%',
  background: GREEN,
  color: '#fff',
  border: `1px solid ${GREEN}`,
  borderRadius: 16,
  padding: '0.75rem 0.9rem',
  fontSize: '0.9rem',
  fontWeight: 700,
  fontFamily: 'inherit',
  cursor: 'pointer',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 2,
  lineHeight: 1.3,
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
