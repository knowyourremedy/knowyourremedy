'use client';

import {
  VERDICT_COLORS,
  VERDICT_LABELS,
  VERDICT_TYPE_COLORS,
} from '@/lib/clean-picks/verdictLabels';
import type { RatingRecord } from '@/lib/ratingRecord';
import type { PreviouslyScannedItem } from '@/lib/scan-preview/previewClient';
import MemoryProductRow from './MemoryProductRow';

const CANVAS = '#faf7f2';
const CANT_GRADE = "We can't grade this one yet — too many unrecognized ingredients. We've saved the photos so the team can review.";

export default function HistoryScreen({
  viewed,
  scanned,
  onOpenProduct,
}: {
  viewed: RatingRecord[];
  scanned: PreviouslyScannedItem[];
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
              <article key={item.id} style={{
                display: 'flex',
                gap: 10,
                background: '#fff',
                border: '1px solid #e8e0d0',
                borderRadius: 12,
                padding: '0.7rem',
              }}>
                {item.front ? (
                  <img src={item.front} alt="" style={{ width: 54, height: 54, objectFit: 'cover', borderRadius: 8, background: '#111' }} />
                ) : null}
                <div style={{ minWidth: 0 }}>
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
                    <p style={{ margin: '0.35rem 0 0', fontSize: '0.82rem', lineHeight: 1.4, color: '#1a2e27' }}>
                      {CANT_GRADE}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
