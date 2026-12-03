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
};

type LabelRead = {
  brand: string;
  productName: string;
  form: string;
  count: string;
  category: string;
  actives: string[];
  inactiveLines: string[];
};

type FieldKey = 'brand' | 'productName' | 'form' | 'count' | 'category' | 'actives' | 'inactiveLines';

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
  const [brand, setBrand] = useState('');
  const [productName, setProductName] = useState('');
  const [formName, setFormName] = useState('');
  const [packCount, setPackCount] = useState('');
  const [category, setCategory] = useState('');
  const [actives, setActives] = useState('');
  const [lines, setLines] = useState('');
  const [fromPhoto, setFromPhoto] = useState<Set<FieldKey>>(new Set());
  const [readNote, setReadNote] = useState<string | null>(null);
  const [front, setFront] = useState<File | null>(null);
  const [facts, setFacts] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  function fillFromRead(read: LabelRead) {
    const next = new Set<FieldKey>();
    if (read.brand) { setBrand(read.brand); next.add('brand'); }
    if (read.productName) { setProductName(read.productName); next.add('productName'); }
    if (read.form) { setFormName(read.form); next.add('form'); }
    if (read.count) { setPackCount(read.count); next.add('count'); }
    if (read.category) { setCategory(read.category); next.add('category'); }
    if (read.actives.length > 0) { setActives(read.actives.join('\n')); next.add('actives'); }
    if (read.inactiveLines.length > 0) { setLines(read.inactiveLines.join('\n')); next.add('inactiveLines'); }
    setFromPhoto(next);
    setReadNote(next.size > 0
      ? 'Fields marked “From the photo” were read from the pictures. Edit any of them.'
      : 'The photos could not be read. Type the fields.');
  }

  async function readPhotos(nextFront: File | null, nextFacts: File | null) {
    if (!nextFront || !nextFacts) return;
    setReadNote('Reading the photos…');
    try {
      const headers = await authHeader();
      if (!headers) {
        setReadNote('Sign in to read the photos. You can still type the fields.');
        return;
      }
      const body = new FormData();
      body.set('front', nextFront);
      body.set('facts', nextFacts);
      const response = await fetch('/api/read-label', { method: 'POST', headers, body });
      const payload = await response.json() as { ok?: boolean; read?: LabelRead | null };
      if (!payload.ok || !payload.read) {
        setFromPhoto(new Set());
        setReadNote('The photos could not be read. Type the fields.');
        return;
      }
      fillFromRead(payload.read);
    } catch (err) {
      console.error('label read failed', err instanceof Error ? err.message : 'unknown');
      setFromPhoto(new Set());
      setReadNote('The photos could not be read. Type the fields.');
    }
  }

  function onFront(file: File | null) {
    setFront(file);
    void readPhotos(file, facts);
  }

  function onFacts(file: File | null) {
    setFacts(file);
    void readPhotos(front, file);
  }

  function markEdited(key: FieldKey) {
    setFromPhoto((current) => {
      if (!current.has(key)) return current;
      const next = new Set(current);
      next.delete(key);
      return next;
    });
  }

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
      body.set('brand', brand);
      body.set('productName', productName);
      body.set('category', category);
      body.set('form', formName);
      body.set('packCount', packCount);
      body.set('actives', actives);
      body.set('inactiveLines', lines);
      body.set('intent', isMaster ? intent : 'inbox');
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
      {readNote ? <p style={note}>{readNote}</p> : null}
      <label style={labelStyle}>
        Front of carton
        <input type="file" accept="image/*" onChange={(event) => onFront(event.target.files?.[0] ?? null)} />
      </label>
      <label style={labelStyle}>
        Other Ingredients / Facts
        <input type="file" accept="image/*" onChange={(event) => onFacts(event.target.files?.[0] ?? null)} />
      </label>
      <Field label="Brand" fromPhoto={fromPhoto.has('brand')} value={brand} onChange={(value) => { markEdited('brand'); setBrand(value); }} />
      <Field label="Name on the front" fromPhoto={fromPhoto.has('productName')} value={productName} onChange={(value) => { markEdited('productName'); setProductName(value); }} />
      <Field label="Form" fromPhoto={fromPhoto.has('form')} value={formName} onChange={(value) => { markEdited('form'); setFormName(value); }} />
      <Field label="Count" fromPhoto={fromPhoto.has('count')} value={packCount} onChange={(value) => { markEdited('count'); setPackCount(value); }} />
      <Field label="Category" fromPhoto={fromPhoto.has('category')} value={category} onChange={(value) => { markEdited('category'); setCategory(value); }} />
      <Field label="Active lines, one per line. Optional strength after a |." fromPhoto={fromPhoto.has('actives')} value={actives} onChange={(value) => { markEdited('actives'); setActives(value); }} multiline />
      <Field label="Inactive lines, one per line" fromPhoto={fromPhoto.has('inactiveLines')} value={lines} onChange={(value) => { markEdited('inactiveLines'); setLines(value); }} multiline />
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

function Field({
  label,
  value,
  onChange,
  fromPhoto,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  fromPhoto: boolean;
  multiline?: boolean;
}) {
  return (
    <label style={labelStyle}>
      <span>{label}{fromPhoto ? ' · From the photo' : ''}</span>
      {multiline ? (
        <textarea value={value} rows={4} onChange={(event) => onChange(event.target.value)} style={field} />
      ) : (
        <input value={value} onChange={(event) => onChange(event.target.value)} style={field} />
      )}
    </label>
  );
}

const title: CSSProperties = { margin: '0.4rem 0 0.35rem', fontSize: '1.05rem', color: '#111', lineHeight: 1.3 };
const note: CSSProperties = { margin: '0.35rem 0 0', color: '#5a635e', fontSize: '0.84rem', lineHeight: 1.45 };
const labelStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 4, marginTop: '0.7rem', fontSize: '0.78rem', fontWeight: 700, color: '#2d4a3e' };
const field: CSSProperties = { font: 'inherit', fontSize: '16px', fontWeight: 500, border: '1px solid #e5dfd4', borderRadius: 10, padding: '0.55rem 0.7rem' };
const primary: CSSProperties = { width: '100%', marginTop: '0.9rem', background: GREEN, color: '#fff', border: 'none', borderRadius: 999, padding: '0.75rem 0.9rem', fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' };
const secondary: CSSProperties = { width: '100%', marginTop: 8, background: 'transparent', color: GREEN, border: `1px solid ${GREEN}`, borderRadius: 999, padding: '0.75rem 0.9rem', fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer' };
const textButton: CSSProperties = { background: 'none', border: 'none', color: GREEN, fontWeight: 700, padding: 0, fontFamily: 'inherit', cursor: 'pointer' };
const badge: CSSProperties = { display: 'inline-block', marginTop: 8, background: GREEN, color: '#fff', borderRadius: 999, padding: '0.15rem 0.55rem', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase' };
