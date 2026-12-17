'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { VERDICT_COLORS, VERDICT_LABELS, VERDICT_TYPE_COLORS, type Verdict } from '@/lib/clean-picks/verdictLabels';
import { supabase } from '@/lib/supabase';

type Fields = {
  brand: boolean;
  name: boolean;
  sizeCount: boolean | null;
  actives: boolean;
  inactives: boolean;
};

type Candidate = {
  id: string;
  productName: string;
  brand: string;
  verdict: string;
  rowCount: string;
  fields: Fields;
};

type Proposal = {
  id: string;
  scannedCode: string;
  labelTitle: string;
  frontUrl?: string;
  missingPhotos?: string[];
  reason: string;
  candidates: Candidate[];
};

type ViewerPhoto = { label: string; url: string };

function formatCode(digits: string): string {
  if (digits.length === 12) return `${digits.slice(0, 1)} ${digits.slice(1, 6)} ${digits.slice(6, 11)} ${digits.slice(11)}`;
  if (digits.length === 13) return `${digits.slice(0, 1)} ${digits.slice(1, 7)} ${digits.slice(7, 12)} ${digits.slice(12)}`;
  return digits;
}

const MISSING_PHOTO: Record<string, string> = {
  front: 'Front photo missing',
  ingredients: 'Ingredients photo missing',
  facts: 'Facts photo missing',
};

function missingLines(names: string[] | undefined): string[] {
  return (names ?? []).map((name) => MISSING_PHOTO[name] ?? `${name} photo missing`);
}

function isVerdict(value: string): value is Verdict {
  return value === 'clean' || value === 'caution' || value === 'avoid';
}

async function accessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

function Checklist({ fields }: { fields: Fields }) {
  const items: [string, boolean | null][] = [
    ['Brand', fields.brand],
    ['Name', fields.name],
    ['Size/count', fields.sizeCount],
    ['Actives', fields.actives],
    ['Inactives', fields.inactives],
  ];
  return (
    <div className="flex flex-wrap gap-1.5 mt-3">
      {items.map(([label, ok]) => (
        <span key={label} className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[12px] font-semibold ${ok === true ? 'border-[#c9e6d4] bg-[#f3faf5] text-[#1b7a43]' : 'border-[#f0d0cb] bg-[#fdf6f5] text-[#a33b32]'}`}>
          <span aria-hidden="true">{ok === true ? '✓' : '×'}</span>
          {label}
        </span>
      ))}
    </div>
  );
}

function PhotoViewer({
  title,
  code,
  photos,
  missing,
  onClose,
}: {
  title: string;
  code: string;
  photos: ViewerPhoto[];
  missing?: string[];
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [scale, setScale] = useState(1);
  const start = useRef<{ x: number; distance: number; scale: number } | null>(null);
  const photo = photos[index];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!photo && missingLines(missing).length === 0) return null;
  const frame = (
    <div className="fixed inset-0 z-[1800] bg-[#14201c] text-white flex flex-col" role="dialog" aria-modal="true" aria-label="Shopper photos">
      <div className="flex items-start justify-between gap-3 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-2">
        <div className="min-w-0">
          <p className="text-[11px] tracking-wide text-white/70">SHOPPER PHOTOS · INSTANT GRADE</p>
          <h2 className="text-2xl font-serif leading-tight mt-1">{title}</h2>
          <p className="text-sm text-white/80 mt-1">Scanned barcode {formatCode(code)}</p>
          {missingLines(missing).map((line) => <p key={line} className="text-sm text-[#f0c7c2] mt-1">{line}</p>)}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="shrink-0 w-11 h-11 rounded-full text-2xl leading-none">×</button>
      </div>
      <div
        className="flex-1 min-h-0 flex items-center justify-center px-4 relative"
        onTouchStart={(event) => {
          if (event.touches.length === 2) {
            const [a, b] = [event.touches[0], event.touches[1]];
            const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
            start.current = { x: a.clientX, distance, scale };
          } else if (event.touches.length === 1) {
            start.current = { x: event.touches[0].clientX, distance: 0, scale };
          }
        }}
        onTouchMove={(event) => {
          if (!start.current || event.touches.length < 2) return;
          const [a, b] = [event.touches[0], event.touches[1]];
          const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
          const next = Math.min(4, Math.max(1, start.current.scale * (distance / start.current.distance)));
          setScale(next);
        }}
        onTouchEnd={(event) => {
          if (!start.current || scale > 1.05) {
            start.current = null;
            return;
          }
          const changed = event.changedTouches[0];
          if (!changed) return;
          const delta = changed.clientX - start.current.x;
          if (delta < -40) setIndex((current) => Math.min(photos.length - 1, current + 1));
          if (delta > 40) setIndex((current) => Math.max(0, current - 1));
          start.current = null;
          setScale(1);
        }}
      >
        {/* Signed review-inbox URLs are temporary and are not in the image config. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo ? <img
          src={photo.url}
          alt={photo.label}
          draggable={false}
          style={{ transform: `scale(${scale})`, maxHeight: '100%', maxWidth: '100%', objectFit: 'contain', background: '#fff', borderRadius: 12 }}
        /> : <p className="text-lg">{missingLines(missing)[0]}</p>}
        {photo && index < photos.length - 1 ? (
          <button type="button" aria-label="Next photo" onClick={() => { setScale(1); setIndex(index + 1); }} className="absolute right-3 w-10 h-10 rounded-full bg-black/35">›</button>
        ) : null}
      </div>
      <div className="pb-[max(18px,env(safe-area-inset-bottom))] text-center">
        <p className="text-xs text-white/70 mb-2">Pinch to zoom</p>
        {photo ? <p className="inline-block rounded-full bg-white/15 px-3 py-1 text-sm">{photo.label}</p> : null}
        <div className="flex justify-center gap-1.5 mt-3" aria-hidden="true">
          {photos.map((item, dot) => (
            <span key={item.label} className={`h-1.5 rounded-full ${dot === index ? 'w-5 bg-white' : 'w-1.5 bg-white/40'}`} />
          ))}
        </div>
        {photos.length > 0 ? <p className="text-sm mt-2">{index + 1} of {photos.length}</p> : null}
        <p className="text-xs text-white/70">Swipe to see the other photos</p>
      </div>
    </div>
  );
  if (typeof document === 'undefined') return frame;
  return createPortal(frame, document.body);
}

export default function BarcodeLinkQueue({ onBack }: { onBack: () => void }) {
  const [rows, setRows] = useState<Proposal[]>([]);
  const [note, setNote] = useState('');
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [viewer, setViewer] = useState<{ title: string; code: string; photos: ViewerPhoto[]; missing?: string[] } | null>(null);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    const load = () => {
      void accessToken().then(async (access) => {
        if (!access) return;
        const response = await fetch('/api/master/barcode-links', { headers: { Authorization: `Bearer ${access}` } });
        const body = await response.json() as { proposals?: Proposal[]; error?: string; ready?: boolean };
        if (!response.ok) {
          setNote(body.error || 'Proposed barcode links are not ready yet.');
          return;
        }
        setRows(body.proposals ?? []);
        setNote(body.ready === false ? 'The barcode link table is not on the database yet.' : '');
      });
    };
    load();
  }, []);

  async function openPhotos(proposal: Proposal) {
    const access = await accessToken();
    if (!access) return;
    const response = await fetch(`/api/master/barcode-links/photos?id=${encodeURIComponent(proposal.id)}`, {
      headers: { Authorization: `Bearer ${access}` },
    });
    const body = await response.json() as { photos?: ViewerPhoto[]; title?: string; scannedCode?: string; missing?: string[]; error?: string };
    if (!response.ok || (!body.photos?.length && !body.missing?.length)) {
      setNote(body.error || 'Those photos are not available.');
      return;
    }
    setViewer({
      title: body.title || proposal.labelTitle,
      code: body.scannedCode || proposal.scannedCode,
      photos: body.photos ?? [],
      missing: body.missing ?? proposal.missingPhotos,
    });
  }

  async function decide(proposal: Proposal, decision: 'approve' | 'reject') {
    const access = await accessToken();
    if (!access || busy) return;
    const several = proposal.candidates.length > 1;
    const rowId = picked[proposal.id] || (several ? '' : proposal.candidates[0]?.id);
    if (decision === 'approve' && !rowId) return;
    setBusy(proposal.id);
    setNote('');
    const response = await fetch('/api/master/barcode-links', {
      method: 'POST',
      headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: proposal.id, decision, rowId }),
    });
    const body = await response.json() as { error?: string };
    setBusy('');
    if (body.error) setNote(body.error);
    if (!response.ok) {
      setNote(body.error || 'Could not update that link.');
      return;
    }
    setRows((current) => current.filter((item) => item.id !== proposal.id));
  }

  return (
    <section>
      <button type="button" onClick={onBack} className="text-sm text-[#2d4a3e] mb-2">‹ Master</button>
      <div className="flex items-center gap-2 mb-1">
        <h2 className="font-serif text-[1.7rem] leading-tight">Proposed barcode links</h2>
        <span className="inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-full bg-[#2d4a3e] text-white text-sm font-bold">{rows.length}</span>
      </div>
      <p className="text-sm text-[#5c665f] mb-4">Close matches from Instant Grade scans. Exact matches are linked automatically and don&apos;t appear here.</p>
      {note ? <p className="text-sm text-[#8a2a1f] mb-3">{note}</p> : null}
      <ul className="space-y-3">
        {rows.map((proposal) => {
          const several = proposal.candidates.length > 1;
          const chosenId = picked[proposal.id] ?? (several ? '' : proposal.candidates[0]?.id ?? '');
          const selected = proposal.candidates.find((item) => item.id === chosenId);
          return (
            <li key={proposal.id} className="bg-white border border-[#dad2c3] rounded-2xl p-3 shadow-[0_2px_8px_rgba(26,46,39,0.065)]">
              <div className="flex gap-3">
                <button type="button" onClick={() => { void openPhotos(proposal); }} className="shrink-0 w-16 text-left">
                  {proposal.frontUrl ? (
                    // Signed review-inbox URLs are temporary and are not in the image config.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={proposal.frontUrl} alt="" className="block w-16 h-16 rounded-lg object-cover bg-white border border-[#e4ddd0]" />
                  ) : (
                    <span className="block w-16 h-16 rounded-lg bg-[#f4f1ea] border border-[#e4ddd0]" aria-hidden="true" />
                  )}
                  <span className="block text-[11px] text-[#2d4a3e] leading-tight mt-1">Tap to view photos</span>
                </button>
                <div className="min-w-0">
                  <p className="text-[10px] tracking-wide text-[#6b756f]">SCANNED LABEL · FRONT PHOTO</p>
                  <p className="font-semibold leading-snug">{proposal.labelTitle}</p>
                  <p className="text-sm text-[#3a3a3a] mt-0.5">Scanned barcode {formatCode(proposal.scannedCode)}</p>
                  {missingLines(proposal.missingPhotos).map((line) => <p key={line} className="text-sm text-[#a33b32] mt-1">{line}</p>)}
                </div>
              </div>
              <p className="text-[10px] tracking-wide text-[#6b756f] mt-3">
                {several ? 'PROPOSED CATALOG ROWS · NO BARCODE YET · PICK ONE' : 'PROPOSED CATALOG ROW · NO BARCODE YET'}
              </p>
              {several ? (
                <div className="mt-1 space-y-2">
                  {proposal.candidates.map((candidate) => (
                    <label key={candidate.id} className="flex items-start gap-2 text-sm">
                      <input
                        type="radio"
                        name={proposal.id}
                        className="mt-1"
                        checked={chosenId === candidate.id}
                        onChange={() => setPicked((current) => ({ ...current, [proposal.id]: candidate.id }))}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="font-semibold">{candidate.productName}</span>
                        <span className="text-[#5c665f]"> · {candidate.brand}{candidate.rowCount ? ` · ${candidate.rowCount}` : ''}</span>
                      </span>
                      {isVerdict(candidate.verdict) ? (
                        <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: VERDICT_COLORS[candidate.verdict], color: VERDICT_TYPE_COLORS[candidate.verdict] }}>
                          {VERDICT_LABELS[candidate.verdict]}
                        </span>
                      ) : null}
                    </label>
                  ))}
                </div>
              ) : selected ? (
                <div className="flex items-start justify-between gap-2 mt-1">
                  <div>
                    <p className="font-semibold">{selected.productName}</p>
                    <p className="text-sm text-[#5c665f]">{selected.brand}{selected.rowCount ? ` · ${selected.rowCount}` : ''}</p>
                  </div>
                  {isVerdict(selected.verdict) ? (
                    <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: VERDICT_COLORS[selected.verdict], color: VERDICT_TYPE_COLORS[selected.verdict] }}>
                      {VERDICT_LABELS[selected.verdict]}
                    </span>
                  ) : null}
                </div>
              ) : null}
              <p className="mt-3 rounded-lg bg-[#fbf3df] text-[#7a5b12] text-sm px-3 py-2">
                <span className="font-semibold">Why it&apos;s not automatic:</span> {proposal.reason}
              </p>
              {selected ? <Checklist fields={selected.fields} /> : null}
              <div className="grid grid-cols-2 gap-2 mt-3">
                <button type="button" disabled={busy === proposal.id || (several && !selected)} onClick={() => { void decide(proposal, 'approve'); }} className="min-h-11 rounded-xl bg-[#2d4a3e] text-white font-semibold disabled:opacity-50">Approve link</button>
                <button type="button" disabled={busy === proposal.id} onClick={() => { void decide(proposal, 'reject'); }} className="min-h-11 rounded-xl bg-white border border-[#eadfdf] text-[#c0392b] font-semibold">Reject</button>
              </div>
              <p className="text-xs text-[#6b756f] mt-2">Adds this barcode to the row. Never replaces an existing barcode or changes the grade.</p>
            </li>
          );
        })}
      </ul>
      {viewer ? <PhotoViewer title={viewer.title} code={viewer.code} photos={viewer.photos} missing={viewer.missing} onClose={() => setViewer(null)} /> : null}
    </section>
  );
}
