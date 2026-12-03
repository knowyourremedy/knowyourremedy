'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '@/lib/supabase';
import { instantGradeFromLines } from '@/lib/scan/instantGrade';
import { upcCheckDigitOk } from '@/lib/scan/reviewGate';
import {
  TALLY_CATEGORIES,
  parseTallyPayload,
  tallyStatusAfterPublish,
  tallyToPublishRequest,
  type TallyPayload,
} from '@/lib/scan/tallyPayload';
import { VERDICT_LABELS } from '@/lib/clean-picks/verdictLabels';

const GREEN = '#2d4a3e';

export type TallyReviewRow = {
  id: string;
  barcode: string | null;
  product_name: string;
  brand_name: string | null;
  status: 'new' | 'added' | 'ignored';
  latest_payload?: unknown;
};

function linesOf(value: string): string[] {
  return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

function dataUrlToFile(dataUrl: string, name: string): File | null {
  const [meta, body] = dataUrl.split(',');
  if (!body) return null;
  const type = /data:(.*?);/.exec(meta)?.[1] || 'image/jpeg';
  try {
    const binary = atob(body);
    if (binary.length < 2048) return null;
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return new File([bytes], name, { type });
  } catch {
    return null;
  }
}

export default function TallyReviewSheet({
  row,
  onClose,
  onAdded,
}: {
  row: TallyReviewRow;
  onClose: () => void;
  onAdded: (id: string) => void;
}) {
  const payload = parseTallyPayload(row.latest_payload);
  const seed = tallyToPublishRequest(payload, row);
  const [mounted, setMounted] = useState(false);
  const [brand, setBrand] = useState(seed.brand);
  const [productName, setProductName] = useState(seed.productName);
  const [barcode, setBarcode] = useState(seed.upc);
  const [formName, setFormName] = useState(seed.form);
  const [packCount, setPackCount] = useState(seed.packCount);
  const [category, setCategory] = useState(seed.category);
  const [actives, setActives] = useState(seed.actives);
  const [lines, setLines] = useState(seed.inactiveLines);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [added, setAdded] = useState(row.status === 'added');
  const preview = useMemo(() => instantGradeFromLines(linesOf(lines)), [lines]);
  const missing = [
    !brand.trim() ? 'Brand' : '',
    !productName.trim() ? 'Product name' : '',
    !barcode.trim() ? 'Barcode' : '',
    !upcCheckDigitOk(barcode.replace(/\D/g, '')) ? 'A valid barcode' : '',
    !formName.trim() ? 'Dosage form' : '',
    !packCount.trim() ? 'Pack count' : '',
    !category.trim() ? 'Category' : '',
    linesOf(lines).length === 0 ? 'Inactive ingredients' : '',
  ].filter(Boolean);
  const blocked = !preview.graded || preview.unknown.length > 0 || preview.readFailures.length > 0 || preview.unsettled.length > 0;
  const blockNote = missing.length > 0
    ? `Still needed: ${missing.join(', ')}.`
    : blocked
      ? `Still blocked: ${[...preview.unknown, ...preview.readFailures, ...preview.unsettled].join(', ') || 'the ingredient list'}.`
      : '';

  async function publish() {
    if (busy || added || missing.length > 0 || blocked) return;
    setBusy(true);
    setNote('');
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) {
        setNote('Sign in as Master to add this.');
        return;
      }
      const body = new FormData();
      body.set('fromTally', '1');
      body.set('intent', 'publish');
      body.set('upc', barcode.replace(/\D/g, ''));
      body.set('brand', brand);
      body.set('productName', productName);
      body.set('category', category);
      body.set('form', formName);
      body.set('packCount', packCount);
      body.set('actives', actives);
      body.set('inactiveLines', lines);
      const front = payload?.front ? dataUrlToFile(payload.front, 'front.jpg') : null;
      if (front) body.set('front', front);
      const response = await fetch('/api/review-inbox', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const result = await response.json() as { ok?: boolean; destination?: string; error?: string; reasons?: string[] };
      if (!response.ok || !result.ok || tallyStatusAfterPublish(result.destination) !== 'added') {
        const reasons = result.reasons?.length ? ` ${result.reasons.join(' ')}` : '';
        setNote(result.error || `This stayed out of the catalog.${reasons}`);
        return;
      }
      const statusRes = await fetch('/api/master/tally', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: row.id, status: 'added' }),
      });
      if (!statusRes.ok) {
        setNote('The catalog row was written, but the tally did not move to Added.');
        return;
      }
      setAdded(true);
      setNote('Added to catalog');
      onAdded(row.id);
      window.setTimeout(onClose, 700);
    } catch (err) {
      console.error('tally publish failed', err instanceof Error ? err.message : 'unknown');
      setNote('The catalog add did not finish.');
    } finally {
      setBusy(false);
    }
  }

  const categories = category && !TALLY_CATEGORIES.includes(category as (typeof TALLY_CATEGORIES)[number])
    ? [category, ...TALLY_CATEGORIES]
    : [...TALLY_CATEGORIES];

  useEffect(() => { setMounted(true); }, []);
  if (!mounted) return null;

  return createPortal(
    <div
      role="presentation"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        boxSizing: 'border-box',
        width: '100%',
        maxWidth: '100%',
        height: '100%',
        overflow: 'hidden',
        background: 'rgba(26,46,39,0.45)',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        paddingTop: 'env(safe-area-inset-top)',
        paddingRight: 'env(safe-area-inset-right)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
      }}
    >
      <div
        role="dialog"
        aria-label="Review and add to catalog"
        onClick={(event) => event.stopPropagation()}
        style={{
          width: 'min(520px, 100%)',
          maxWidth: '100%',
          minWidth: 0,
          maxHeight: '100%',
          overflowY: 'auto',
          overflowX: 'hidden',
          boxSizing: 'border-box',
          background: '#fff',
          borderRadius: '16px 16px 0 0',
          padding: '12px 16px 16px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', minWidth: 0 }}>
          <h2 style={{ margin: 0, minWidth: 0, fontSize: '1.05rem', color: '#1a2e27' }}>Review & add</h2>
          <button type="button" onClick={onClose} style={textButton}>Close</button>
        </div>
        {!payload ? (
          <p style={hint}>Captured before label-save was enabled — paste ingredients or re-scan to autofill.</p>
        ) : null}
        {payload?.front ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={payload.front} alt="" style={{ width: 96, height: 96, objectFit: 'contain', marginTop: 12, background: '#f7f4ee', borderRadius: 8 }} />
        ) : null}
        <Field label="Brand" value={brand} onChange={setBrand} />
        <Field label="Product name" value={productName} onChange={setProductName} />
        <Field label="Barcode" value={barcode} onChange={setBarcode} />
        <Field label="Dosage form" value={formName} onChange={setFormName} />
        <Field label="Pack count" value={packCount} onChange={setPackCount} />
        <label style={labelStyle}>
          <span>Category</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)} style={field}>
            <option value="">Choose a category</option>
            {categories.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <Field label="Active / Supplement Facts" value={actives} onChange={setActives} multiline />
        <Field label="Inactive ingredients" value={lines} onChange={setLines} multiline />
        <p style={hint}>
          {preview.graded && preview.verdict
            ? `Grade preview: ${VERDICT_LABELS[preview.verdict]}`
            : 'Grade preview: not ready'}
        </p>
        {blockNote ? <p style={hint}>{blockNote}</p> : null}
        {added ? <p style={hint}>Added to catalog</p> : (
          <button type="button" disabled={busy || missing.length > 0 || blocked} onClick={() => { void publish(); }} style={primary}>
            {busy ? 'Adding…' : 'Add to Catalog'}
          </button>
        )}
        {note ? <p style={hint}>{note}</p> : null}
      </div>
    </div>,
    document.body,
  );
}

function Field({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <label style={labelStyle}>
      <span>{label}</span>
      {multiline ? (
        <textarea value={value} rows={4} onChange={(event) => onChange(event.target.value)} style={field} />
      ) : (
        <input value={value} onChange={(event) => onChange(event.target.value)} style={field} />
      )}
    </label>
  );
}

const labelStyle = { display: 'flex', flexDirection: 'column', gap: 4, marginTop: 12, minWidth: 0, maxWidth: '100%', fontSize: '0.78rem', fontWeight: 700, color: GREEN } as const;
const field = { font: 'inherit', fontSize: 16, fontWeight: 500, border: '1px solid #e5dfd4', borderRadius: 10, padding: '0.5rem 0.65rem', color: '#1a2e27', width: '100%', maxWidth: '100%', minWidth: 0, boxSizing: 'border-box' } as const;
const hint = { margin: '0.65rem 0 0', color: '#5c665f', fontSize: '0.82rem', lineHeight: 1.4, overflowWrap: 'anywhere' } as const;
const primary = { width: '100%', maxWidth: '100%', marginTop: 14, background: GREEN, color: '#fff', border: 'none', borderRadius: 999, padding: '0.75rem 0.9rem', fontWeight: 700, fontSize: 16, fontFamily: 'inherit' } as const;
const textButton = { flex: '0 0 auto', border: 'none', background: 'transparent', color: GREEN, fontWeight: 700, fontSize: 16, fontFamily: 'inherit' } as const;
