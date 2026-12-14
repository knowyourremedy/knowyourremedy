'use client';

import { useState } from 'react';

const GREEN = '#2d4a3e';
const BLUE = '#1D4ED8';
const MUTED = '#5d675f';

export function ZipSheet({
  initial,
  onSave,
  onSkip,
  onRemove,
  onClose,
}: {
  initial: string;
  onSave: (zip: string) => void;
  onSkip?: () => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const [zip, setZip] = useState(initial);
  const ready = /^\d{5}$/.test(zip);
  return (
    <div role="presentation" onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 40, background: 'rgba(26, 46, 39, 0.35)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={(event) => event.stopPropagation()} style={{
        width: '100%',
        maxWidth: 560,
        background: '#faf7f2',
        borderRadius: '18px 18px 0 0',
        padding: '18px 16px calc(16px + env(safe-area-inset-bottom))',
        boxSizing: 'border-box',
      }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Pin />
          <h2 style={{ margin: 0, fontSize: '1.25rem', color: GREEN }}>See deals near you?</h2>
        </div>
        <p style={{ margin: '12px 0 0', fontWeight: 700, color: GREEN }}>You&apos;ll always see online deals.</p>
        <p style={{ margin: '6px 0 0', color: MUTED, lineHeight: 1.4 }}>Add your ZIP code to also see in-store sales at stores near you.</p>
        <input
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={5}
          value={zip}
          aria-label="ZIP code"
          onChange={(event) => setZip(event.target.value.replace(/\D/g, '').slice(0, 5))}
          style={{
            marginTop: 14,
            width: '100%',
            boxSizing: 'border-box',
            minHeight: 44,
            borderRadius: 12,
            border: '1px solid #dad2c3',
            background: '#fff',
            fontSize: 16,
            padding: '0 12px',
            fontFamily: 'inherit',
          }}
        />
        <button
          type="button"
          disabled={!ready}
          onClick={() => ready && onSave(zip)}
          style={{
            marginTop: 10,
            width: '100%',
            height: 44,
            border: 'none',
            borderRadius: 12,
            background: ready ? BLUE : '#c5ced9',
            color: '#fff',
            fontWeight: 700,
            fontFamily: 'inherit',
          }}
        >
          {initial ? 'Save ZIP' : 'Add ZIP'}
        </button>
        {onSkip ? (
          <button type="button" onClick={onSkip} style={{ marginTop: 8, width: '100%', minHeight: 44, border: 'none', background: 'transparent', color: GREEN, fontWeight: 700, fontFamily: 'inherit' }}>
            Not now, show online deals
          </button>
        ) : null}
        {onRemove ? (
          <button type="button" onClick={onRemove} style={{ marginTop: 4, width: '100%', minHeight: 44, border: 'none', background: 'transparent', color: '#8a2a1f', fontWeight: 700, fontFamily: 'inherit' }}>
            Remove ZIP
          </button>
        ) : null}
        <p style={{ margin: '8px 0 0', fontSize: '0.75rem', lineHeight: 1.4, color: MUTED }}>
          We only save your ZIP code, never your exact location. You can change or remove it any time from Deal$.
        </p>
      </div>
    </div>
  );
}

export function ZipBanner({ onAdd, onDismiss }: { onAdd: () => void; onDismiss: () => void }) {
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', background: '#fff', border: '1px solid #dad2c3', borderRadius: 12, padding: '8px 10px', marginBottom: 12 }}>
      <p style={{ margin: 0, flex: 1, fontSize: '0.78rem', lineHeight: 1.35, color: GREEN }}>
        You&apos;re seeing online deals. Add your ZIP for in-store sales near you.
      </p>
      <button type="button" onClick={onAdd} style={{ border: 'none', background: 'transparent', color: BLUE, fontWeight: 700, fontFamily: 'inherit', minHeight: 44 }}>Add ZIP</button>
      <button type="button" aria-label="Dismiss" onClick={onDismiss} style={{ border: 'none', background: 'transparent', color: MUTED, fontWeight: 700, minWidth: 44, minHeight: 44 }}>✕</button>
    </div>
  );
}

export function ZipPill({ zip, onPress }: { zip: string; onPress: () => void }) {
  return (
    <button type="button" onClick={onPress} style={{ marginBottom: 10, minHeight: 36, padding: '0 12px', borderRadius: 999, border: '1px solid #dad2c3', background: '#fff', color: GREEN, fontWeight: 700, fontFamily: 'inherit' }}>
      {`${zip} · Change`}
    </button>
  );
}

function Pin() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 22s7-7.2 7-12a7 7 0 1 0-14 0c0 4.8 7 12 7 12z" fill="none" stroke={GREEN} strokeWidth="1.6" />
      <circle cx="12" cy="10" r="2.2" fill={GREEN} />
    </svg>
  );
}
