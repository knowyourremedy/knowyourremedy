'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { readSession } from '@/lib/account/readSession';
import { useFamilyProfiles } from '@/components/account/FamilyProfileControls';

const OPEN_EVENT = 'kyr-open-feedback';

const TYPES = [
  ['feedback', 'Feedback'],
  ['concern', 'Concern'],
  ['idea', 'Idea'],
  ['product', 'Product request'],
  ['bug', 'Bug'],
] as const;

type ProductHit = { id: string; name: string; brand: string };
type ComposeField = 'message' | 'product' | null;

export function openFeedback() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

export default function FeedbackSheet() {
  const family = useFamilyProfiles();
  const dog = family.profiles.find((profile) => profile.id === family.activeId && profile.relationship === 'dog') ?? null;
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<(typeof TYPES)[number][0]>('feedback');
  const [message, setMessage] = useState('');
  const [productQuery, setProductQuery] = useState('');
  const [productId, setProductId] = useState('');
  const [hits, setHits] = useState<ProductHit[]>([]);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [keyboard, setKeyboard] = useState(0);
  const [composeField, setComposeField] = useState<ComposeField>(null);
  const [pickingPhoto, setPickingPhoto] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const productRef = useRef<HTMLInputElement>(null);
  const composing = composeField !== null || pickingPhoto;

  useEffect(() => {
    const onOpen = () => {
      setOpen(true);
      setSent(false);
      setError('');
      setComposeField(null);
      setPickingPhoto(false);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const sync = () => {
      const view = window.visualViewport;
      if (!view) return;
      setKeyboard(Math.max(0, window.innerHeight - view.height - view.offsetTop));
    };
    sync();
    window.visualViewport?.addEventListener('resize', sync);
    window.visualViewport?.addEventListener('scroll', sync);
    return () => {
      window.visualViewport?.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('scroll', sync);
    };
  }, [open]);

  useEffect(() => {
    if (!open || productQuery.trim().length < 2 || productId) return;
    const handle = window.setTimeout(() => {
      void readSession().then(async ({ data }) => {
        const token = data.session?.access_token;
        if (!token) return;
        const species = dog ? 'dog' : 'human';
        const response = await fetch(`/api/feedback/products?q=${encodeURIComponent(productQuery.trim())}&species=${species}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const body = await response.json().catch(() => ({})) as { products?: ProductHit[] };
        setHits(body.products ?? []);
      });
    }, 200);
    return () => window.clearTimeout(handle);
  }, [open, productQuery, productId, dog]);

  useEffect(() => {
    if (!photoUrl) return;
    return () => URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  useEffect(() => {
    if (!pickingPhoto) return;
    const finishPick = () => setPickingPhoto(false);
    window.addEventListener('focus', finishPick);
    return () => window.removeEventListener('focus', finishPick);
  }, [pickingPhoto]);

  if (!open || typeof document === 'undefined') return null;

  const typeLabel = TYPES.find(([id]) => id === category)?.[1] ?? 'Feedback';
  const hideLowerFields = composeField === 'message';
  const hidePhoto = composeField === 'product';

  function finishCompose() {
    messageRef.current?.blur();
    productRef.current?.blur();
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
    setComposeField(null);
    setPickingPhoto(false);
  }

  async function send() {
    if (composing) return;
    setError('');
    const { data } = await readSession();
    const token = data.session?.access_token;
    if (!token) {
      setError('Sign in to send feedback.');
      return;
    }
    setSending(true);
    const form = new FormData();
    form.set('category', category);
    form.set('message', message.trim());
    form.set('species', dog ? 'dog' : 'human');
    form.set('productName', productQuery.trim());
    form.set('productId', productId);
    form.set('displayName', dog?.name || family.profiles.find((profile) => profile.id === family.activeId)?.name || '');
    if (photo) form.set('photo', photo);
    const response = await fetch('/api/feedback', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
    const body = await response.json().catch(() => ({})) as { error?: string };
    setSending(false);
    if (!response.ok) {
      setError(body.error || 'Feedback could not be saved yet.');
      return;
    }
    setSent(true);
  }

  function reset() {
    setMessage('');
    setProductQuery('');
    setProductId('');
    setPhoto(null);
    setPhotoUrl('');
    setCategory('feedback');
    setSent(false);
    setError('');
    setComposeField(null);
    setPickingPhoto(false);
  }

  return createPortal(
    <div style={{ position: 'fixed', left: 0, right: 0, top: 'calc(env(safe-area-inset-top) + 46px)', bottom: keyboard > 80 ? keyboard : 'calc(64px + env(safe-area-inset-bottom))', zIndex: 1500, background: '#faf7f2', display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: 'min(430px, 100%)', height: '100%', display: 'flex', flexDirection: 'column', background: '#faf7f2' }}>
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '8px 12px 0' }}>
          <button type="button" onClick={() => setOpen(false)} style={{ border: 0, background: 'transparent', color: '#2d4a3e', fontWeight: 700, fontFamily: 'inherit' }}>Close</button>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '4px 16px 12px' }}>
          {sent ? (
            <div style={{ background: '#f4faf6', border: '1px solid #d5e6da', borderRadius: 18, padding: 16 }}>
              <div style={{ width: 42, height: 42, borderRadius: '50%', background: '#e5f6ec', color: '#1d7a43', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>✓</div>
              <h1 style={{ margin: '10px 0 0', fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: 28 }}>Sent</h1>
              <p style={{ margin: '6px 0 0', color: '#4d5852', fontSize: 14 }}>Thank you. We read every note.</p>
              <div style={{ background: '#fffdf9', border: '1px solid #e7e0d4', borderRadius: 14, padding: 12, marginTop: 12 }}>
                <span style={{ display: 'inline-flex', borderRadius: 999, padding: '3px 8px', background: '#e5f6ec', color: '#1d7a43', fontSize: 11, fontWeight: 750 }}>{typeLabel}</span>
                <p style={{ margin: '8px 0 0', fontSize: 14, lineHeight: 1.4 }}>{message.trim()}</p>
                {productQuery.trim() || photoUrl ? (
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginTop: 10 }}>
                    {photoUrl ? <img src={photoUrl} alt="" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 10 }} /> : null}
                    <div>
                      {productQuery.trim() ? <b style={{ display: 'block', fontSize: 13 }}>{productQuery.trim()}</b> : null}
                      {photoUrl ? <span style={{ color: '#5c665f', fontSize: 12 }}>Photo attached</span> : null}
                    </div>
                  </div>
                ) : null}
              </div>
              <button type="button" onClick={() => setOpen(false)} style={sendStyle}>Done</button>
              <button type="button" onClick={reset} style={{ ...sendStyle, background: 'transparent', color: '#2d4a3e', marginTop: 8 }}>Send another note</button>
            </div>
          ) : (
            <>
              <h1 style={{ margin: '8px 0 6px', fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: 28 }}>Send us feedback</h1>
              <p style={{ margin: '0 0 10px', color: '#4d5852', fontSize: 14, lineHeight: 1.4 }}>Tell us what happened. Please leave out medical details you do not want stored.</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                {TYPES.map(([id, label]) => (
                  <button key={id} type="button" onClick={() => setCategory(id)} style={{ borderRadius: 999, padding: '6px 11px', fontSize: 12, fontWeight: 700, border: category === id ? '1px solid #2d4a3e' : '1px solid #e4ddd2', background: category === id ? '#2d4a3e' : '#fffdf9', color: category === id ? '#fff' : '#2b2a27', fontFamily: 'inherit' }}>{label}</button>
                ))}
              </div>
              <label style={labelStyle}>Message</label>
              <textarea
                ref={messageRef}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                onFocus={() => setComposeField('message')}
                enterKeyHint="done"
                rows={3}
                style={{ ...fieldStyle, minHeight: 84, resize: 'none' }}
              />
              {hideLowerFields ? null : (
                <>
                  <label style={labelStyle}>Product (optional)</label>
                  <input
                    ref={productRef}
                    value={productQuery}
                    onChange={(event) => { setProductQuery(event.target.value); setProductId(''); setHits([]); }}
                    onFocus={() => setComposeField('product')}
                    enterKeyHint="done"
                    placeholder="Type a product name"
                    style={fieldStyle}
                  />
                  {hits.length > 0 ? (
                    <div style={{ border: '1px solid #e1dace', borderRadius: 12, background: '#fff', marginTop: 6, overflow: 'hidden' }}>
                      {hits.map((hit) => (
                        <button key={hit.id} type="button" onClick={() => { setProductQuery(hit.name); setProductId(hit.id); setHits([]); }} style={{ display: 'block', width: '100%', textAlign: 'left', border: 0, borderTop: '1px solid #f0ebe3', background: '#fff', padding: '8px 10px', fontFamily: 'inherit' }}>
                          <b style={{ display: 'block', fontSize: 13 }}>{hit.name}</b>
                          <span style={{ color: '#6b756f', fontSize: 12 }}>{hit.brand}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p style={hintStyle}>Suggestions come from our catalog. You can type a name that isn’t listed.</p>
                  )}
                  {hidePhoto ? null : (
                    <>
                      <label style={{ ...labelStyle, marginTop: 10 }}>Photo (optional)</label>
                      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        setPhoto(file);
                        setPhotoUrl(file ? URL.createObjectURL(file) : '');
                        setPickingPhoto(false);
                      }} />
                      {photoUrl ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                          <div style={{ position: 'relative', width: 92, height: 92 }}>
                            <img src={photoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 14 }} />
                            <button type="button" aria-label="Remove photo" onClick={() => { setPhoto(null); setPhotoUrl(''); }} style={{ position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: '50%', border: 0, background: '#fff' }}>×</button>
                          </div>
                          <span style={{ fontWeight: 700, fontSize: 13 }}>Photo added</span>
                        </div>
                      ) : (
                        <button type="button" onClick={() => { setPickingPhoto(true); fileRef.current?.click(); }} style={{ width: '100%', minHeight: 92, border: '1.5px dashed #b7c7bb', borderRadius: 14, background: '#f4faf6', color: '#2d4a3e', fontFamily: 'inherit' }}>
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ display: 'block', margin: '0 auto 4px' }}>
                            <path d="M4.5 8.5h3l1.4-2h6.2l1.4 2h3v10h-15v-10z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                            <circle cx="12" cy="13.2" r="3.1" stroke="currentColor" strokeWidth="1.7" />
                          </svg>
                          <strong style={{ display: 'block' }}>Add a photo</strong>
                          <span style={{ color: '#5c665f', fontSize: 12, fontWeight: 600 }}>Camera or gallery</span>
                        </button>
                      )}
                      <p style={hintStyle}>Photos stay private. Only Master can see them.</p>
                    </>
                  )}
                </>
              )}
              {error ? <p style={{ color: '#8f2a24', fontSize: 13 }}>{error}</p> : null}
            </>
          )}
        </div>
        {sent ? null : (
          <div style={{ padding: '8px 16px 12px' }}>
            <button
              type="button"
              disabled={!composing && sending}
              onPointerDown={(event) => { if (composing) event.preventDefault(); }}
              onClick={() => { if (composing) finishCompose(); else void send(); }}
              style={sendStyle}
            >
              {composing ? 'Done' : sending ? 'Sending…' : 'Send'}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

const labelStyle = { display: 'block', fontSize: 12, fontWeight: 700, margin: '0 0 5px', color: '#2d4a3e' };
const fieldStyle = { width: '100%', border: '1px solid #e4ddd2', borderRadius: 14, padding: '10px 12px', font: 'inherit', background: '#fffdf9', boxSizing: 'border-box' as const };
const hintStyle = { margin: '4px 0 0', color: '#5c665f', fontSize: 12, lineHeight: 1.35 };
const sendStyle = { width: '100%', border: 0, borderRadius: 14, background: '#2d4a3e', color: '#fff', fontWeight: 750, padding: 13, fontSize: 15, fontFamily: 'inherit' };
