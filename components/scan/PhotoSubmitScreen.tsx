'use client';

import { useState, type CSSProperties } from 'react';
import { createClient } from '@supabase/supabase-js';

const GREEN = '#2d4a3e';

type Result = {
  ok: boolean;
  error?: string;
  destination?: 'inbox' | 'published';
  reasons?: string[];
  pendingCopy?: string | null;
  disabled?: boolean;
};

async function authHeader(): Promise<HeadersInit | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const client = createClient(url, key);
  const { data } = await client.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;
  return { Authorization: `Bearer ${token}` };
}

export default function PhotoSubmitScreen({
  upc,
  isMaster,
  onClose,
}: {
  upc: string;
  isMaster: boolean;
  onClose: () => void;
}) {
  const [productName, setProductName] = useState('');
  const [formName, setFormName] = useState('');
  const [packCount, setPackCount] = useState('');
  const [lines, setLines] = useState('');
  const [front, setFront] = useState<File | null>(null);
  const [facts, setFacts] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function submit(intent: 'publish' | 'inbox') {
    if (!front || !facts) {
      setResult({ ok: false, error: 'Choose the front photo and the facts photo.' });
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const headers = await authHeader();
      if (!headers) {
        setResult({ ok: false, error: 'Sign in to save a preview.' });
        return;
      }
      const body = new FormData();
      body.set('upc', upc);
      body.set('productName', productName);
      body.set('form', formName);
      body.set('packCount', packCount);
      body.set('inactiveLines', lines);
      body.set('intent', intent);
      body.set('front', front);
      body.set('facts', facts);
      const response = await fetch('/api/review-inbox', { method: 'POST', headers, body });
      const payload = await response.json() as Result;
      setResult(payload);
    } catch (err) {
      console.error('review inbox submit failed', err instanceof Error ? err.message : 'unknown');
      setResult({ ok: false, error: 'The preview could not be saved.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{
      background: '#faf7f2',
      minHeight: '100%',
      padding: '1.15rem 1.1rem 1.4rem',
      fontFamily: 'var(--font-inter), sans-serif',
    }}>
      <button type="button" onClick={onClose} style={textButton}>Back</button>
      {isMaster ? <div style={badge}>Master</div> : null}
      <h2 style={title}>Add photos of this bottle for an instant grade</h2>
      <p style={note}>Code saved from scan: {upc}</p>
      <label style={label}>
        Front of carton
        <input type="file" accept="image/*" onChange={(event) => setFront(event.target.files?.[0] ?? null)} />
      </label>
      <label style={label}>
        Other Ingredients / Facts
        <input type="file" accept="image/*" onChange={(event) => setFacts(event.target.files?.[0] ?? null)} />
      </label>
      <label style={label}>
        Name on the front
        <input value={productName} onChange={(event) => setProductName(event.target.value)} style={field} />
      </label>
      <label style={label}>
        Form
        <input value={formName} onChange={(event) => setFormName(event.target.value)} style={field} />
      </label>
      <label style={label}>
        Count
        <input value={packCount} onChange={(event) => setPackCount(event.target.value)} style={field} />
      </label>
      <label style={label}>
        Inactive lines, one per line
        <textarea value={lines} onChange={(event) => setLines(event.target.value)} rows={5} style={field} />
      </label>
      <button type="button" disabled={busy} onClick={() => submit('publish')} style={primary}>
        {busy ? 'Saving…' : 'Add photos of this bottle'}
      </button>
      {isMaster ? (
        <button type="button" disabled={busy} onClick={() => submit('inbox')} style={secondary}>
          Force-save to inbox
        </button>
      ) : null}
      {result?.ok && result.destination === 'inbox' ? (
        <p style={note}>Saved to the review inbox. This is not a live grade.</p>
      ) : null}
      {result?.ok && result.pendingCopy ? <p style={note}>{result.pendingCopy}</p> : null}
      {result && !result.ok ? <p style={note}>{result.error}</p> : null}
      {isMaster && result?.reasons && result.reasons.length > 0 ? (
        <ul style={{ margin: '0.6rem 0 0', paddingLeft: '1.1rem', color: '#5a635e', fontSize: '0.78rem' }}>
          {result.reasons.map((reason) => <li key={reason}>{reason}</li>)}
        </ul>
      ) : null}
    </div>
  );
}

const title: CSSProperties = {
  margin: '0.4rem 0 0.35rem',
  fontSize: '1.05rem',
  color: '#111',
  lineHeight: 1.3,
};
const note: CSSProperties = { margin: '0.35rem 0 0', color: '#5a635e', fontSize: '0.84rem', lineHeight: 1.45 };
const label: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4, marginTop: '0.7rem', fontSize: '0.78rem', fontWeight: 700, color: '#2d4a3e' };
const field: CSSProperties = { font: 'inherit', fontWeight: 500, border: '1px solid #e5dfd4', borderRadius: 10, padding: '0.55rem 0.7rem' };
const primary: CSSProperties = { width: '100%', marginTop: '0.9rem', background: GREEN, color: '#fff', border: 'none', borderRadius: 999, padding: '0.75rem 0.9rem', fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' };
const secondary: CSSProperties = { width: '100%', marginTop: 8, background: 'transparent', color: GREEN, border: `1px solid ${GREEN}`, borderRadius: 999, padding: '0.75rem 0.9rem', fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' };
const textButton: CSSProperties = { background: 'none', border: 'none', color: GREEN, fontWeight: 700, padding: 0, fontFamily: 'inherit', cursor: 'pointer' };
const badge: CSSProperties = { display: 'inline-block', marginTop: 8, background: GREEN, color: '#fff', borderRadius: 999, padding: '0.15rem 0.55rem', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' };
