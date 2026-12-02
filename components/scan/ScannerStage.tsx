'use client';

import type { ReactNode } from 'react';
import { KnowYourRemedyWordmark } from '@/components/app/AppChrome';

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
      justifyContent: mode === 'rest' ? 'center' : 'flex-start',
      background: CANVAS,
      padding: mode === 'rest' ? '0.35rem 0.4rem' : '0.85rem 0.4rem 0.55rem',
      boxSizing: 'border-box',
    }}>
      <div
        onClick={mode === 'rest' ? onScan : undefined}
        style={{
          flexShrink: 0,
          marginBottom: '0.55rem',
          fontFamily: 'var(--font-playfair), Georgia, serif',
          fontSize: 'clamp(1.2rem, 5.2vw, 1.55rem)',
          letterSpacing: '0.01em',
          lineHeight: 1.15,
          textAlign: 'center',
          cursor: mode === 'rest' ? 'pointer' : 'default',
        }}
      >
        <KnowYourRemedyWordmark size="clamp(1.2rem, 5.2vw, 1.55rem)" />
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
            width: mode === 'camera'
              ? 'min(100cqw, calc((100cqh - 5.6rem) * 534 / 541))'
              : 'min(100cqw, calc((100cqh - 2.6rem) * 534 / 541))',
            aspectRatio: '534 / 541',
            position: 'relative',
            flexShrink: 0,
          }}
        >
          {mode === 'camera' ? (
            <>
              {camera}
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
          <>
            <p style={{
              margin: '0 0 1.15rem',
              color: GREEN,
              fontWeight: 700,
              fontSize: '1.25rem',
              lineHeight: 1.25,
              textAlign: 'center',
              pointerEvents: 'none',
            }}>
              Hover over the barcode.
            </p>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: '#fff',
                border: `1px solid ${GREEN}`,
                borderRadius: 999,
                color: GREEN,
                fontWeight: 700,
                fontSize: '1.05rem',
                fontFamily: 'inherit',
                cursor: 'pointer',
                minHeight: 40,
                padding: '0.4rem 1.15rem',
              }}
            >
              Close
            </button>
          </>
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
