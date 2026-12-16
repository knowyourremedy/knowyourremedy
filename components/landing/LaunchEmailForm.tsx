'use client';

import { useState, type FormEvent } from 'react';
import { normalizeLaunchEmail } from '@/lib/landing/launchEmail';

export default function LaunchEmailForm({ tone }: { tone: 'card' | 'band' }) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const band = tone === 'band';

  async function submit(event: FormEvent) {
    event.preventDefault();
    const clean = normalizeLaunchEmail(email);
    if (!clean) {
      setStatus('error');
      setMessage('Enter a valid email address.');
      return;
    }
    setStatus('sending');
    setMessage('');
    try {
      const response = await fetch('/api/launch-signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) {
        setStatus('error');
        setMessage(body.error || 'We couldn\'t save that yet. Try again in a moment.');
        return;
      }
      setStatus('done');
      setMessage('You\u2019re on the list. We\u2019ll email you when Know Your Remedy opens.');
      setEmail('');
    } catch {
      setStatus('error');
      setMessage('We couldn\'t save that yet. Try again in a moment.');
    }
  }

  return (
    <form onSubmit={submit}>
      <div style={{ display: 'flex', gap: 8, marginTop: band ? 14 : 12 }}>
        <input
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          aria-label="Email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          style={{
            flex: 1,
            minWidth: 0,
            height: 46,
            border: '1px solid #d4d1c5',
            borderRadius: 10,
            padding: '0 12px',
            font: 'inherit',
            fontSize: 15,
            color: '#1f2a24',
            background: '#fff',
          }}
        />
        <button
          type="submit"
          disabled={status === 'sending'}
          style={{
            height: 46,
            padding: '0 16px',
            border: 0,
            borderRadius: 10,
            background: band ? '#fff' : '#2d4a3e',
            color: band ? '#2d4a3e' : '#fff',
            font: 'inherit',
            fontSize: 14.5,
            fontWeight: 600,
            whiteSpace: 'nowrap',
            cursor: status === 'sending' ? 'default' : 'pointer',
          }}
        >
          {status === 'sending' ? 'Saving…' : 'Notify me'}
        </button>
      </div>
      {message ? (
        <p role="status" style={{
          margin: '9px 0 0',
          fontSize: 12.5,
          lineHeight: 1.4,
          textAlign: 'left',
          color: band ? '#d5e3d8' : status === 'error' ? '#8a3a32' : '#3f6150',
        }}
        >
          {message}
        </p>
      ) : null}
    </form>
  );
}
