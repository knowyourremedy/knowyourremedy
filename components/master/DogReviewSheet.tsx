'use client';

import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '@/lib/supabase';
import { bindDogCatalog } from '@/lib/scan/dog/dogCatalog';
import { gradeDogLabelLines } from '@/lib/scan/dog/dogGrade';
import { dogPublishMatch } from '@/lib/scan/dog/dogCatalogStore';
import type { DogCatalogPayload } from '@/lib/scan/dog/dogCatalog';

export type DogReviewSeed = {
  inboxId?: string;
  tallyId?: string;
  brand: string;
  name: string;
  barcode: string;
  form: string;
  sizeOrCount: string;
  category: string;
  lines: string;
  frontPhotoPath: string | null;
  frontUrl: string | null;
};

const CATEGORIES = ['Joint / mobility', 'Multivitamin / daily', 'Calming / cognition', 'Skin / coat', 'Digestive', 'Dental', 'Treats', 'Other'];

export default function DogReviewSheet({
  seed,
  onClose,
  onAdded,
}: {
  seed: DogReviewSeed;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [brand, setBrand] = useState(seed.brand);
  const [name, setName] = useState(seed.name);
  const [barcode, setBarcode] = useState(seed.barcode);
  const [form, setForm] = useState(seed.form);
  const [sizeOrCount, setSizeOrCount] = useState(seed.sizeOrCount);
  const [category, setCategory] = useState(seed.category);
  const [lines, setLines] = useState(seed.lines);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [catalogReady, setCatalogReady] = useState(false);

  useMemo(() => {
    void fetch('/api/dog/catalog', { cache: 'no-store' }).then(async (response) => {
      if (!response.ok) return;
      bindDogCatalog(await response.json() as DogCatalogPayload);
      setCatalogReady(true);
    });
  }, []);

  const lineList = lines.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const preview = catalogReady ? gradeDogLabelLines(lineList) : null;
  const match = catalogReady ? dogPublishMatch({ barcode, brand, name, form, sizeOrCount }) : null;
  const missing = [
    !brand.trim() ? 'Brand' : '',
    !name.trim() ? 'Product name' : '',
    barcode.replace(/\D/g, '').length < 8 ? 'Barcode' : '',
    !form.trim() ? 'Form' : '',
    !sizeOrCount.trim() ? 'Size or count' : '',
    !category.trim() ? 'Category' : '',
    !seed.frontPhotoPath ? 'Front photo' : '',
    lineList.length === 0 ? 'Ingredient lines' : '',
  ].filter(Boolean);
  const blocked = !preview || preview.blocked || preview.grade === 'Not rated yet';

  async function publish(addBarcodeTo?: string) {
    if (busy || missing.length > 0 || blocked) return;
    setBusy(true);
    setNote('');
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) {
        setNote('Sign in as Master to add this.');
        return;
      }
      const response = await fetch('/api/master/dog-catalog', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand, name, barcode, form, sizeOrCount, category,
          lines: lineList,
          frontPhotoPath: seed.frontPhotoPath,
          inboxId: seed.inboxId,
          tallyId: seed.tallyId,
          addBarcodeTo: addBarcodeTo ?? null,
        }),
      });
      const result = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) {
        setNote(result.error || 'This stayed out of the dog catalog.');
        return;
      }
      setNote(addBarcodeTo ? 'Barcode added to the existing product.' : 'Added to catalog');
      onAdded();
      window.setTimeout(onClose, 700);
    } catch {
      setNote('The dog catalog add did not finish.');
    } finally {
      setBusy(false);
    }
  }

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div role="presentation" onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(26,46,39,0.45)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div role="dialog" aria-label="Review and add dog product" onClick={(event) => event.stopPropagation()} style={{ width: 'min(520px, 100%)', maxHeight: '100%', overflowY: 'auto', background: '#fff', borderRadius: '16px 16px 0 0', padding: '12px 16px 16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem', color: '#1a2e27' }}>Review & add</h2>
          <button type="button" onClick={onClose}>Close</button>
        </div>
        {seed.frontUrl ? <img src={seed.frontUrl} alt="" style={{ width: 96, height: 96, objectFit: 'contain', marginTop: 12, background: '#f7f4ee', borderRadius: 8 }} /> : null}
        <Field label="Brand" value={brand} onChange={setBrand} />
        <Field label="Product name" value={name} onChange={setName} />
        <Field label="Barcode" value={barcode} onChange={setBarcode} />
        <Field label="Form" value={form} onChange={setForm} />
        <Field label="Size or count" value={sizeOrCount} onChange={setSizeOrCount} />
        <label style={{ display: 'block', marginTop: 10, fontSize: 13 }}>
          Category
          <select value={category} onChange={(event) => setCategory(event.target.value)} style={{ display: 'block', width: '100%', marginTop: 4, minHeight: 40 }}>
            <option value="">Choose a category</option>
            {CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <Field label="Ingredient lines" value={lines} onChange={setLines} multiline />
        <p style={{ fontSize: 13, color: '#5c665f' }}>
          {preview && !preview.blocked ? `Grade preview: ${preview.grade}` : 'Grade preview: Not rated yet'}
        </p>
        {preview?.blocked ? <p style={{ fontSize: 13, color: '#8a2a1f' }}>Not rated yet: {preview.unknown.join(', ') || 'the ingredient list'}</p> : null}
        {missing.length > 0 ? <p style={{ fontSize: 13 }}>Still needed: {missing.join(', ')}.</p> : null}
        {match ? (
          <div style={{ marginTop: 8, padding: 10, border: '1px solid #dad2c3', borderRadius: 12 }}>
            <p style={{ margin: 0, fontSize: 13 }}>This matches {match.name}{match.sizeOrCount ? ` · ${match.sizeOrCount}` : ''}.</p>
            <button type="button" disabled={busy || missing.length > 0 || blocked} onClick={() => { void publish(match.id); }} style={{ marginTop: 8, minHeight: 40, width: '100%', border: 0, borderRadius: 999, background: '#46627a', color: '#fff', fontWeight: 700 }}>
              Add barcode to existing
            </button>
          </div>
        ) : (
          <button type="button" disabled={busy || missing.length > 0 || blocked} onClick={() => { void publish(); }} style={{ marginTop: 12, minHeight: 44, width: '100%', border: 0, borderRadius: 999, background: '#1D4ED8', color: '#fff', fontWeight: 700, opacity: busy || missing.length > 0 || blocked ? 0.45 : 1 }}>
            {busy ? 'Adding…' : 'Add to Catalog'}
          </button>
        )}
        {note ? <p style={{ fontSize: 13 }}>{note}</p> : null}
      </div>
    </div>,
    document.body,
  );
}

function Field({ label, value, onChange, multiline }: { label: string; value: string; onChange: (value: string) => void; multiline?: boolean }) {
  return (
    <label style={{ display: 'block', marginTop: 10, fontSize: 13 }}>
      {label}
      {multiline
        ? <textarea value={value} onChange={(event) => onChange(event.target.value)} rows={4} style={{ display: 'block', width: '100%', marginTop: 4 }} />
        : <input value={value} onChange={(event) => onChange(event.target.value)} style={{ display: 'block', width: '100%', marginTop: 4, minHeight: 40 }} />}
    </label>
  );
}
