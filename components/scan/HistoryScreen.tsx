'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  VERDICT_COLORS,
  VERDICT_LABELS,
  VERDICT_TYPE_COLORS,
} from '@/lib/clean-picks/verdictLabels';
import type { RatingRecord } from '@/lib/ratingRecord';
import { fetchRatingByBarcode } from '@/lib/ratings/supabaseRatings';
import { barcodeCandidates } from '@/lib/scan/barcodeCandidates';
import { buildHistoryList, historyResult, type ResultFilter } from '@/lib/scan/historyList';
import { toggleSavedScanId, type PreviouslyScannedItem, type ViewedEntry } from '@/lib/scan-preview/previewClient';
import { searchRowLines } from '@/lib/scan-preview/searchDisplay';
import { instantGradePhotoNote, instantGradeRecord } from '@/lib/scan/instantGradeRecord';
import { InstantGradeResult, ungradedCardText } from './InstantGradeFlow';
import MemoryProductRow from './MemoryProductRow';
import PostScanProductScreen from './PostScanProductScreen';

const CANVAS = '#faf7f2';
const GREEN = '#2d4a3e';
export const HISTORY_CANT_GRADE = "Can't grade";

const FILTERS: { id: ResultFilter; label: string; color: string; selectedText: string }[] = [
  { id: 'clean', label: VERDICT_LABELS.clean, color: '#27ae60', selectedText: '#fff' },
  { id: 'caution', label: VERDICT_LABELS.caution, color: '#c4a035', selectedText: '#1a1a1a' },
  { id: 'avoid', label: VERDICT_LABELS.avoid, color: '#c0392b', selectedText: '#fff' },
  { id: 'cant', label: HISTORY_CANT_GRADE, color: '#5b6b7c', selectedText: '#fff' },
];

export default function HistoryScreen({
  viewed,
  findRecord,
  scanned,
  catalog,
  savedScanIds,
  cabinetIds,
  onToggleCabinet,
  onOpenProduct,
}: {
  viewed: ViewedEntry[];
  findRecord: (id: string) => RatingRecord | undefined;
  scanned: PreviouslyScannedItem[];
  catalog: RatingRecord[];
  savedScanIds: string[];
  cabinetIds: string[];
  onToggleCabinet: (id: string) => void;
  onOpenProduct: (id: string) => void;
}) {
  const [filter, setFilter] = useState<ResultFilter | null>(null);
  const [upgrades, setUpgrades] = useState<ReadonlyMap<string, RatingRecord | null>>(() => new Map());
  const [openScan, setOpenScan] = useState<PreviouslyScannedItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    const targets = scanned.filter((item) => item.verdict === null);
    for (const item of targets) {
      const candidates = barcodeCandidates(item.upc);
      const finish = (record: RatingRecord | null) => {
        if (cancelled) return;
        setUpgrades((current) => {
          if (current.get(item.id) === record) return current;
          const next = new Map(current);
          next.set(item.id, record);
          return next;
        });
      };
      const tryNext = (index: number) => {
        const candidate = candidates[index];
        if (!candidate) {
          finish(null);
          return;
        }
        fetchRatingByBarcode(candidate).then((result) => {
          if (cancelled) return;
          if (!result.ok || !result.record) {
            if (!result.ok) finish(null);
            else tryNext(index + 1);
            return;
          }
          finish(result.record);
        }).catch(() => finish(null));
      };
      tryNext(0);
    }
    return () => {
      cancelled = true;
    };
  }, [scanned]);

  const rows = useMemo(
    () => buildHistoryList(viewed, scanned, findRecord, upgrades),
    [findRecord, scanned, upgrades, viewed],
  );
  const visible = filter ? rows.filter((row) => historyResult(row) === filter) : rows;

  const gradedRecord = openScan?.verdict ? instantGradeRecord(openScan) : null;
  if (openScan && gradedRecord) {
    return (
      <PostScanProductScreen
        key={gradedRecord.id}
        record={gradedRecord}
        catalog={catalog}
        findRecord={findRecord}
        onOpenProduct={onOpenProduct}
        onBack={() => setOpenScan(null)}
        saved={savedScanIds.includes(openScan.id)}
        onToggleSaved={() => toggleSavedScanId(openScan.id).saved}
        photoNote={instantGradePhotoNote(openScan)}
        omitAlternatives
      />
    );
  }

  if (openScan) {
    return (
      <div style={{ background: CANVAS, minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
        <InstantGradeResult
          upc={openScan.upc}
          title={openScan.title}
          verdict={null}
          blocked={openScan.blocked ?? []}
          identity={openScan.identity ?? null}
          photos={{
            front: openScan.front,
            ingredients: openScan.ingredients,
            facts: openScan.facts,
          }}
          catalog={catalog}
          saved={savedScanIds.includes(openScan.id)}
          showPhotos
          onToggleSaved={() => toggleSavedScanId(openScan.id)}
          onBack={() => setOpenScan(null)}
          onOpenProduct={onOpenProduct}
        />
      </div>
    );
  }

  return (
    <div style={{
      background: CANVAS,
      minHeight: '100%',
      padding: '0.95rem 0.55rem 5.5rem',
      fontFamily: 'var(--font-inter), sans-serif',
    }}>
      <style>{'.kyr-history-filters::-webkit-scrollbar { display: none; }'}</style>
      <h1 style={{
        margin: 0,
        color: '#1a2e27',
        fontFamily: 'var(--font-playfair), Georgia, serif',
        fontSize: '1.45rem',
        fontWeight: 650,
        letterSpacing: '-0.03em',
        lineHeight: 1.1,
      }}>
        History
      </h1>
      <div style={{ height: 1, background: '#e4ddd2', margin: '0.55rem 0 0.75rem' }} />
      <div
        className="kyr-history-filters"
        style={{
          display: 'flex',
          flexWrap: 'nowrap',
          alignItems: 'center',
          gap: 6,
          width: '100%',
          maxWidth: '100%',
          minWidth: 0,
          overflowX: 'auto',
          scrollbarWidth: 'none',
        }}
      >
        <span style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 3,
          flexShrink: 0,
          color: '#6b756f',
          fontSize: '11px',
          fontWeight: 600,
          lineHeight: 1,
          whiteSpace: 'nowrap',
        }}>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 5h16l-6 7.2V19l-4 2v-8.8L4 5z" stroke="#6b756f" strokeWidth="1.8" strokeLinejoin="round" />
          </svg>
          Filter:
        </span>
        {FILTERS.map((chip) => {
          const selected = filter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setFilter(selected ? null : chip.id)}
              style={{
                background: selected ? chip.color : '#fff',
                color: selected ? chip.selectedText : chip.color,
                border: `1px solid ${chip.color}`,
                borderRadius: 999,
                padding: '4px 8px',
                fontWeight: 700,
                fontSize: '11px',
                lineHeight: 1.2,
                fontFamily: 'inherit',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              {chip.label}
            </button>
          );
        })}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: '0.9rem' }}>
        {rows.length === 0 ? (
          <div style={{
            marginTop: '1.4rem',
            background: 'rgba(250, 247, 242, 0.94)',
            border: '1px solid rgba(90, 60, 30, 0.16)',
            boxShadow: '0 10px 24px rgba(62, 38, 16, 0.12)',
            borderRadius: 16,
            padding: '1.2rem 1.15rem',
            textAlign: 'center',
            color: '#1c1917',
            fontSize: '0.98rem',
            fontWeight: 600,
            lineHeight: 1.5,
          }}>
            Your scanned remedies will show up here — tap Scan to check your first bottle.
          </div>
        ) : visible.length === 0 ? (
          <p style={{ margin: '1rem 0 0', color: '#6b756f', fontSize: '0.92rem' }}>Nothing in this filter.</p>
        ) : null}
        {visible.map((row) => row.kind === 'product' ? (
          <MemoryProductRow
            key={`product-${row.record.id}`}
            record={row.record}
            front={row.front}
            lines={searchRowLines(row.record)}
            saved={cabinetIds.includes(row.record.id)}
            onToggleSaved={() => onToggleCabinet(row.record.id)}
            onOpen={() => onOpenProduct(row.record.id)}
          />
        ) : (
          <ScannedCard
            key={row.item.id}
            item={row.item}
            saved={savedScanIds.includes(row.item.id)}
            shortCantGrade
            onOpen={() => setOpenScan(row.item)}
            onToggle={() => toggleSavedScanId(row.item.id)}
          />
        ))}
      </div>
    </div>
  );
}

export function ScannedCard({
  item,
  saved,
  onToggle,
  shortCantGrade = false,
  onOpen,
}: {
  item: PreviouslyScannedItem;
  saved: boolean;
  onToggle: () => void;
  shortCantGrade?: boolean;
  onOpen?: () => void;
}) {
  return (
    <article
      onClick={onOpen}
      style={{
        display: 'flex',
        gap: 10,
        alignItems: 'center',
        background: '#fff',
        border: '1px solid #e8e0d0',
        borderRadius: 12,
        padding: '0.7rem',
        cursor: onOpen ? 'pointer' : undefined,
      }}
    >
      {item.front ? (
        <img src={item.front} alt="" style={{ width: 54, height: 54, objectFit: 'cover', borderRadius: 8, background: '#111' }} />
      ) : null}
      <div style={{ minWidth: 0, flex: 1 }}>
        {item.title ? (
          <div style={{ fontWeight: 700, color: '#1a2e27', lineHeight: 1.3 }}>{item.title}</div>
        ) : null}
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
            {shortCantGrade ? HISTORY_CANT_GRADE : ungradedCardText(item.blocked)}
          </p>
        )}
      </div>
      <button
        type="button"
        aria-label={saved ? 'Remove from cabinet' : 'Save to cabinet'}
        onClick={(event) => {
          event.stopPropagation();
          onToggle();
        }}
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
