'use client';

import type { CSSProperties, ReactNode } from 'react';

const CANVAS = '#f1ece2';
const GREEN = '#2d4a3e';
const ROYAL = '#1D4ED8';

export default function ScannerStage({
  mode,
  onScan,
  onClose,
  onSearch,
  camera,
  cameraError,
  dog = false,
}: {
  mode: 'rest' | 'camera';
  onScan: () => void;
  onClose: () => void;
  onSearch?: () => void;
  camera?: ReactNode;
  cameraError: string | null;
  dog?: boolean;
}) {
  return (
    <div style={{
      flex: '1 1 auto',
      height: '100%',
      minHeight: 0,
      width: '100%',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: mode === 'rest' ? 'center' : 'flex-start',
      background: CANVAS,
      padding: mode === 'rest' ? '0.35rem 0.4rem' : '0.85rem 0.4rem 0.55rem',
      boxSizing: 'border-box',
    }}>
      <div style={{
        flex: '1 1 auto',
        minHeight: 0,
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        containerType: 'size',
      }}>
        <div
          data-scanner-frame
          style={{
            width: mode === 'camera'
              ? 'min(100cqw, calc((100cqh - 1.2rem) * 534 / 541))'
              : 'min(100cqw, calc((100cqh - 13.5rem) * 534 / 541))',
            aspectRatio: '534 / 541',
            position: 'relative',
            flexShrink: 0,
          }}
        >
          {mode === 'camera' ? (
            <>
              {camera}
              <div style={{
                position: 'absolute',
                top: 12,
                left: 12,
                right: 12,
                zIndex: 3,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                pointerEvents: 'none',
              }}>
                <p style={{
                  margin: 0,
                  flex: 1,
                  background: 'rgba(17, 17, 17, 0.72)',
                  color: '#fff',
                  borderRadius: 999,
                  padding: '0.45rem 0.8rem',
                  fontSize: '0.82rem',
                  fontWeight: 650,
                  lineHeight: 1.35,
                  textAlign: 'center',
                }}>
                  Hold the barcode inside the box. It scans automatically.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close camera"
                  style={{
                    pointerEvents: 'auto',
                    width: 36,
                    height: 36,
                    flexShrink: 0,
                    borderRadius: '50%',
                    border: 'none',
                    background: 'rgba(17, 17, 17, 0.72)',
                    color: '#fff',
                    fontSize: '1.15rem',
                    lineHeight: 1,
                    cursor: 'pointer',
                  }}
                >
                  ×
                </button>
              </div>
              <img
                src="/kyr-home-corners.png"
                alt=""
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'fill',
                  pointerEvents: 'none',
                  zIndex: 1,
                }}
              />
            </>
          ) : (
            <button
              type="button"
              onClick={onScan}
              style={{
                position: 'absolute',
                inset: 0,
                border: 'none',
                padding: 0,
                margin: 0,
                background: 'transparent',
                cursor: 'pointer',
              }}
            >
              <img
                src="/kyr-home-logo.png"
                alt="Know Your Remedy"
                width={534}
                height={541}
                style={{ width: '100%', height: '100%', objectFit: 'fill', display: 'block' }}
              />
            </button>
          )}
        </div>
      <div style={{
        flexShrink: 0,
        marginTop: '0.45rem',
        textAlign: 'center',
        width: '100%',
      }}>
        {mode === 'camera' ? null : (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 18 }}>
            <button
              type="button"
              onClick={onScan}
              style={{
                ...wideButton(dog ? '#46627a' : GREEN),
                boxSizing: 'border-box',
                height: 84,
                minHeight: 84,
                gap: 18,
                padding: '0 12px',
                fontWeight: 700,
                fontSize: 'clamp(1.6rem, 6.5vw, 1.75rem)',
                lineHeight: 1,
                whiteSpace: 'nowrap',
                textSizeAdjust: '100%',
                WebkitTextSizeAdjust: '100%',
              }}
            >
              <BarcodeIcon />
              <span style={{ flexShrink: 0 }}>Tap to Scan</span>
            </button>
            <button type="button" onClick={onSearch} style={searchCard}>
              <span style={searchCardTop}>
                <LaptopIcon />
                <span style={searchCardTitle}>Shopping online? Search our catalog</span>
                <SearchCue />
              </span>
              <span style={searchCardBottom}>
                <span style={searchIconSlot}><PhotoIcon color={ROYAL} size={20} /></span>
                <span style={searchCardSub}>Not there? Grade it from screenshots</span>
              </span>
            </button>
          </div>
        )}
        {cameraError && mode !== 'camera' ? (
          <p style={{
            margin: '0.55rem auto 0',
            maxWidth: 280,
            fontSize: '0.88rem',
            lineHeight: 1.45,
            color: '#5a635e',
            fontWeight: 500,
          }}>
            {cameraError}
          </p>
        ) : null}
      </div>
      </div>
    </div>
  );
}

export function wideButton(background: string): CSSProperties {
  return {
    width: '100%',
    minHeight: 52,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    background,
    color: '#fff',
    border: 'none',
    borderRadius: 16,
    padding: '0.85rem 1rem',
    fontFamily: 'inherit',
    fontWeight: 750,
    fontSize: '1rem',
    lineHeight: 1.25,
    cursor: 'pointer',
  };
}

const BARCODE_BARS: Array<[number, number]> = [
  [1.2, 3.2],
  [5.4, 1.6],
  [8, 5.8],
  [14.8, 1.6],
  [17.4, 3.4],
  [21.8, 6.8],
  [29.6, 1.6],
  [32.2, 5],
  [38.2, 1.8],
  [41, 6],
  [48, 2.8],
  [51.8, 6.2],
];

function BarcodeIcon() {
  return (
    <svg viewBox="0 0 60 42" aria-hidden="true" style={{ width: 'clamp(60px, 20vw, 64px)', height: 'clamp(42px, 12vw, 44px)', minWidth: 60, maxWidth: 64, minHeight: 42, maxHeight: 44, flex: '0 0 auto', flexShrink: 0, display: 'block' }}>
      {BARCODE_BARS.map(([x, width]) => (
        <rect key={x} x={x} y="1" width={width} height="40" fill="#fff" />
      ))}
    </svg>
  );
}

export function PhotoIcon({ color = '#fff', size = 18 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.2" y="5" width="17.6" height="14" rx="2.2" stroke={color} strokeWidth="1.8" />
      <circle cx="8.2" cy="9.4" r="1.45" fill={color} />
      <path d="M4.2 16.4l4.1-3.3 2.5 2.1 3.1-3.3 5.9 4.5" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

function SearchCue() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ opacity: 0.85, flexShrink: 0 }}>
      <circle cx="11" cy="11" r="6.2" stroke="#fff" strokeWidth="1.6" />
      <path d="M15.8 15.8L20 20" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

const searchCard: CSSProperties = {
  width: '100%',
  padding: 0,
  border: `1.5px solid ${ROYAL}`,
  borderRadius: 16,
  overflow: 'hidden',
  background: '#fff',
  cursor: 'pointer',
  fontFamily: 'inherit',
  textAlign: 'left',
};

const searchCardTop: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  minHeight: 44,
  padding: '0.65rem 1rem',
  background: ROYAL,
  color: '#fff',
};

const searchCardTitle: CSSProperties = {
  flex: 1,
  minWidth: 0,
  fontSize: '1rem',
  fontWeight: 750,
  lineHeight: 1.25,
  letterSpacing: '-0.02em',
  whiteSpace: 'nowrap',
};

const searchCardBottom: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  minHeight: 44,
  padding: '0.65rem 1rem',
  background: '#fff',
  color: ROYAL,
};

const searchIconSlot: CSSProperties = {
  width: 22,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const searchCardSub: CSSProperties = {
  fontSize: '0.92rem',
  fontWeight: 700,
  lineHeight: 1.25,
  color: ROYAL,
};

function LaptopIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4" y="5" width="16" height="11" rx="1.5" stroke="#fff" strokeWidth="1.7" />
      <path d="M2.5 18.5h19" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}
