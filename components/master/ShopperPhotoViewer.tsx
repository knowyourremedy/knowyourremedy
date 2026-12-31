'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type ViewerPhoto = { label: string; url: string };

export function formatViewerCode(digits: string): string {
  if (digits.length === 12) return `${digits.slice(0, 1)} ${digits.slice(1, 6)} ${digits.slice(6, 11)} ${digits.slice(11)}`;
  if (digits.length === 13) return `${digits.slice(0, 1)} ${digits.slice(1, 7)} ${digits.slice(7, 12)} ${digits.slice(12)}`;
  return digits;
}

const MISSING_PHOTO: Record<string, string> = {
  front: 'Front photo missing',
  ingredients: 'Ingredients photo missing',
  facts: 'Facts photo missing',
};

export function missingPhotoLines(names: string[] | undefined): string[] {
  return (names ?? []).map((name) => MISSING_PHOTO[name] ?? `${name} photo missing`);
}

export default function ShopperPhotoViewer({
  title,
  code,
  photos,
  missing,
  startIndex = 0,
  onClose,
}: {
  title: string;
  code: string;
  photos: ViewerPhoto[];
  missing?: string[];
  startIndex?: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(Math.min(Math.max(startIndex, 0), Math.max(photos.length - 1, 0)));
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

  if (!photo && missingPhotoLines(missing).length === 0) return null;
  const frame = (
    <div className="fixed inset-0 z-[1800] bg-[#14201c] text-white flex flex-col" role="dialog" aria-modal="true" aria-label="Shopper photos">
      <div className="flex items-start justify-between gap-3 px-4 pt-[max(16px,env(safe-area-inset-top))] pb-2">
        <div className="min-w-0">
          <p className="text-[11px] tracking-wide text-white/70">SHOPPER PHOTOS · INSTANT GRADE</p>
          <h2 className="text-2xl font-serif leading-tight mt-1">{title}</h2>
          {code ? <p className="text-sm text-white/80 mt-1">Scanned barcode {formatViewerCode(code)}</p> : null}
          {missingPhotoLines(missing).map((line) => <p key={line} className="text-sm text-[#f0c7c2] mt-1">{line}</p>)}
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
        /> : <p className="text-lg">{missingPhotoLines(missing)[0]}</p>}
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

export function reviewPhotos(photos: { front?: string | null; ingredients?: string | null; facts?: string | null } | null | undefined): ViewerPhoto[] {
  if (!photos) return [];
  return ([
    ['Front', photos.front],
    ['Ingredients', photos.ingredients],
    ['Facts', photos.facts],
  ] as const).flatMap(([label, url]) => url ? [{ label, url }] : []);
}
