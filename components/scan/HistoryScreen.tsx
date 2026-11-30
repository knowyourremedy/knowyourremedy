'use client';

import {
  VERDICT_COLORS,
  VERDICT_LABELS,
  VERDICT_TYPE_COLORS,
} from '@/lib/clean-picks/verdictLabels';
import type { RatingRecord } from '@/lib/ratingRecord';
import { toggleSavedScanId, type PreviouslyScannedItem } from '@/lib/scan-preview/previewClient';
import MemoryProductRow from './MemoryProductRow';

const CANVAS = '#faf7f2';
const CANT_GRADE = "We can't grade this one yet — too many unrecognized ingredients. We've saved the photos so the team can review.";
const HISTORY_CANT_GRADE = "Can't grade";

export default function HistoryScreen({
  viewed,
  scanned,
  savedScanIds,
  onOpenProduct,
}: {
  viewed: RatingRecord[];
  scanned: PreviouslyScannedItem[];
  savedScanIds: string[];
  onOpenProduct: (id: string) => void;
}) {
  return (
    <div style={{
      background: CANVAS,
      minHeight: '100%',
      padding: '1.2rem 1.1rem 5.5rem',
      fontFamily: 'var(--font-inter), sans-serif',
    }}>
      <h1 style={{
        fontFamily: 'var(--font-playfair), Georgia, serif',
        fontSize: '1.7rem',
        fontWeight: 700,
        color: '#1a2e27',
        margin: '0 0 1rem',
        letterSpacing: '-0.02em',
      }}>
        Previously viewed
      </h1>
      {viewed.length === 0 ? (
        <div style={{
          fontSize: '0.92rem',
          color: '#5a635e',
          marginTop: '0.65rem',
        }}>
          Nothing viewed yet.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: '0.7rem' }}>
          {viewed.map((record) => (
            <MemoryProductRow
              key={record.id}
              record={record}
              onOpen={() => onOpenProduct(record.id)}
            />
          ))}
        </div>
      )}
      {scanned.length > 0 ? (
        <section style={{ marginTop: '1.6rem' }}>
          <h2 style={{
            fontFamily: 'var(--font-playfair), Georgia, serif',
            fontSize: '1.35rem',
            fontWeight: 700,
            color: '#1a2e27',
            margin: '0 0 0.8rem',
          }}>
            Previously scanned
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {scanned.map((item) => (
              <ScannedCard
                key={item.id}
                item={item}
                saved={savedScanIds.includes(item.id)}
                shortCantGrade
                onToggle={() => toggleSavedScanId(item.id)}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export function ScannedCard({
  item,
  saved,
  onToggle,
  shortCantGrade = false,
}: {
  item: PreviouslyScannedItem;
  saved: boolean;
  onToggle: () => void;
  shortCantGrade?: boolean;
}) {
  return (
    <article style={{
      display: 'flex',
      gap: 10,
      alignItems: 'center',
      background: '#fff',
      border: '1px solid #e8e0d0',
      borderRadius: 12,
      padding: '0.7rem',
    }}>
      {item.front ? (
        <img src={item.front} alt="" style={{ width: 54, height: 54, objectFit: 'cover', borderRadius: 8, background: '#111' }} />
      ) : null}
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: '0.82rem', color: '#5a635e' }}>{item.upc}</div>
        {item.verdict ? (
          <div style={{
            display: 'inline-block',
            marginTop: 6,
            background: VERDICT_COLORS[item.verdict],
            color: VERDICT_TYPE_COLORS[item.verdict],
            borderRadius: 999,
            padding: '0.15rem 0.55rem',
            fontSize: '0.75rem',
            fontWeight: 700,
          }}>
            {VERDICT_LABELS[item.verdict]}
          </div>
        ) : (
          <p style={{
            margin: '0.35rem 0 0',
            fontSize: '0.82rem',
            lineHeight: 1.4,
            color: '#1a2e27',
            whiteSpace: shortCantGrade ? 'nowrap' : 'normal',
          }}>
            {shortCantGrade ? HISTORY_CANT_GRADE : CANT_GRADE}
          </p>
        )}
      </div>
      <button
        type="button"
        aria-label={saved ? 'Remove from cabinet' : 'Save to cabinet'}
        onClick={onToggle}
        style={{
          flexShrink: 0,
          width: 36,
          height: 36,
          background: 'none',
          border: 'none',
          padding: 0,
          cursor: 'pointer',
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 3.6l2.35 4.76 5.25.76-3.8 3.7.9 5.23L12 15.58 7.3 18.05l.9-5.23-3.8-3.7 5.25-.76L12 3.6z"
            fill={saved ? '#2d4a3e' : 'none'}
            stroke="#2d4a3e"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </article>
  );
}
