'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type PhotoOffer = {
  status: 'available' | 'approved';
  beforeUrl: string;
  afterUrl: string;
};

type LinkedRow = {
  id: string;
  rowId: string;
  productName: string;
  brand: string;
  count: string;
  barcode: string;
  source: 'auto' | 'master_approved';
  createdAt: string;
  thumbUrl: string;
  photo: PhotoOffer | null;
};

type Range = 'today' | 'week' | 'all';

async function accessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

function whenLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  const diff = Math.round((start.getTime() - day.getTime()) / 86_400_000);
  if (diff === 0) return `Today, ${time}`;
  if (diff === 1) return `Yesterday, ${time}`;
  return `${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${time}`;
}

function PhotoPair({ beforeUrl, afterUrl }: { beforeUrl: string; afterUrl: string }) {
  return (
    <div className="mt-3 rounded-xl border border-dashed border-[#d9d0c2] bg-[#faf7f2] p-3">
      <div className="flex items-center gap-3">
        <figure className="w-16 shrink-0 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center overflow-hidden rounded-lg bg-white">
            {beforeUrl ? <img src={beforeUrl} alt="" className="max-h-full max-w-full object-contain" /> : null}
          </span>
          <figcaption className="mt-1 text-[11px] text-[#6b756f]">Before</figcaption>
        </figure>
        <span className="text-[#6b756f]" aria-hidden="true">→</span>
        <figure className="w-16 shrink-0 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center overflow-hidden rounded-lg bg-white">
            {afterUrl ? <img src={afterUrl} alt="" className="max-h-full max-w-full object-contain" /> : null}
          </span>
          <figcaption className="mt-1 text-[11px] text-[#6b756f]">After · scan</figcaption>
        </figure>
      </div>
    </div>
  );
}

export default function AutoLinkedBarcodes({ onBack, embedded = false, species = 'human' }: { onBack: () => void; embedded?: boolean; species?: 'human' | 'dog' }) {
  const [range, setRange] = useState<Range>('week');
  const [rows, setRows] = useState<LinkedRow[]>([]);
  const [total, setTotal] = useState(0);
  const [missing, setMissing] = useState(0);
  const [weekLinks, setWeekLinks] = useState(0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    let cancel = false;
    void (async () => {
      const access = await accessToken();
      if (!access) return;
      const response = await fetch(`/api/master/auto-linked?range=${range}&tzOffset=${new Date().getTimezoneOffset()}&species=${species}`, {
        headers: { Authorization: `Bearer ${access}` },
      });
      const body = await response.json() as {
        ready?: boolean;
        rows?: LinkedRow[];
        total?: number;
        missingBarcodes?: number;
        weekLinks?: number;
        error?: string;
      };
      if (cancel) return;
      if (!response.ok) {
        setNote(body.error || 'Auto-linked barcodes are not ready yet.');
        return;
      }
      if (body.ready === false) {
        setNote('Auto-linked barcodes are not ready yet.');
        setRows([]);
        setTotal(0);
        return;
      }
      setNote('');
      setRows(body.rows ?? []);
      setTotal(body.total ?? body.rows?.length ?? 0);
      setMissing(body.missingBarcodes ?? 0);
      setWeekLinks(body.weekLinks ?? 0);
    })();
    return () => { cancel = true; };
  }, [range, busy, species]);

  async function decide(id: string, action: 'approve' | 'undo' | 'dismiss') {
    setBusy(id);
    setNote('');
    const access = await accessToken();
    if (!access) return;
    const response = await fetch('/api/master/auto-linked/photo', {
      method: 'POST',
      headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action }),
    });
    const body = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) setNote(body.error || 'That photo decision did not save.');
    setBusy('');
  }

  return (
    <section>
      {embedded ? null : <button type="button" onClick={onBack} className="text-sm font-semibold text-[#2d4a3e] mb-2">‹ Master</button>}
      <div className="flex items-center gap-2 mb-1">
        <h2 className="font-serif text-[1.7rem] leading-tight">Auto-linked barcodes</h2>
        <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-[#2d4a3e] px-2 text-sm font-bold text-white">{total}</span>
      </div>
      <p className="text-sm text-[#5c665f] mb-4">Barcodes added to catalog rows by an exact match or by your approval. Tap a row to open the product.</p>
      <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[#dad2c3] bg-white px-3 py-3">
        <p className="text-sm text-[#3a3a3a]">Missing barcodes: <span className="font-bold">{missing.toLocaleString()}</span></p>
        <span className="shrink-0 rounded-full bg-[#e7f3ea] px-2.5 py-1 text-xs font-semibold text-[#1b7a43]">↓ down {weekLinks.toLocaleString()} this week</span>
      </div>
      <div className="mb-4 grid grid-cols-3 rounded-xl bg-[#e7e1d6] p-1 text-sm font-semibold">
        {([
          ['today', 'Today'],
          ['week', '7 days'],
          ['all', 'All'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setRange(key)}
            className={`min-h-10 rounded-lg ${range === key ? 'bg-white text-[#1a1a1a] shadow-[0_1px_3px_rgba(26,46,39,0.12)]' : 'text-[#6b756f]'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {note ? <p className="text-sm text-[#8a2a1f] mb-3">{note}</p> : null}
      {!note && rows.length === 0 ? <p className="text-sm text-[#5c665f]">No barcodes have been linked in this period.</p> : null}
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl border border-[#dad2c3] bg-white p-3 shadow-[0_2px_8px_rgba(26,46,39,0.065)]">
            <Link href={`/?item=${encodeURIComponent(row.rowId)}`} className="flex items-start gap-3">
              <span className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#f7f4ee]">
                {row.thumbUrl ? <img src={row.thumbUrl} alt="" className="max-h-full max-w-full object-contain" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-snug">{row.productName}</span>
                <span className="mt-0.5 block text-sm text-[#5c665f]">{[row.brand, row.count].filter(Boolean).join(' · ')}</span>
                <span className="mt-0.5 block text-sm text-[#3a3a3a]">Barcode {row.barcode}</span>
              </span>
              <span className="text-[#6b756f]" aria-hidden="true">›</span>
            </Link>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${row.source === 'auto' ? 'border-[#b7d7c3] text-[#1b7a43]' : 'border-[#c5d4f6] text-[#1D4ED8]'}`}>
                {row.source === 'auto' ? 'Auto' : 'Approved by Master'}
              </span>
              <span className="text-sm text-[#5c665f]">{whenLabel(row.createdAt)}</span>
            </div>
            {row.photo ? (
              <div className="mt-3">
                {row.photo.status === 'approved' ? (
                  <span className="inline-flex rounded-full border border-[#e4d3a2] bg-[#fbf6ea] px-2.5 py-0.5 text-xs font-semibold text-[#8a6a12]">Photo updated from scan</span>
                ) : (
                  <span className="inline-flex rounded-full border border-[#e4d3a2] bg-[#fbf6ea] px-2.5 py-0.5 text-xs font-semibold text-[#8a6a12]">Photo available from scan</span>
                )}
                <PhotoPair beforeUrl={row.photo.beforeUrl} afterUrl={row.photo.afterUrl} />
                {row.photo.status === 'approved' ? (
                  <p className="mt-2 text-sm text-[#3a3a3a]">
                    Logo swapped for the shopper&rsquo;s front photo.{' '}
                    <button type="button" className="font-semibold text-[#a33b32] underline" disabled={busy === row.id} onClick={() => void decide(row.id, 'undo')}>Undo photo</button>
                  </p>
                ) : (
                  <div className="mt-3 flex gap-2">
                    <button type="button" className="min-h-11 flex-1 rounded-xl bg-[#1D4ED8] text-sm font-semibold text-white" disabled={busy === row.id} onClick={() => void decide(row.id, 'approve')}>Approve photo</button>
                    <button type="button" className="min-h-11 rounded-xl px-3 text-sm font-semibold text-[#5c665f]" disabled={busy === row.id} onClick={() => void decide(row.id, 'dismiss')}>Dismiss</button>
                  </div>
                )}
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
