'use client';

import { useState, type CSSProperties } from 'react';
import { supabase } from '@/lib/supabase';

const GREEN = '#2d4a3e';

export type InstantGradeMasterCapture = {
  upc: string;
  front: string;
  facts: string;
  brand: string;
  productName: string;
  form: string;
  count: string;
  category: string;
  actives: string;
  inactiveLines: string;
};

type Result = {
  ok: boolean;
  error?: string;
  destination?: 'inbox' | 'published';
  reasons?: string[];
  pendingCopy?: string | null;
};

function dataUrlToFile(dataUrl: string, name: string): File | null {
  const [meta, body] = dataUrl.split(',');
  if (!body) return null;
  const type = /data:(.*?);/.exec(meta)?.[1] || 'image/jpeg';
  try {
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return new File([bytes], name, { type });
  } catch {
    return null;
  }
}

async function authHeader(): Promise<HeadersInit | null> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;
  return { Authorization: `Bearer ${token}` };
}

export default function InstantGradeMasterPublish({ capture }: { capture: InstantGradeMasterCapture }) {
  const [brand, setBrand] = useState(capture.brand);
  const [productName, setProductName] = useState(capture.productName);
  const [formName, setFormName] = useState(capture.form);
  const [packCount, setPackCount] = useState(capture.count);
  const [category, setCategory] = useState(capture.category);
  const [actives, setActives] = useState(capture.actives);
  const [lines, setLines] = useState(capture.inactiveLines);
  const [busy, setBusy] = useState(false);
  const [published, setPublished] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function submit(intent: 'publish' | 'inbox') {
    if (published) return;
    const front = dataUrlToFile(capture.front, 'front.jpg');
    const facts = dataUrlToFile(capture.facts, 'facts.jpg');
    if (!front || !facts) {
      setResult({ ok: false, error: 'The front photo and the facts photo are required.' });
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
      body.set('upc', capture.upc);
      body.set('brand', brand);
      body.set('productName', productName);
      body.set('category', category);
      body.set('form', formName);
      body.set('packCount', packCount);
      body.set('actives', actives);
      body.set('inactiveLines', lines);
      body.set('intent', intent);
      body.set('front', front);
      body.set('facts', facts);
      const response = await fetch('/api/review-inbox', { method: 'POST', headers, body });
      const payload = await response.json() as Result;
      setResult(payload);
      if (payload.ok && payload.destination === 'published') setPublished(true);
    } catch (err) {
      console.error('instant grade master publish failed', err instanceof Error ? err.message : 'unknown');
      setResult({ ok: false, error: 'The preview could not be saved.' });
    } finally {
      setBusy(false);
    }
  }

  const locked = busy || published;

  return (
    <section style={card} aria-label="Master review">
      <div style={badge}>Master</div>
      <h2 style={heading}>Publish to catalog</h2>
      <p style={note}>Code saved from scan: {capture.upc}</p>
      <Field label="Brand" value={brand} onChange={setBrand} disabled={locked} />
      <Field label="Name on the front" value={productName} onChange={setProductName} disabled={locked} />
      <Field label="Form" value={formName} onChange={setFormName} disabled={locked} />
      <Field label="Count" value={packCount} onChange={setPackCount} disabled={locked} />
      <Field label="Category" value={category} onChange={setCategory} disabled={locked} />
      <Field
        label="Active lines, one per line. Optional strength after a |."
        value={actives}
        onChange={setActives}
        disabled={locked}
        multiline
      />
      <Field
        label="Inactive lines, one per line"
        value={lines}
        onChange={setLines}
        disabled={locked}
        multiline
      />
      <button type="button" disabled={locked} onClick={() => { void submit('publish'); }} style={primary}>
        {busy ? 'Saving…' : 'Publish provisional grade'}
      </button>
      <button type="button" disabled={locked} onClick={() => { void submit('inbox'); }} style={secondary}>
        Force-save to inbox
      </button>
      {result?.ok && result.destination === 'published' ? (
        <p style={note}>
          Provisional grade is live (provisional-pending-review). {result.pendingCopy ?? ''} It is now in the catalog.
        </p>
      ) : null}
      {result?.ok && result.destination === 'inbox' ? (
        <p style={note}>Saved to the review inbox. This is not a live grade.</p>
      ) : null}
      {result && !result.ok ? <p style={note}>{result.error ?? 'The preview could not be saved.'}</p> : null}
      {result?.ok && result.destination === 'inbox' && result.reasons && result.reasons.length > 0 ? (
        <ul style={reasons}>
          {result.reasons.map((reason) => <li key={reason}>{reason}</li>)}
        </ul>
      ) : null}
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  disabled,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  multiline?: boolean;
}) {
  return (
    <label style={labelStyle}>
      <span>{label}</span>
      {multiline ? (
        <textarea value={value} rows={4} disabled={disabled} onChange={(event) => onChange(event.target.value)} style={field} />
      ) : (
        <input value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} style={field} />
      )}
    </label>
  );
}

const card: CSSProperties = {
  background: '#fff',
  border: '1px solid #ece7de',
  borderRadius: 16,
  padding: '0.85rem',
};
const badge: CSSProperties = {
  display: 'inline-block',
  background: GREEN,
  color: '#fff',
  borderRadius: 999,
  padding: '0.15rem 0.55rem',
  fontSize: '0.68rem',
  fontWeight: 700,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
};
const heading: CSSProperties = {
  margin: '0.45rem 0 0',
  fontSize: '0.95rem',
  color: '#1a2e27',
  lineHeight: 1.3,
};
const note: CSSProperties = { margin: '0.4rem 0 0', color: '#5a635e', fontSize: '0.78rem', lineHeight: 1.45 };
const reasons: CSSProperties = { margin: '0.45rem 0 0', paddingLeft: '1.1rem', color: '#5a635e', fontSize: '0.78rem', lineHeight: 1.4 };
const labelStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4, marginTop: '0.65rem', fontSize: '0.75rem', fontWeight: 700, color: GREEN };
const field: CSSProperties = { font: 'inherit', fontSize: '16px', fontWeight: 500, border: '1px solid #e5dfd4', borderRadius: 10, padding: '0.5rem 0.65rem', color: '#1a2e27' };
const primary: CSSProperties = { width: '100%', marginTop: '0.85rem', background: GREEN, color: '#fff', border: 'none', borderRadius: 999, padding: '0.72rem 0.9rem', fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' };
const secondary: CSSProperties = { width: '100%', marginTop: 8, background: 'transparent', color: GREEN, border: `1px solid ${GREEN}`, borderRadius: 999, padding: '0.72rem 0.9rem', fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' };
