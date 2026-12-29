'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PhotoIcon, wideButton } from '@/components/scan/ScannerStage';
import BrandLoadingScreen from '@/components/BrandLoadingScreen';
import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import {
  VERDICT_COLORS,
  VERDICT_LABELS,
  VERDICT_TYPE_COLORS,
} from '@/lib/clean-picks/verdictLabels';
import type { ProductImage, RatingRecord } from '@/lib/ratingRecord';
import { fetchRatingByBarcode } from '@/lib/ratings/supabaseRatings';
import { fetchLiveProvisional } from '@/lib/search/liveProvisional';
import { presentRatingRecord } from '@/lib/ratings/useRatingCatalog';
import { dogRecordNotRated } from '@/lib/scan/dog/dogRecord';
import {
  matchesSearchCategory,
  previewOverlayImage,
} from '@/lib/scan-preview/previewClient';
import { brandThumbKey, canonicalBrandThumbnails } from '@/lib/scan-preview/brandThumbnail';
import { collapseSearchTiles, type SearchTile } from '@/lib/scan-preview/searchTileCollapse';
import {
  FORM_BUCKETS,
  SEARCH_BRAND_ROW_CAP,
  compareSearchResults,
  groupSearchByBrand,
  orderBySearchRelevance,
  formBucket,
  formChipLabel,
  matchesSearchQuery,
  partitionSearchByBrandMatch,
  searchResultMode,
  searchRowLines,
  type FormBucket,
} from '@/lib/scan-preview/searchDisplay';
import { canonicalBrand, isKidsAudience } from '@/lib/scan/brandNames';
import { ChildAgePill, useChildAgeGuard } from '@/components/account/ChildAgeNotice';
import { childAgeHelperLine, labelAgeMismatch, sortAgeMismatchesLast } from '@/lib/account/childAge';
import { searchKeyboardOpen, searchPaneHeight } from '@/lib/scan/searchKeyboard';
import { SavedScanChip, SearchEmptyMiss } from './ScanMissScreen';

const BRAND_GREEN = '#2d4a3e';
const CANVAS = '#f1ece2';
const CARD_BORDER = '#dad2c3';
const CARD_SHADOW = '0 2px 8px rgba(26,46,39,0.065)';
const THUMB = 48;
const TYPE_ONLY_VISIBLE_CAP = 35;
const VERDICT_FILTERS: Verdict[] = ['clean', 'caution', 'avoid'];

export type SearchViewState = {
  query: string;
  selectedCategory: string | null;
  selectedVerdicts: Verdict[];
  selectedForms?: FormBucket[];
  kidsOnly?: boolean;
  listScrollTop: number;
};

export const EMPTY_SEARCH_STATE: SearchViewState = {
  query: '',
  selectedCategory: null,
  selectedVerdicts: [],
  selectedForms: [],
  kidsOnly: false,
  listScrollTop: 0,
};

const CATEGORY_GREEN = '#274439';

type Props = {
  records: RatingRecord[];
  categories: string[];
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  onOpenProduct: (id: string) => void;
  state: SearchViewState;
  onStateChange: (patch: Partial<SearchViewState>) => void;
  missCode?: string | null;
  isMaster?: boolean;
  onAddPhotos?: () => void;
  onGradeFromScreenshots?: () => void;
  cabinetIds?: readonly string[];
  onToggleCabinet?: (id: string) => void;
};

function BrandChevron({ open }: { open: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, transform: open ? 'rotate(90deg)' : 'none' }}
    >
      <path d="M9 6l6 6-6 6" stroke="#4f7264" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function rowImage(record: RatingRecord): ProductImage | undefined {
  return previewOverlayImage(record) ?? record.productImage;
}

function SearchThumb({
  productName,
  image,
}: {
  productName: string;
  image?: ProductImage;
}) {
  const box = {
    background: '#fff',
    border: '1px solid #ece7de',
    borderRadius: 8,
    width: THUMB,
    height: THUMB,
    overflow: 'hidden' as const,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  };

  if (image?.url) {
    return (
      <div style={box}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image.url}
          alt={productName}
          style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#fff', padding: image.brandMark ? 8 : 0, boxSizing: 'border-box' }}
        />
      </div>
    );
  }

  return (
    <div role="img" aria-label={`${productName} — image coming`} style={box}>
      <div style={{
        fontSize: '0.48rem',
        fontWeight: 700,
        letterSpacing: '0.05em',
        textTransform: 'uppercase',
        color: '#9aa39d',
        textAlign: 'center',
        lineHeight: 1.25,
        padding: '0 4px',
      }}>
        Image coming
      </div>
    </div>
  );
}

export default function SearchScreen({
  records,
  categories,
  status,
  error,
  onOpenProduct,
  state,
  onStateChange,
  missCode = null,
  isMaster = false,
  onAddPhotos,
  onGradeFromScreenshots,
  cabinetIds = [],
  onToggleCabinet,
  dogMode = false,
  dogWeightLbs = null,
}: Props & { dogMode?: boolean; dogWeightLbs?: number | null }) {
  const { query, selectedCategory, selectedVerdicts, listScrollTop } = state;
  const selectedForms = state.selectedForms ?? [];
  const kidsOnly = state.kidsOnly === true;
  const childGuard = useChildAgeGuard();
  const listRef = useRef<HTMLDivElement>(null);
  const listScrollTopRef = useRef(listScrollTop);
  const onStateChangeRef = useRef(onStateChange);
  onStateChangeRef.current = onStateChange;
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const focusedRef = useRef(false);
  const [barcodeHit, setBarcodeHit] = useState<RatingRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [openBrands, setOpenBrands] = useState<ReadonlySet<string>>(() => new Set());
  const [shownBrands, setShownBrands] = useState<ReadonlySet<string>>(() => new Set());
  const [brandsExpanded, setBrandsExpanded] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [keyboardPane, setKeyboardPane] = useState<number | null>(null);
  const normalized = query.trim().toLowerCase();
  const barcodeQuery = /^\d{8,14}$/.test(query.trim()) ? query.trim() : '';

  useEffect(() => {
    if (!barcodeQuery) {
      setBarcodeHit(null);
      return;
    }
    if (dogMode) {
      let cancelled = false;
      void import('@/lib/scan/dog/dogCatalog').then(async ({ loadDogCatalog, dogProductByBarcode }) => {
        await loadDogCatalog();
        if (cancelled) return;
        const hit = dogProductByBarcode(barcodeQuery);
        if (!hit) {
          setBarcodeHit(null);
          return;
        }
        const { dogProductRecord } = await import('@/lib/scan/dog/dogRecord');
        setBarcodeHit(dogProductRecord(hit, dogWeightLbs));
      }).catch(() => {
        if (!cancelled) setBarcodeHit(null);
      });
      return () => {
        cancelled = true;
      };
    }
    let cancelled = false;
    fetchRatingByBarcode(barcodeQuery).then((result) => {
      if (cancelled) return;
      if (result.ok && result.record) {
        setBarcodeHit(presentRatingRecord(result.record));
        return;
      }
      fetchLiveProvisional({ barcode: barcodeQuery }).then((rows) => {
        if (cancelled) return;
        setBarcodeHit(rows[0] ? presentRatingRecord(rows[0]) : null);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [barcodeQuery, dogMode, dogWeightLbs]);

  useEffect(() => {
    const measure = () => {
      const viewport = window.visualViewport;
      const open = searchKeyboardOpen({
        focused: focusedRef.current,
        layoutHeight: window.innerHeight,
        viewportHeight: viewport ? viewport.height : null,
        viewportOffsetTop: viewport ? viewport.offsetTop : null,
      });
      const top = rootRef.current?.getBoundingClientRect().top ?? 0;
      const pane = open && viewport
        ? searchPaneHeight(top, viewport.height)
        : null;
      setKeyboardOpen((current) => (current === open ? current : open));
      setKeyboardPane((current) => (current === pane ? current : pane));
    };
    const onFocus = () => {
      focusedRef.current = true;
      const y = window.scrollY;
      measure();
      requestAnimationFrame(() => {
        if (window.scrollY !== y) window.scrollTo(0, y);
        measure();
      });
    };
    const onBlur = () => {
      focusedRef.current = false;
      measure();
    };
    const input = inputRef.current;
    input?.addEventListener('focus', onFocus);
    input?.addEventListener('blur', onBlur);
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', measure);
    viewport?.addEventListener('scroll', measure);
    window.addEventListener('resize', measure);
    measure();
    return () => {
      input?.removeEventListener('focus', onFocus);
      input?.removeEventListener('blur', onBlur);
      viewport?.removeEventListener('resize', measure);
      viewport?.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);

  useLayoutEffect(() => {
    if (!keyboardOpen) return;
    const viewport = window.visualViewport;
    const top = rootRef.current?.getBoundingClientRect().top ?? 0;
    if (!viewport) return;
    const pane = searchPaneHeight(top, viewport.height);
    setKeyboardPane((current) => (current === pane ? current : pane));
  }, [keyboardOpen]);

  const drafts = useMemo(() => {
    if (!barcodeHit || records.some((record) => record.id === barcodeHit.id)) return records;
    return [...records, barcodeHit];
  }, [barcodeHit, records]);
  const tiles = useMemo(
    () => collapseSearchTiles(!dogMode && kidsOnly ? drafts.filter((record) => isKidsAudience(record.audience)) : drafts),
    [drafts, kidsOnly, dogMode],
  );
  const categoryOn = selectedCategory != null;
  const typeOnly = !categoryOn && normalized.length > 0;
  const showTiles = !categoryOn && normalized.length === 0;

  const results = useMemo(() => {
    if (showTiles) return null;

    let rows = tiles;
    if (selectedCategory) {
      rows = rows.filter((tile) =>
        tile.packs.some((record) => matchesSearchCategory(record, selectedCategory)),
      );
    }
    if (selectedVerdicts.length > 0) {
      rows = rows.filter((tile) =>
        tile.packs.some((record) => !dogRecordNotRated(record) && selectedVerdicts.includes(record.verdict)),
      );
    }
    if (normalized) {
      rows = rows.filter((tile) =>
        tile.packs.some((record) => matchesSearchQuery(record, normalized)),
      );
    }
    return rows;
  }, [categoryOn, normalized, selectedCategory, selectedVerdicts, showTiles, tiles]);
  const formChoices = useMemo(() => {
    const present = new Set<FormBucket>();
    for (const tile of results ?? []) {
      for (const record of tile.packs) present.add(formBucket(record.form));
    }
    return FORM_BUCKETS.filter((bucket) => present.has(bucket));
  }, [results]);
  const visibleForms = selectedForms.filter((bucket) => formChoices.includes(bucket));
  const filteredResults = useMemo(() => {
    if (!results || visibleForms.length === 0) return results;
    return results.filter((tile) => tile.packs.some((record) => visibleForms.includes(formBucket(record.form))));
  }, [results, visibleForms]);

  function toggleCategory(name: string) {
    const next = selectedCategory === name ? null : name;
    onStateChange({
      selectedCategory: next,
      selectedVerdicts: next ? selectedVerdicts : [],
      selectedForms: [],
      listScrollTop: 0,
    });
    setFormOpen(false);
    setCategoryOpen(false);
  }

  function selectCategory(name: string) {
    if (name !== selectedCategory) {
      onStateChange({
        selectedCategory: name,
        selectedForms: [],
        listScrollTop: 0,
      });
      setFormOpen(false);
    }
    setCategoryOpen(false);
  }

  function toggleForm(bucket: FormBucket) {
    const next = selectedForms.includes(bucket)
      ? selectedForms.filter((item) => item !== bucket)
      : [...selectedForms, bucket];
    onStateChange({ selectedForms: next, listScrollTop: 0 });
  }

  function toggleVerdict(verdict: Verdict) {
    const next = selectedVerdicts.includes(verdict)
      ? selectedVerdicts.filter((item) => item !== verdict)
      : [...selectedVerdicts, verdict];
    onStateChange({ selectedVerdicts: next, listScrollTop: 0 });
  }

  const resultMode = searchResultMode(query, categoryOn);
  const brandBrowse = resultMode === 'brand-browse';
  const typedBrandFirst = resultMode === 'brand-first';
  const visibleResults = useMemo(() => {
    if (!filteredResults || brandBrowse || typedBrandFirst) return null;
    const faces = filteredResults.map((tile) => {
      const packs = selectedVerdicts.length > 0
        ? tile.packs.filter((pack) => !dogRecordNotRated(pack) && selectedVerdicts.includes(pack.verdict))
        : tile.packs;
      const pool = packs.length > 0 ? packs : [tile.record];
      const best = [...pool].sort((a, b) => compareSearchResults(a, b, normalized))[0];
      return { id: tile.record.id, brand: canonicalBrand(best.brand), productName: best.productName, form: best.form, tile };
    });
    const ordered = orderBySearchRelevance(faces, normalized).map((face) => face.tile);
    return typeOnly && !dogMode ? ordered.slice(0, TYPE_ONLY_VISIBLE_CAP) : ordered;
  }, [brandBrowse, dogMode, filteredResults, normalized, selectedVerdicts, typeOnly, typedBrandFirst]);
  const brandThumbs = useMemo(() => canonicalBrandThumbnails(drafts), [drafts]);
  const brandGroups = useMemo(() => {
    if (!brandBrowse || !filteredResults) return [];
    return groupSearchByBrand(filteredResults.map((tile) => ({
      id: tile.record.id,
      brand: canonicalBrand(tile.record.brand),
      productName: tile.record.productName,
      form: tile.record.form,
      tile,
    }))).map((group) => ({
      brand: group.brand,
      tiles: group.items.map((item) => item.tile),
    }));
  }, [brandBrowse, filteredResults]);
  const typedLayout = useMemo(() => {
    if (!typedBrandFirst || !filteredResults) return null;
    const faces = filteredResults.map((tile) => {
      const packs = selectedVerdicts.length > 0
        ? tile.packs.filter((pack) => !dogRecordNotRated(pack) && selectedVerdicts.includes(pack.verdict))
        : tile.packs;
      const pool = packs.length > 0 ? packs : [tile.record];
      const best = [...pool].sort((a, b) => compareSearchResults(a, b, normalized))[0];
      return { id: tile.record.id, brand: canonicalBrand(best.brand), productName: best.productName, form: best.form, tile };
    });
    const part = partitionSearchByBrandMatch(faces, normalized);
    return {
      brandGroups: part.brandGroups.map((group) => ({
        brand: group.brand,
        tiles: group.items.map((item) => item.tile),
      })),
      products: (dogMode ? part.products : part.products.slice(0, TYPE_ONLY_VISIBLE_CAP)).map((item) => item.tile),
      productTotal: part.products.length,
    };
  }, [dogMode, filteredResults, normalized, selectedVerdicts, typedBrandFirst]);
  const shownTypedGroups = typedLayout
    ? (brandsExpanded ? typedLayout.brandGroups : typedLayout.brandGroups.slice(0, SEARCH_BRAND_ROW_CAP))
    : [];
  const listGroups = (brandBrowse ? brandGroups : shownTypedGroups).map((group) => ({
    ...group,
    tiles: sortAgeMismatchesLast(group.tiles, (tile) => tile.record.minAge, dogMode ? null : childGuard),
  }));
  const listProducts = sortAgeMismatchesLast(
    brandBrowse ? [] : typedBrandFirst ? (typedLayout?.products ?? []) : (visibleResults ?? []),
    (tile) => tile.record.minAge,
    dogMode ? null : childGuard,
  );
  const showNarrowCue = Boolean(
    typedBrandFirst && typedLayout && (
      typedLayout.productTotal > TYPE_ONLY_VISIBLE_CAP
      || (!brandsExpanded && typedLayout.brandGroups.length > SEARCH_BRAND_ROW_CAP)
    ),
  );
  const filterKey = `${selectedCategory ?? ''}|${selectedVerdicts.join(',')}|${selectedForms.join(',')}|${kidsOnly ? 'kids' : ''}|${normalized}`;

  useEffect(() => {
    setOpenBrands(new Set());
    setShownBrands(new Set());
    setBrandsExpanded(false);
  }, [filterKey]);

  const missEmpty = Boolean(
    missCode && status === 'ready' && normalized && results && results.length === 0,
  );
  const emptyMessage = missEmpty
    ? null
    : status === 'error'
      ? error ?? 'Ratings are unavailable.'
      : results && results.length === 0
          ? categoryOn && !normalized && selectedVerdicts.length === 0
            ? 'No products in this category yet.'
            : 'No matches.'
          : null;

  useEffect(() => {
    listScrollTopRef.current = listScrollTop;
    if (!listRef.current || showTiles) return;
    if (listRef.current.scrollTop !== listScrollTop) listRef.current.scrollTop = listScrollTop;
  }, [listScrollTop, showTiles, selectedCategory]);

  useEffect(() => () => {
    onStateChangeRef.current({ listScrollTop: listScrollTopRef.current });
  }, []);

  function toggleBrand(brand: string) {
    setOpenBrands((current) => {
      const next = new Set(current);
      if (next.has(brand)) next.delete(brand);
      else next.add(brand);
      return next;
    });
  }

  function productCard(tile: SearchTile, indent: boolean) {
    const record = selectedVerdicts.length > 0
      ? tile.packs.find((pack) => !dogRecordNotRated(pack) && selectedVerdicts.includes(pack.verdict)) ?? tile.record
      : tile.record;
    const notRated = dogRecordNotRated(record);
    const color = notRated ? '#6b756f' : VERDICT_COLORS[record.verdict];
    const saved = cabinetIds.includes(record.id);
    const lines = searchRowLines(record);
    return (
      <div
        key={tile.record.id}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          width: indent ? 'calc(100% - 14px)' : '100%',
          maxWidth: '100%',
          minWidth: 0,
          height: 'auto',
          minHeight: 72,
          flexShrink: 0,
          boxSizing: 'border-box',
          background: '#fff',
          border: `1px solid ${CARD_BORDER}`,
          boxShadow: CARD_SHADOW,
          borderRadius: 12,
          padding: '12px 14px',
          marginLeft: indent ? 14 : 0,
        }}
      >
        <button
          type="button"
          onClick={() => {
            onStateChange({ listScrollTop: listScrollTopRef.current });
            onOpenProduct(record.id);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            flex: 1,
            minWidth: 0,
            padding: 0,
            border: 'none',
            background: 'transparent',
            textAlign: 'left',
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          <SearchThumb productName={record.productName} image={rowImage(record)} />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3, textAlign: 'left' }}>
            <div style={{
              fontSize: '0.9rem',
              fontWeight: 700,
              color: '#1a2e27',
              lineHeight: 1.3,
              letterSpacing: '-0.01em',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}>
              {lines.title}
            </div>
            {lines.detail ? (
              <div style={{
                fontSize: '0.76rem',
                fontWeight: 400,
                color: '#5c6660',
                lineHeight: 1.3,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                wordBreak: 'normal',
                overflowWrap: 'normal',
              }}>
                {lines.detail}
              </div>
            ) : null}
          </div>
        </button>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
          flexShrink: 0,
        }}>
          <button
            type="button"
            aria-label={saved ? 'Remove from Cabinet' : 'Save to Cabinet'}
            aria-pressed={saved}
            onClick={(event) => {
              event.stopPropagation();
              onToggleCabinet?.(record.id);
            }}
            style={{
              width: 28,
              height: 28,
              padding: 0,
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M12 3.6l2.35 4.76 5.25.76-3.8 3.7.9 5.23L12 15.58 7.3 18.05l.9-5.23-3.8-3.7 5.25-.76L12 3.6z"
                fill={saved ? BRAND_GREEN : 'none'}
                stroke={saved ? BRAND_GREEN : '#9ca39e'}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <span style={{
            flexShrink: 0,
            whiteSpace: 'nowrap',
            color,
            border: `1px solid ${color}`,
            borderRadius: 999,
            padding: '0.18rem 0.5rem',
            fontSize: '0.66rem',
            fontWeight: 700,
            letterSpacing: '0.01em',
          }}>
            {notRated ? 'Not rated yet' : VERDICT_LABELS[record.verdict]}
          </span>
          {!dogMode && childGuard?.age != null && labelAgeMismatch(childGuard, record.minAge) ? <ChildAgePill age={childGuard.age} /> : null}
        </div>
      </div>
    );
  }

  if (status === 'loading') return <BrandLoadingScreen fill />;

  return (
    <div
      ref={rootRef}
      style={{
      background: CANVAS,
      minHeight: keyboardOpen ? 0 : '100%',
      height: keyboardPane ?? '100%',
      maxHeight: keyboardPane ?? undefined,
      flex: 1,
      width: '100%',
      maxWidth: '100%',
      minWidth: 0,
      boxSizing: 'border-box',
      padding: keyboardOpen ? '0.4rem 1.05rem 0.35rem' : '1.1rem 1.05rem 1.25rem',
      fontFamily: 'var(--font-inter), sans-serif',
      display: 'flex',
      flexDirection: 'column',
      overflowX: 'hidden',
    }}>
      <style>{'.kyr-grade-filters::-webkit-scrollbar{display:none}.kyr-grade-filters{scrollbar-width:none}'}</style>
      {keyboardOpen ? null : <h1 style={{
        margin: 0,
        color: '#1a2e27',
        fontFamily: 'var(--font-playfair), Georgia, serif',
        fontSize: '1.45rem',
        fontWeight: 650,
        letterSpacing: '-0.03em',
        lineHeight: 1.1,
      }}>
        Search
      </h1>}
      {keyboardOpen ? null : <div style={{ height: 1, background: '#e4ddd2', margin: '0.55rem 0 0.75rem' }} />}
      <input
        ref={inputRef}
        type="search"
        value={query}
        onChange={(event) => {
          setCategoryOpen(false);
          onStateChange({ query: event.target.value, listScrollTop: 0 });
        }}
        placeholder="Brand, product, or barcode"
        aria-label="Brand, product, or barcode"
        style={{
          display: 'block',
          width: '100%',
          boxSizing: 'border-box',
          background: '#fff',
          border: '1px solid #d5ccb9',
          borderRadius: 12,
          padding: '0.72rem 0.9rem',
          fontSize: '16px',
          color: '#1a2e27',
          fontFamily: 'inherit',
        outline: 'none',
        flexShrink: 0,
      }}
    />
      {missCode ? <SavedScanChip /> : null}
      {showTiles && onGradeFromScreenshots && !keyboardOpen ? (
        <button
          type="button"
          onClick={onGradeFromScreenshots}
          style={{ ...wideButton('#1D4ED8'), flexShrink: 0, marginTop: '0.45rem', padding: '0.7rem 1rem' }}
        >
          <PhotoIcon />
          Not in our catalog? Grade from screenshots
        </button>
      ) : null}

      {status !== 'ready' ? (
        <div style={{ marginTop: '1rem', fontSize: '0.92rem', color: '#3a433e', lineHeight: 1.5 }}>
          {error ?? 'Ratings are unavailable.'}
        </div>
      ) : showTiles ? (
        <div
          aria-label="Use category"
          style={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gridAutoRows: '1fr',
            gap: 6,
            marginTop: '0.4rem',
          }}
        >
          {categories.map((name, index) => (
            <button
              key={name}
              type="button"
              onClick={() => toggleCategory(name)}
              style={{
                gridColumn: index === categories.length - 1 && categories.length % 2 === 1 ? '1 / -1' : undefined,
                background: '#fff',
                color: '#1a2e27',
                border: `1px solid ${CARD_BORDER}`,
                boxShadow: CARD_SHADOW,
                borderRadius: 14,
                padding: '0.85rem 0.7rem',
                fontSize: '0.95rem',
                fontWeight: 700,
                letterSpacing: '-0.01em',
                cursor: 'pointer',
                fontFamily: 'inherit',
                lineHeight: 1.25,
                minHeight: 80,
                touchAction: 'manipulation',
              }}
            >
              {name}
            </button>
          ))}
        </div>
      ) : (
        <>
          {categoryOn && selectedCategory ? (
            <div style={{ marginTop: '0.75rem', flexShrink: 0 }}>
              <div style={{ display: 'flex', alignItems: 'stretch', gap: 8, touchAction: 'manipulation' }}>
              <button
                type="button"
                aria-expanded={categoryOpen}
                onClick={() => setCategoryOpen((open) => !open)}
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  background: CATEGORY_GREEN,
                  border: 'none',
                  borderRadius: 13,
                  padding: '11px 15px',
                  boxShadow: '0 2px 8px rgba(26,46,39,0.14)',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  textAlign: 'left',
                  touchAction: 'manipulation',
                }}
              >
                <span style={{ minWidth: 0 }}>
                  <span style={{
                    display: 'block',
                    fontSize: '0.65rem',
                    letterSpacing: '0.08em',
                    color: 'rgba(255,255,255,0.74)',
                    fontWeight: 600,
                    lineHeight: 1.2,
                  }}>
                    CATEGORY
                  </span>
                  <span style={{
                    display: 'block',
                    marginTop: 2,
                    fontSize: '1rem',
                    fontWeight: 700,
                    color: '#fff',
                    lineHeight: 1.2,
                  }}>
                    {selectedCategory}
                  </span>
                </span>
                <span style={{
                  flexShrink: 0,
                  background: 'rgba(255,255,255,0.14)',
                  border: '1px solid rgba(255,255,255,0.18)',
                  borderRadius: 999,
                  padding: '5px 11px',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: '#fff',
                  lineHeight: 1,
                }}>
                  {categoryOpen ? 'Close ▴' : `All ${categories.length} ▾`}
                </span>
              </button>
              <button
                type="button"
                aria-label="Clear category"
                onClick={(event) => {
                  event.stopPropagation();
                  toggleCategory(selectedCategory);
                }}
                style={{
                  flexShrink: 0,
                  width: 46,
                  background: CATEGORY_GREEN,
                  color: '#fff',
                  border: 'none',
                  borderRadius: 13,
                  fontSize: '1.15rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  touchAction: 'manipulation',
                }}
              >
                ✕
              </button>
              </div>
              {categoryOpen ? (
                <div
                  role="group"
                  aria-label="Use category"
                  style={{
                    marginTop: 8,
                    background: '#faf7f2',
                    border: '1.5px solid #cfc6b6',
                    borderRadius: 16,
                    padding: 12,
                    boxShadow: '0 10px 24px rgba(26,46,39,0.12)',
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 8,
                  }}
                >
                  {categories.map((name, index) => {
                    const active = selectedCategory === name;
                    return (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={active}
                        onClick={() => (active ? toggleCategory(name) : selectCategory(name))}
                        style={{
                          gridColumn: index === categories.length - 1 && categories.length % 2 === 1 ? 'span 2' : undefined,
                          background: active ? CATEGORY_GREEN : '#fff',
                          border: `1px solid ${active ? CATEGORY_GREEN : '#dad2c3'}`,
                          borderRadius: 11,
                          padding: '10px 10px',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          color: active ? '#fff' : '#24362f',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          textAlign: 'center',
                          touchAction: 'manipulation',
                        }}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          ) : null}

          {(categoryOn || normalized.length > 0 || formChoices.length > 0) && (
            <div
              className="kyr-grade-filters"
              aria-label="Grade"
              style={{
                display: 'flex',
                gap: 4,
                marginTop: '0.55rem',
                marginRight: '-1.05rem',
                paddingRight: '0.35rem',
                flexShrink: 0,
                alignItems: 'center',
                flexWrap: 'nowrap',
                width: 'calc(100% + 1.05rem)',
                maxWidth: 'calc(100% + 1.05rem)',
                minWidth: 0,
                overflowX: 'auto',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              <span style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                flexShrink: 0,
                color: '#6b756f',
                fontSize: '0.68rem',
                fontWeight: 600,
                lineHeight: 1,
                whiteSpace: 'nowrap',
              }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M4 5h16l-6 7.2V19l-4 2v-8.8L4 5z" stroke="#6b756f" strokeWidth="1.8" strokeLinejoin="round" />
                </svg>
                Filter:
              </span>
              {VERDICT_FILTERS.map((verdict) => {
                const active = selectedVerdicts.includes(verdict);
                const color = VERDICT_COLORS[verdict];
                return (
                  <button
                    key={verdict}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleVerdict(verdict)}
                    style={{
                      background: active ? color : '#fff',
                      color: active ? VERDICT_TYPE_COLORS[verdict] : color,
                      border: `1px solid ${color}`,
                      borderRadius: 999,
                      padding: '0.22rem 0.55rem',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      letterSpacing: '0.01em',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {VERDICT_LABELS[verdict]}
                  </button>
                );
              })}
              {formChoices.length > 0 ? (
                <span aria-hidden="true" style={{ width: 1, height: 16, background: '#ddd6ca', margin: '0 2px', flexShrink: 0 }} />
              ) : null}
              {formChoices.length > 0 && (
                <div style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  background: visibleForms.length > 0 ? BRAND_GREEN : '#f2ede4',
                  color: visibleForms.length > 0 ? '#fff' : BRAND_GREEN,
                  border: `1px solid ${visibleForms.length > 0 ? BRAND_GREEN : '#d7cebe'}`,
                  borderRadius: 999,
                  overflow: 'hidden',
                  flexShrink: 0,
                }}>
                  <button
                    type="button"
                    aria-expanded={formOpen}
                    onClick={() => setFormOpen((open) => !open)}
                    style={{
                      background: 'transparent',
                      color: 'inherit',
                      border: 0,
                      padding: '0.22rem 0.55rem',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {visibleForms.length === 0
                      ? 'Form ▾'
                      : visibleForms.length === 1
                        ? formChipLabel(visibleForms[0])
                        : `Form (${visibleForms.length})`}
                  </button>
                  {visibleForms.length > 0 && (
                    <button
                      type="button"
                      aria-label="Clear form filter"
                      onClick={() => {
                        onStateChange({ selectedForms: [], listScrollTop: 0 });
                        setFormOpen(false);
                      }}
                      style={{
                        background: 'transparent',
                        color: 'inherit',
                        border: 0,
                        padding: '0.22rem 0.5rem 0.22rem 0',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              )}
              {dogMode ? null : <button
                type="button"
                aria-pressed={kidsOnly}
                onClick={() => onStateChange({ kidsOnly: !kidsOnly, listScrollTop: 0 })}
                style={{
                  background: kidsOnly ? BRAND_GREEN : '#f2ede4',
                  color: kidsOnly ? '#fff' : BRAND_GREEN,
                  border: `1px solid ${kidsOnly ? BRAND_GREEN : '#d7cebe'}`,
                  borderRadius: 999,
                  padding: '0 0.55rem',
                  minHeight: 32,
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'var(--font-inter), "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif',
                  letterSpacing: '0.01em',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  touchAction: 'manipulation',
                }}
              >
                🧒 Kids
              </button>}
            </div>
          )}
          {!dogMode && childGuard?.age != null && childGuard.age < 12 ? (
            <p style={{ margin: '8px 0 0', color: '#5c675f', fontSize: '0.75rem' }}>{childAgeHelperLine(childGuard.name)}</p>
          ) : null}
          {formOpen && formChoices.length > 0 && (
            <div style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 6,
              marginTop: 8,
              padding: '0.7rem',
              background: '#fff',
              border: '1px solid #d5ccb9',
              borderRadius: 12,
              boxShadow: '0 8px 20px rgba(45, 74, 62, 0.08)',
              width: '100%',
              maxWidth: '100%',
              minWidth: 0,
              boxSizing: 'border-box',
            }}>
              <button
                type="button"
                onClick={() => {
                  onStateChange({ selectedForms: [], listScrollTop: 0 });
                  setFormOpen(false);
                }}
                style={{
                  background: visibleForms.length === 0 ? BRAND_GREEN : '#fff',
                  color: visibleForms.length === 0 ? '#fff' : '#3a433e',
                  border: `1px solid ${visibleForms.length === 0 ? BRAND_GREEN : '#d7cebe'}`,
                  borderRadius: 999,
                  padding: '0.22rem 0.55rem',
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                All forms
              </button>
              {formChoices.map((bucket) => {
                const active = visibleForms.includes(bucket);
                return (
                  <button
                    key={bucket}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleForm(bucket)}
                    style={{
                      background: active ? BRAND_GREEN : '#fff',
                      color: active ? '#fff' : '#3a433e',
                      border: `1px solid ${active ? BRAND_GREEN : '#d7cebe'}`,
                      borderRadius: 999,
                      padding: '0.22rem 0.55rem',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    {bucket}
                  </button>
                );
              })}
            </div>
          )}

          {(listGroups.length > 0 || listProducts.length > 0) && (
            <div
              ref={listRef}
              onScroll={(event) => {
                listScrollTopRef.current = event.currentTarget.scrollTop;
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: '0.9rem', flex: 1, minHeight: 0, minWidth: 0, width: '100%', overflowY: 'auto', overflowX: 'hidden' }}
            >
              {listGroups.map((group) => {
                const open = openBrands.has(group.brand);
                const count = group.tiles.length;
                const shown = dogMode || shownBrands.has(group.brand) ? group.tiles : group.tiles.slice(0, TYPE_ONLY_VISIBLE_CAP);
                const image = brandThumbs.get(brandThumbKey(group.brand));
                const letter = group.brand.trim().charAt(0).toUpperCase() || '?';
                return (
                  <div key={group.brand} style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', minWidth: 0 }}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => toggleBrand(group.brand)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        width: '100%',
                        minHeight: 72,
                        boxSizing: 'border-box',
                        background: '#fff',
                        border: `1px solid ${CARD_BORDER}`,
                        boxShadow: CARD_SHADOW,
                        borderRadius: 12,
                        padding: '12px 14px',
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        textAlign: 'left',
                      }}
                    >
                      {image?.url ? (
                        <SearchThumb productName={group.brand} image={image} />
                      ) : (
                        <span aria-hidden="true" style={{
                          width: THUMB,
                          height: THUMB,
                          borderRadius: 8,
                          border: '1px solid #ece7de',
                          background: '#fff',
                          color: BRAND_GREEN,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 800,
                          fontSize: '1.05rem',
                          flexShrink: 0,
                        }}>
                          {letter}
                        </span>
                      )}
                      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <span style={{
                          fontSize: '0.9rem',
                          fontWeight: 700,
                          color: '#1a2e27',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}>
                          {group.brand}
                        </span>
                        <span style={{ fontSize: '0.74rem', color: '#6b756f', fontWeight: 500 }}>
                          {count === 1 ? '1 product' : `${count} products`}
                        </span>
                      </span>
                      <BrandChevron open={open} />
                    </button>
                    {open ? (
                      <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                        marginLeft: 10,
                        paddingLeft: 8,
                        borderLeft: '2px solid #e4eee8',
                      }}>
                        {shown.map((tile) => productCard(tile, true))}
                        {count > TYPE_ONLY_VISIBLE_CAP && !shownBrands.has(group.brand) ? (
                          <button
                            type="button"
                            onClick={() => setShownBrands((current) => new Set(current).add(group.brand))}
                            style={{
                              alignSelf: 'flex-start',
                              border: 'none',
                              background: 'transparent',
                              color: BRAND_GREEN,
                              fontWeight: 700,
                              fontSize: '0.82rem',
                              cursor: 'pointer',
                              fontFamily: 'inherit',
                              padding: '0.15rem 0.2rem',
                            }}
                          >
                            {`Show all ${count} products`}
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
              {typedBrandFirst && typedLayout && !brandsExpanded && typedLayout.brandGroups.length > SEARCH_BRAND_ROW_CAP ? (
                <button
                  type="button"
                  onClick={() => setBrandsExpanded(true)}
                  style={{
                    alignSelf: 'flex-start',
                    border: 'none',
                    background: 'transparent',
                    color: BRAND_GREEN,
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    padding: '0.15rem 0.2rem',
                  }}
                >
                  Show more brands
                </button>
              ) : null}
              {listProducts.map((tile) => productCard(tile, false))}
              {keyboardOpen && onGradeFromScreenshots ? (
                <button type="button" onClick={onGradeFromScreenshots} style={{ ...wideButton('#1D4ED8'), flexShrink: 0, marginTop: 10 }}>
                  <PhotoIcon />
                  Can&apos;t find it? Grade from screenshots
                </button>
              ) : null}
            </div>
          )}

          {showNarrowCue && !keyboardOpen && (
            <p style={{
              fontSize: '0.86rem',
              color: '#6b756f',
              margin: '0.75rem 0 0',
              lineHeight: 1.4,
              flexShrink: 0,
            }}>
              Keep typing to narrow.
            </p>
          )}

          {missEmpty && onAddPhotos ? (
            <SearchEmptyMiss isMaster={isMaster} onAddPhotos={onAddPhotos} />
          ) : null}

          {emptyMessage === 'No matches.' && onGradeFromScreenshots ? (
            <div style={{ margin: '1.15rem 0 0' }}>
              <p style={{ margin: '0 0 0.85rem', fontSize: '1.05rem', fontWeight: 700, color: '#1a2e27', letterSpacing: '-0.02em', lineHeight: 1.25 }}>
                Not in our catalog yet.
              </p>
              <button type="button" onClick={onGradeFromScreenshots} style={wideButton('#1D4ED8')}>
                Grade from screenshots
              </button>
              <p style={{ margin: '0.55rem 0 0', fontSize: '0.78rem', fontWeight: 500, color: '#6b756f', lineHeight: 1.4 }}>
                Add 3 screenshots and get an instant grade.
              </p>
            </div>
          ) : emptyMessage ? (
            <p style={{
              fontSize: '0.86rem',
              color: '#6b756f',
              margin: '1rem 0 0',
              lineHeight: 1.4,
            }}>
              {emptyMessage}
            </p>
          ) : null}

          {!keyboardOpen && (normalized.length > 0 || categoryOn) && (listGroups.length > 0 || listProducts.length > 0) && onGradeFromScreenshots ? (
            <div style={{ flexShrink: 0, padding: '10px 0 0', marginTop: 10, background: CANVAS }}>
              <button type="button" onClick={onGradeFromScreenshots} style={wideButton('#1D4ED8')}>
                <PhotoIcon />
                Can&apos;t find it? Grade from screenshots
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
