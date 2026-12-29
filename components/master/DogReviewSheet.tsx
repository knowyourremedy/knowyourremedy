'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '@/lib/supabase';
import { bindDogCatalog, lookupDogIngredient, type DogCatalogPayload, type DogProduct } from '@/lib/scan/dog/dogCatalog';
import { gradeDogLabelLines } from '@/lib/scan/dog/dogGrade';
import { dogPublishMatch } from '@/lib/scan/dog/dogCatalogStore';
import ShopperPhotoViewer, { reviewPhotos } from '@/components/master/ShopperPhotoViewer';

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
  photos?: { front: string | null; ingredients: string | null; facts: string | null };
};

const GREEN = '#2d4a3e';
const CATEGORIES = ['Joint / mobility', 'Multivitamin / daily', 'Calming / cognition', 'Skin / coat', 'Digestive', 'Dental', 'Treats', 'Other'];
const FORMS = ['soft chew', 'tablet', 'capsule', 'powder', 'liquid', 'treat'];

function linesOf(value: string): string[] {
  return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

function sizeChoices(product: DogProduct): string[] {
  const fromCounts = Object.values(product.barcodeCounts ?? {}).map((value) => value.trim()).filter(Boolean);
  const fromSize = (product.sizeOrCount ?? '').split(';').map((value) => value.trim()).filter(Boolean);
  return [...new Set([...fromCounts, ...fromSize])];
}

function sizeChipLabel(value: string): string {
  const count = value.match(/\d+/);
  return count ? `${count[0]} ct` : value;
}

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
  const [differentProduct, setDifferentProduct] = useState(false);
  const [viewerAt, setViewerAt] = useState<number | null>(null);
  const photos = reviewPhotos(seed.photos ?? { front: seed.frontUrl, ingredients: null, facts: null });

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/dog/catalog', { cache: 'no-store' }).then(async (response) => {
      if (!response.ok || cancelled) return;
      bindDogCatalog(await response.json() as DogCatalogPayload);
      if (!cancelled) setCatalogReady(true);
    });
    return () => { cancelled = true; };
  }, []);

  const lineList = linesOf(lines);
  const preview = catalogReady && lineList.length > 0 ? gradeDogLabelLines(lineList) : null;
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
  const showMatch = Boolean(match) && !differentProduct;
  const blockNote = missing.length > 0
    ? `Still needed: ${missing.join(', ')}.`
    : blocked
      ? `Still blocked: ${preview?.unknown.join(', ') || 'the ingredient list'}.`
      : '';
  const canSubmit = !busy && missing.length === 0 && !blocked;
  const forms = form && !FORMS.includes(form) ? [form, ...FORMS] : FORMS;

  async function publish(options?: { addBarcodeTo?: string; forceNew?: boolean }) {
    if (!canSubmit) return;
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
          addBarcodeTo: options?.addBarcodeTo ?? null,
          forceNew: options?.forceNew === true,
        }),
      });
      const result = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) {
        setNote(result.error || 'This stayed out of the dog catalog.');
        return;
      }
      setNote(options?.addBarcodeTo ? 'Barcode added to the existing product.' : 'Added to catalog');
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
        aria-label="Review and add dog product"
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
        {photos.length > 0 ? (
          <div style={{ display: 'flex', gap: 8, marginTop: 12, overflowX: 'auto' }}>
            {photos.map((photo, index) => (
              <button key={photo.label} type="button" onClick={() => setViewerAt(index)} style={{ border: 0, padding: 0, background: 'transparent' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt="" style={{ width: 96, height: 96, objectFit: 'contain', background: '#f7f4ee', borderRadius: 8 }} />
              </button>
            ))}
          </div>
        ) : null}
        {viewerAt != null ? <ShopperPhotoViewer title={name || 'Dog scan'} code={barcode} photos={photos} startIndex={viewerAt} onClose={() => setViewerAt(null)} /> : null}
        <Field label="Brand" value={brand} onChange={setBrand} />
        <Field label="Product name" value={name} onChange={setName} />
        <Field label="Barcode" value={barcode} onChange={setBarcode} />
        <div style={labelStyle}>
          <span>Form</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {forms.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setForm(item)}
                style={{
                  border: form === item ? `1px solid ${GREEN}` : '1px solid #e5dfd4',
                  background: form === item ? GREEN : '#fff',
                  color: form === item ? '#fff' : GREEN,
                  borderRadius: 999,
                  padding: '0.35rem 0.7rem',
                  fontWeight: 700,
                  fontSize: 13,
                  fontFamily: 'inherit',
                }}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <Field label="Size or count" value={sizeOrCount} onChange={setSizeOrCount} />
        <label style={labelStyle}>
          <span>Category</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)} style={field}>
            <option value="">Choose a category</option>
            {CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <Field label="Ingredient lines" value={lines} onChange={setLines} multiline />
        {lineList.length > 0 ? (
          <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0 }}>
            {lineList.map((line) => {
              const unknown = catalogReady && (!lookupDogIngredient(line) || preview?.unknown.includes(line));
              return (
                <li key={line} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', marginTop: 6, fontSize: 13, color: '#1a2e27' }}>
                  <span>{line}</span>
                  {unknown ? <span style={{ flex: '0 0 auto', background: '#c0392b', color: '#fff', borderRadius: 999, padding: '0.15rem 0.55rem', fontSize: 11, fontWeight: 700 }}>Not rated yet</span> : null}
                </li>
              );
            })}
          </ul>
        ) : null}
        <p style={hint}>
          {preview && !preview.blocked ? `Grade preview: ${preview.grade}` : 'Grade preview: Not rated yet'}
        </p>
        {blockNote ? <p style={hint}>{blockNote}</p> : null}
        {showMatch && match ? (
          <div style={{ marginTop: 12, padding: 12, border: '1px solid #c5d0dc', borderRadius: 12, background: '#f4f7fa' }}>
            <p style={{ margin: 0, fontSize: 13, color: '#1a2e27', fontWeight: 700 }}>Already in the catalog: {match.name}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
              {sizeChoices(match).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSizeOrCount(size)}
                  style={{
                    border: sizeOrCount === size ? '1px solid #46627a' : '1px solid #c5d0dc',
                    background: sizeOrCount === size ? '#46627a' : '#fff',
                    color: sizeOrCount === size ? '#fff' : '#1a2e27',
                    borderRadius: 999,
                    padding: '0.35rem 0.7rem',
                    fontWeight: 700,
                    fontSize: 13,
                    fontFamily: 'inherit',
                  }}
                >
                  {sizeChipLabel(size)}
                </button>
              ))}
            </div>
            <button type="button" disabled={!canSubmit} onClick={() => { void publish({ addBarcodeTo: match.id }); }} style={{ ...primary, opacity: canSubmit ? 1 : 0.45 }}>
              Add barcode to existing
            </button>
            <button type="button" onClick={() => setDifferentProduct(true)} style={{ ...textButton, width: '100%', marginTop: 8 }}>
              It&apos;s a different product: add as new
            </button>
          </div>
        ) : (
          <button type="button" disabled={!canSubmit} onClick={() => { void publish({ forceNew: differentProduct }); }} style={{ ...primary, opacity: canSubmit ? 1 : 0.45 }}>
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
