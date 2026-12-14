'use client';

import { useEffect, useState } from 'react';

const GREEN = '#2d4a3e';
const SLOW_MS = 10000;

const RING = `
@keyframes kyr-load-spin { to { transform: rotate(360deg); } }
@keyframes kyr-load-pulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(0.94); opacity: 0.78; }
}
.kyr-load-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 3px solid #e4efe8;
  border-top-color: #2d4a3e;
  animation: kyr-load-spin 0.9s linear infinite;
}
.kyr-load-mark {
  animation: kyr-load-pulse 1.5s ease-in-out infinite;
}
`;

export default function BrandLoadingScreen({
  subtitle,
  fill = false,
}: {
  subtitle?: string;
  fill?: boolean;
}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div style={{
      minHeight: fill ? 0 : '60vh',
      height: fill ? '100%' : undefined,
      flex: fill ? 1 : undefined,
      width: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#faf7f2',
      padding: fill ? '0.6rem' : '2.5rem 1.25rem',
      boxSizing: 'border-box',
      overflow: slow ? 'visible' : 'hidden',
    }}>
      <style>{RING}</style>
      <div style={{ textAlign: 'center' }}>
        <div style={{ position: 'relative', width: fill ? 92 : 168, height: fill ? 92 : 168, margin: '0 auto' }}>
          <div className="kyr-load-ring" aria-hidden="true" />
          <img
            src="/kyr-home-logo.png"
            alt="Know Your Remedy"
            width={534}
            height={541}
            className="kyr-load-mark"
            style={{
              position: 'absolute',
              inset: fill ? 8 : 18,
              width: fill ? 'calc(100% - 16px)' : 'calc(100% - 36px)',
              height: fill ? 'calc(100% - 16px)' : 'calc(100% - 36px)',
              objectFit: 'contain',
            }}
          />
        </div>
        <p style={{
          margin: fill ? '0.45rem 0 0' : '1.15rem 0 0',
          color: '#1a2e27',
          fontWeight: 700,
          fontSize: fill ? '0.95rem' : '1.2rem',
          letterSpacing: '0.01em',
          fontFamily: 'var(--font-inter), sans-serif',
        }}>
          Loading...
        </p>
        {slow ? (
          <>
            <p style={{
              margin: fill ? '0.4rem 0 0' : '0.55rem 0 0',
              color: '#5c574e',
              fontSize: fill ? '0.82rem' : 'clamp(0.85rem, 3.4vw, 0.9rem)',
              fontWeight: 500,
              lineHeight: 1.3,
              fontFamily: 'var(--font-inter), sans-serif',
            }}
            >
              Taking longer than usual
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                marginTop: fill ? '0.7rem' : '0.85rem',
                minHeight: 44,
                height: 44,
                padding: '0 22px',
                border: 'none',
                borderRadius: 999,
                background: GREEN,
                color: '#fff',
                fontWeight: 700,
                fontSize: fill ? '0.9rem' : '0.95rem',
                fontFamily: 'var(--font-inter), sans-serif',
                WebkitAppearance: 'none',
                WebkitTapHighlightColor: 'transparent',
                touchAction: 'manipulation',
                cursor: 'pointer',
              }}
            >
              Reload
            </button>
          </>
        ) : null}
        {subtitle ? (
          <p style={{
            margin: '0.35rem 0 0',
            color: '#5c574e',
            fontSize: '0.95rem',
            fontFamily: 'var(--font-inter), sans-serif',
          }}>
            {subtitle}
          </p>
        ) : null}
      </div>
    </div>
  );
}
