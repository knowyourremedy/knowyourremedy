'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { readSession } from '@/lib/account/readSession';
import { supabase } from '@/lib/supabase';
import { openGradeMeanings } from '@/components/app/GradeMeanings';

const HEADER = '#23483a';
const INK = '#1e3329';

export function BeforeYouStartCard({
  busy,
  error,
  onUnderstand,
  dogName,
}: {
  busy?: boolean;
  error?: string;
  onUnderstand: () => void;
  dogName?: string;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="before-you-start-title"
      style={{
        width: 'min(360px, 100%)',
        maxHeight: '100%',
        background: '#faf7f2',
        borderRadius: 22,
        overflow: 'auto',
        boxShadow: '0 18px 50px rgba(20, 28, 24, 0.28)',
        color: INK,
        fontFamily: 'var(--font-inter), sans-serif',
      }}
    >
      <div style={{ background: HEADER, color: '#fff', textAlign: 'center', padding: '18px 18px 16px' }}>
        <p style={{ margin: 0, fontFamily: 'var(--font-playfair), Georgia, serif', fontWeight: 700, fontSize: 15 }}>
          Know<span style={{ color: '#9dbea8' }}>Your</span>Remedy
        </p>
        <h2 id="before-you-start-title" style={{
          margin: '8px 0 0',
          fontFamily: 'var(--font-playfair), Georgia, serif',
          fontWeight: 700,
          fontSize: 30,
          lineHeight: 1.15,
          letterSpacing: '-0.02em',
        }}
        >
          Before you start
        </h2>
        {dogName ? (
          <div style={{ display: 'inline-block', marginTop: 8, background: '#e6edf2', color: '#2b4254', borderRadius: 999, padding: '4px 10px', fontSize: 13, fontWeight: 700 }}>
            {dogName}&apos;s dog profile
          </div>
        ) : null}
      </div>
      <div style={{ padding: '18px 20px 20px', fontSize: 17, lineHeight: 1.45 }}>
        <p style={{ margin: 0 }}>
          <strong style={{ color: '#27ae60' }}>Clean</strong>,{' '}
          <strong style={{ color: '#c4a035' }}>Usable</strong>, and{' '}
          <strong style={{ color: '#c0392b' }}>Not clean</strong>{' '}
          grades describe the {dogName ? 'ingredients' : 'inactive ingredients'} in a product.
        </p>
        <p style={{ margin: '14px 0 0' }}>
          They are <strong>not advice</strong> to {dogName ? 'give' : 'take'}, avoid, or combine any medicine or supplement{dogName ? ' for your dog' : ''}.
        </p>
        <button
          type="button"
          onClick={() => openGradeMeanings({ dog: Boolean(dogName), dogName })}
          style={{
            marginTop: 12,
            border: 0,
            background: 'transparent',
            padding: 0,
            color: dogName ? '#46627a' : '#2d4a3e',
            font: 'inherit',
            fontSize: 15,
            fontWeight: 700,
            textDecoration: 'underline',
            textUnderlineOffset: 3,
            cursor: 'pointer',
          }}
        >
          What the grades mean
        </button>
        <div style={{ height: 1, background: '#e4ddd0', margin: '16px 0' }} />
        {dogName ? (
          <p style={{ margin: '0 0 14px' }}>
            When dose limits apply, grades also consider your dog&apos;s weight and daily dose.
          </p>
        ) : null}
        <p style={{ margin: 0 }}>
          <strong>{dogName ? 'Always ask your veterinarian' : 'Always ask your physician or pharmacist'}</strong> whether a product is right for {dogName ? 'your dog' : 'you'}, or whether {dogName ? 'it can be given' : 'you can take it'} with something else, regardless of how it&apos;s graded on Know Your Remedy.
        </p>
        {error ? <p role="alert" style={{ margin: '12px 0 0', color: '#8a3a32', fontSize: 14 }}>{error}</p> : null}
        <button
          type="button"
          onClick={onUnderstand}
          disabled={busy}
          style={{
            marginTop: 18,
            width: '100%',
            minHeight: 48,
            border: 0,
            borderRadius: 999,
            background: dogName ? '#46627a' : '#2d4a3e',
            color: '#fff',
            font: 'inherit',
            fontSize: 17,
            fontWeight: 600,
            cursor: busy ? 'default' : 'pointer',
          }}
        >
          {busy ? 'Saving…' : 'I understand'}
        </button>
      </div>
    </div>
  );
}

export default function BeforeYouStart() {
  const [open, setOpen] = useState(false);
  const [userId, setUserId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const look = () => {
      void readSession().then(async ({ data }) => {
        const id = data.session?.user?.id ?? '';
        if (cancelled) return;
        if (!id) {
          setOpen(false);
          return;
        }
        setUserId(id);
        const row = await supabase
          .from('profiles')
          .select('grade_notice_acknowledged_at')
          .eq('id', id)
          .maybeSingle();
        if (cancelled) return;
        if (row.error) {
          setOpen(false);
          return;
        }
        setOpen(row.data?.grade_notice_acknowledged_at == null);
      });
    };
    look();
    const { data: auth } = supabase.auth.onAuthStateChange(() => { look(); });
    return () => {
      cancelled = true;
      auth.subscription.unsubscribe();
    };
  }, []);

  async function acknowledge() {
    if (!userId || busy) return;
    setBusy(true);
    setError('');
    const saved = await supabase
      .from('profiles')
      .update({ grade_notice_acknowledged_at: new Date().toISOString() })
      .eq('id', userId)
      .select('grade_notice_acknowledged_at')
      .maybeSingle();
    setBusy(false);
    if (saved.error || !saved.data?.grade_notice_acknowledged_at) {
      setError('We couldn\'t save that. Try again.');
      return;
    }
    setOpen(false);
  }

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="presentation"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1600,
        background: 'rgba(15, 23, 42, 0.32)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'max(24px, env(safe-area-inset-top)) 20px max(24px, env(safe-area-inset-bottom))',
        boxSizing: 'border-box',
      }}
    >
      <BeforeYouStartCard busy={busy} error={error} onUnderstand={() => { void acknowledge(); }} />
    </div>,
    document.body,
  );
}
