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
                left: 12,
                right: 108,
                top: 12,
                zIndex: 2,
                display: 'flex',
                justifyContent: 'center',
                pointerEvents: 'none',
              }}>
                <div style={{
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  lineHeight: 1.25,
                  textAlign: 'center',
                  textShadow: '0 1px 2px rgba(0,0,0,0.65)',
                  background: 'rgba(0,0,0,0.72)',
                  borderRadius: 999,
                  padding: '0.35rem 0.75rem',
                }}>
                  Hover over the barcode.
                </div>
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
          <button
            type="button"
            onClick={onScan}
            aria-label="Tap to Scan"
            style={{
              width: 102,
              height: 102,
              flexShrink: 0,
              background: GREEN,
              color: '#fff',
              border: 'none',
              borderRadius: '50%',
              padding: '0 0.5rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'inherit',
              fontWeight: 700,
              fontSize: '0.92rem',
              lineHeight: 1.15,
              textAlign: 'center',
            }}
          >
            Tap to Scan
          </button>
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
