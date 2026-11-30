'use client';

import type { ReactNode } from 'react';

const CANVAS = '#faf7f2';
const GREEN = '#2d4a3e';

export default function ScannerStage({
  mode,
  onScan,
  onClose,
  camera,
  cameraError,
}: {
  mode: 'rest' | 'camera';
  onScan: () => void;
  onClose: () => void;
  camera?: ReactNode;
  cameraError: string | null;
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
      background: CANVAS,
      padding: '0.85rem 0.4rem 0.55rem',
      boxSizing: 'border-box',
    }}>
      <div
        onClick={mode === 'rest' ? onScan : undefined}
        style={{
          flexShrink: 0,
          marginBottom: '0.55rem',
          fontFamily: 'var(--font-playfair), Georgia, serif',
          fontSize: 'clamp(1.2rem, 5.2vw, 1.55rem)',
          fontWeight: 700,
          color: GREEN,
          letterSpacing: '0.01em',
          lineHeight: 1.15,
          textAlign: 'center',
          cursor: mode === 'rest' ? 'pointer' : 'default',
        }}
      >
        Know Your Remedy
      </div>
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
            width: 'min(100cqw, calc((100cqh - 2.6rem) * 534 / 541))',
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
                left: 0,
                right: 0,
                top: 12,
                textAlign: 'center',
                color: '#fff',
                fontWeight: 700,
                fontSize: '0.95rem',
                textShadow: '0 1px 2px rgba(0,0,0,0.65)',
                pointerEvents: 'none',
              }}>
                Hover over the barcode.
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
        {mode === 'camera' ? (
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: GREEN,
              fontWeight: 700,
              fontSize: '1.05rem',
              fontFamily: 'inherit',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            Close
          </button>
        ) : (
          <>
            <div
              onClick={onScan}
              style={{
                fontSize: '1.05rem',
                fontWeight: 600,
                color: GREEN,
                cursor: 'pointer',
              }}
            >
              Tap here to start scanning.
            </div>
            <button
              type="button"
              onClick={onScan}
              aria-label="Tap here to start scanning."
              style={{
                marginTop: '0.65rem',
                width: 102,
                height: 102,
                flexShrink: 0,
                background: GREEN,
                color: '#fff',
                border: 'none',
                borderRadius: '50%',
                padding: 0,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 5v12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M6.5 12.5L12 18l5.5-5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </>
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
