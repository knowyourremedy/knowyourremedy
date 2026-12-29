'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  VERDICT_COLORS,
  VERDICT_LABELS,
  VERDICT_TYPE_COLORS,
} from '@/lib/clean-picks/verdictLabels';
import type { RatingRecord } from '@/lib/ratingRecord';
import { fetchRatingByBarcode } from '@/lib/ratings/supabaseRatings';
import { storedBarcodeMatches } from '@/lib/scan/liveCatalog';
import { fetchLiveProvisional } from '@/lib/search/liveProvisional';
import { deleteRemoteScanHistory } from '@/lib/account/syncCabinetHistory';
import { barcodeCandidates } from '@/lib/scan/barcodeCandidates';
import { isCatalogFrontUrl } from '@/lib/scan/catalogFrontPhoto';
import { buildHistoryList, historyRemovalTargets, historyResult, remoteHistoryIds, type HistoryRow, type ResultFilter } from '@/lib/scan/historyList';
import { supabase } from '@/lib/supabase';
import FilterLabel from '@/components/scan/FilterLabel';
import {
  instantGradeResultImage,
  rememberPreviewViewedFront,
  rememberScannedCatalogFront,
  removePreviewViewedIds,
  removePreviouslyScannedIds,
  toggleSavedScanId,
  type PreviouslyScannedItem,
  type ViewedEntry,
} from '@/lib/scan-preview/previewClient';
import { searchRowLines } from '@/lib/scan-preview/searchDisplay';
import { canonicalGradeTitle } from '@/lib/scan/brandNames';
import { instantGradePhotoNote, instantGradeRecord } from '@/lib/scan/instantGradeRecord';
import { InstantGradeResult, ungradedCardText } from './InstantGradeFlow';
import HistoryCheckbox from './HistoryCheckbox';
import MemoryProductRow from './MemoryProductRow';
import PostScanProductScreen from './PostScanProductScreen';
import DogSavedScanScreen from './DogSavedScanScreen';
import { isDogRecordId } from '@/lib/scan/dog/dogRecord';
import { presentDogScan, presentDogScans } from '@/lib/scan/dog/dogScanGrade';
import { useChildAgeGuard } from '@/components/account/ChildAgeNotice';
import { sortAgeMismatchesLast } from '@/lib/account/childAge';

const CANVAS = '#f1ece2';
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
  onToggleScan,
  onOpenProduct,
  onSearchCatalog,
  showDeals = false,
  onSeeDeal,
  dogWeightLbs = null,
}: {
  viewed: ViewedEntry[];
  findRecord: (id: string) => RatingRecord | undefined;
  scanned: PreviouslyScannedItem[];
  catalog: RatingRecord[];
  savedScanIds: string[];
  cabinetIds: string[];
  onToggleCabinet: (id: string) => void;
  onToggleScan?: (id: string) => boolean | 'picker' | void;
  onOpenProduct: (id: string) => void;
  onSearchCatalog?: () => void;
  showDeals?: boolean;
  onSeeDeal?: (productId: string) => void;
  dogWeightLbs?: number | null;
}) {
  const [filter, setFilter] = useState<ResultFilter | null>(null);
  const [upgrades, setUpgrades] = useState<ReadonlyMap<string, RatingRecord | null>>(() => new Map());
  const [openScan, setOpenScan] = useState<PreviouslyScannedItem | null>(null);
  const shownScanned = useMemo(() => presentDogScans(scanned, dogWeightLbs), [scanned, dogWeightLbs]);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(() => new Set());

  useEffect(() => {
    let cancelled = false;
    const targets = shownScanned.filter((item) => item.verdict === null);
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
          fetchLiveProvisional({ barcode: item.upc }).then((rows) => {
            finish(rows.find((row) => storedBarcodeMatches(row.barcode, item.upc)) ?? null);
          }).catch(() => finish(null));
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
  }, [shownScanned]);

  const rows = useMemo(
    () => buildHistoryList(viewed, shownScanned, findRecord, upgrades),
    [findRecord, shownScanned, upgrades, viewed],
  );
  useEffect(() => {
    for (const row of rows) {
      if (row.kind !== 'product' || !isCatalogFrontUrl(row.front)) continue;
      const entry = viewed.find((item) => item.id === row.record.id);
      if (entry && entry.front !== row.front) rememberPreviewViewedFront(row.record.id, row.front);
      for (const item of shownScanned) {
        if (item.front === row.front) continue;
        if (!storedBarcodeMatches(row.record.barcode, item.upc)) continue;
        rememberScannedCatalogFront(item.id, row.front);
      }
    }
  }, [rows, shownScanned, viewed]);
  const childGuard = useChildAgeGuard();
  const filtered = filter ? rows.filter((row) => historyResult(row) === filter) : rows;
  const visible = sortAgeMismatchesLast(filtered, (row) => row.kind === 'product' ? row.record.minAge : findRecord(row.item.id)?.minAge, childGuard);
  const selecting = selectMode && rows.length > 0;
  const selectedVisible = visible.filter((row) => selectedIds.has(historyRowKey(row)));
  const allVisibleSelected = visible.length > 0 && selectedVisible.length === visible.length;

  function exitSelect() {
    setSelectMode(false);
    setSelectedIds(new Set());
  }

  function toggleSelected(row: HistoryRow) {
    const key = historyRowKey(row);
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleAllVisible() {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allVisibleSelected) {
        for (const row of visible) next.delete(historyRowKey(row));
      } else {
        for (const row of visible) next.add(historyRowKey(row));
      }
      return next;
    });
  }

  function changeFilter(next: ResultFilter | null) {
    setFilter(next);
    if (selecting) setSelectedIds(new Set());
  }

  async function syncRemote(ids: readonly string[]) {
    if (ids.length === 0) return;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    await deleteRemoteScanHistory(token, ids);
  }

  function removalFor(row: HistoryRow) {
    const found = historyRemovalTargets(row, viewed, shownScanned, findRecord, upgrades);
    if (found.viewedIds.length === 0 && found.scanIds.length === 0) {
      return row.kind === 'product'
        ? { viewedIds: [row.record.id], scanIds: [] as string[] }
        : { viewedIds: [] as string[], scanIds: [row.item.id] };
    }
    return found;
  }

  function deleteSelected() {
    if (selectedVisible.length === 0) return;
    const viewedIds: string[] = [];
    const scanIds: string[] = [];
    for (const row of selectedVisible) {
      const targets = removalFor(row);
      for (const id of targets.viewedIds) {
        if (!viewedIds.includes(id)) viewedIds.push(id);
      }
      for (const id of targets.scanIds) {
        if (!scanIds.includes(id)) scanIds.push(id);
      }
    }
    removePreviewViewedIds(viewedIds);
    removePreviouslyScannedIds(scanIds);
    void syncRemote(remoteHistoryIds(viewedIds, scanIds));
    exitSelect();
  }

  const gradedRecord = useMemo(
    () => (openScan?.verdict && !isDogRecordId(openScan.id) ? instantGradeRecord(openScan) : null),
    // The opened scan object stays put. Rebuild only when the scan id or verdict changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [openScan?.id, openScan?.verdict],
  );
  if (openScan && isDogRecordId(openScan.id)) {
    return (
      <DogSavedScanScreen
        scan={presentDogScan(openScan, dogWeightLbs)}
        dogWeightLbs={dogWeightLbs}
        catalog={catalog}
        findRecord={findRecord}
        saved={savedScanIds.includes(openScan.id)}
        onToggleSaved={() => {
          if (onToggleScan) return onToggleScan(openScan.id) ?? false;
          return toggleSavedScanId(openScan.id).saved;
        }}
        onBack={() => setOpenScan(null)}
        onOpenProduct={onOpenProduct}
        onSearchCatalog={onSearchCatalog}
      />
    );
  }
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
        onToggleSaved={() => {
          if (onToggleScan) return onToggleScan(openScan.id) ?? false;
          return toggleSavedScanId(openScan.id).saved;
        }}
        photoNote={instantGradePhotoNote(openScan)}
        onSearchCatalog={onSearchCatalog}
        showDeals={showDeals}
        onSeeDeal={onSeeDeal}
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
          dogMode={isDogRecordId(openScan.id)}
          onToggleSaved={() => {
            if (onToggleScan) onToggleScan(openScan.id);
            else toggleSavedScanId(openScan.id);
          }}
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
      <style>{`
        .kyr-history-filters::-webkit-scrollbar { display: none; }
        .kyr-history-select { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 180ms ease; }
        .kyr-history-select.open { grid-template-rows: 1fr; }
      `}</style>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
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
        {rows.length > 0 ? (
          <button
            type="button"
            aria-label={selecting ? 'Cancel selecting history' : 'Select history to delete'}
            aria-pressed={selecting}
            onClick={() => {
              if (selecting) exitSelect();
              else setSelectMode(true);
            }}
            style={{
              flexShrink: 0,
              width: 36,
              height: 36,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'transparent',
              border: 'none',
              borderRadius: 999,
              color: selecting ? GREEN : '#8a8478',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 6h18" />
              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
            </svg>
          </button>
        ) : null}
      </div>
      <div style={{ height: 1, background: '#e4ddd2', margin: '0.55rem 0 0.75rem' }} />
      <div className={selecting ? 'kyr-history-select open' : 'kyr-history-select'}>
        <div style={{ overflow: 'hidden' }}>
          {selecting ? (
            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 8,
              margin: '0 0 0.75rem',
              padding: '0.45rem',
              background: '#fff',
              border: '1px solid #e4ddd2',
              borderRadius: 12,
            }}>
              <button
                type="button"
                onClick={toggleAllVisible}
                disabled={visible.length === 0}
                style={barButton}
              >
                {allVisibleSelected ? 'Deselect all' : 'Select all'}
              </button>
              <button type="button" onClick={exitSelect} style={barButton}>Cancel</button>
              <button
                type="button"
                onClick={deleteSelected}
                disabled={selectedVisible.length === 0}
                style={{
                  ...dangerButton,
                  marginLeft: 'auto',
                  opacity: selectedVisible.length === 0 ? 0.4 : 1,
                  cursor: selectedVisible.length === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                {selectedVisible.length > 0 ? `Delete (${selectedVisible.length})` : 'Delete'}
              </button>
            </div>
          ) : null}
        </div>
      </div>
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
        <FilterLabel />
        {FILTERS.map((chip) => {
          const selected = filter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={selected}
              onClick={() => changeFilter(selected ? null : chip.id)}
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
            onToggleSaved={selecting ? undefined : () => onToggleCabinet(row.record.id)}
            selecting={selecting}
            selected={selectedIds.has(historyRowKey(row))}
            onSelect={selecting ? () => toggleSelected(row) : undefined}
            onOpen={() => onOpenProduct(row.record.id)}
          />
        ) : (
          <ScannedCard
            key={row.item.id}
            item={row.item}
            saved={savedScanIds.includes(row.item.id)}
            shortCantGrade
            onOpen={() => setOpenScan(row.item)}
            onToggle={() => {
              if (onToggleScan) onToggleScan(row.item.id);
              else toggleSavedScanId(row.item.id);
            }}
            selecting={selecting}
            selected={selectedIds.has(historyRowKey(row))}
            onSelect={selecting ? () => toggleSelected(row) : undefined}
          />
        ))}
      </div>
    </div>
  );
}

function historyScanImage(item: PreviouslyScannedItem): string {
  if (item.verdict) {
    const record = instantGradeRecord(item);
    const image = record ? instantGradeResultImage(record) : undefined;
    if (image?.url) return image.url;
  }
  return item.front;
}

function historyRowKey(row: HistoryRow): string {
  return row.kind === 'product' ? `product:${row.record.id}` : `scan:${row.item.id}`;
}

const barButton = {
  flexShrink: 0,
  background: '#fff',
  color: '#2d4a3e',
  border: '1px solid #d9d1c3',
  borderRadius: 999,
  padding: '0.45rem 0.75rem',
  fontSize: '0.84rem',
  fontWeight: 700,
  fontFamily: 'inherit',
  cursor: 'pointer',
} as const;

const dangerButton = {
  flexShrink: 0,
  background: '#c0392b',
  color: '#fff',
  border: '1px solid #c0392b',
  borderRadius: 999,
  padding: '0.45rem 0.85rem',
  fontSize: '0.84rem',
  fontWeight: 700,
  fontFamily: 'inherit',
} as const;

export function ScannedCard({
  item,
  saved,
  onToggle,
  shortCantGrade = false,
  onOpen,
  selecting = false,
  selected = false,
  onSelect,
}: {
  item: PreviouslyScannedItem;
  saved: boolean;
  onToggle: () => void;
  shortCantGrade?: boolean;
  onOpen?: () => void;
  selecting?: boolean;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const thumb = historyScanImage(item);
  return (
    <article
      onClick={() => {
        if (selecting && onSelect) onSelect();
        else onOpen?.();
      }}
      style={{
        display: 'flex',
        gap: 10,
        alignItems: 'center',
        background: selected ? '#f3f7f4' : '#fff',
        border: `1px solid ${selected ? '#c9d9cf' : '#dad2c3'}`,
        boxShadow: '0 2px 8px rgba(26,46,39,0.065)',
        borderRadius: 12,
        padding: '0.7rem',
        cursor: onOpen ? 'pointer' : undefined,
      }}
    >
      {thumb ? (
        <img src={thumb} alt="" style={{ width: 54, height: 54, objectFit: thumb.includes('/dog-photos/brand-marks/') ? 'contain' : 'cover', padding: thumb.includes('/dog-photos/brand-marks/') ? 4 : 0, boxSizing: 'border-box', borderRadius: 8, background: thumb.includes('/dog-photos/brand-marks/') ? '#fff' : '#111' }} />
      ) : null}
      <div style={{ minWidth: 0, flex: 1 }}>
        {item.title ? (
          <div style={{ fontWeight: 700, color: '#1a2e27', lineHeight: 1.3 }}>{canonicalGradeTitle(item.title)}</div>
        ) : null}
        {item.upc.trim() ? (
          <div style={{ fontSize: '0.82rem', color: '#5a635e' }}>{item.upc}</div>
        ) : null}
        {item.honestNote === 'Not rated yet' ? (
          <div style={{
            display: 'inline-block',
            marginTop: 6,
            background: '#6b756f',
            color: '#fff',
            borderRadius: 999,
            padding: '0.15rem 0.55rem',
            fontSize: '0.75rem',
            fontWeight: 700,
          }}>
            Not rated yet
          </div>
        ) : item.verdict ? (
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
      {selecting && onSelect ? <HistoryCheckbox checked={selected} onToggle={onSelect} /> : (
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
      )}
    </article>
  );
}
