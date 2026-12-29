'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import {
  VERDICT_COLORS,
  VERDICT_LABELS,
  VERDICT_SUBLINES,
  VERDICT_TYPE_COLORS,
} from '@/lib/clean-picks/verdictLabels';
import { ChildAgeAlert, ChildAgeUnknownNote, useChildAgeGuard } from '@/components/account/ChildAgeNotice';
import { labelAgeMismatch, labelAgeUnknown } from '@/lib/account/childAge';
import type { ActiveIngredient, ActiveSafetyFlag, ProductImage, RatingRecord, RiskLevel } from '@/lib/ratingRecord';
import { fetchRatingById } from '@/lib/ratings/supabaseRatings';
import { loadBestDeal } from '@/lib/deals/loadDeals';
import { noteTrend } from '@/lib/deals/noteTrend';
import { offerLabel } from '@/lib/deals/offers';
import type { DealOffer } from '@/lib/deals/types';
import { orderShownAlternatives } from '@/lib/retailChainCoverage';
import {
  ingredientWhy,
  PENDING_DAILYMED_REVIEW,
  loadPreviewCabinetIds,
  fallbackProductAlternatives,
  NO_CLEANER_MATCH_COPY,
  instantGradeResultImage,
  previewOverlayImage,
  rememberPreviewViewedId,
  storedProductAlternatives,
  togglePreviewCabinetId,
  type IngredientWhy,
  type MatchedCleanAlternative,
} from '@/lib/scan-preview/previewClient';
import { packSizeLine, packsOnSearchTile } from '@/lib/scan-preview/searchTileCollapse';
import { stripLeadingBrand } from '@/lib/scan/displayName';
import { catalogHistoryFront } from '@/lib/scan/catalogFrontPhoto';
import { activesStartOpen } from '@/lib/scan/productResult';
import InstantGradeMasterPublish, { type InstantGradeMasterCapture } from './InstantGradeMasterPublish';
import IngredientDetailSheet, { GradePill } from './IngredientDetailSheet';
import { displayRole, shopperGrade } from '@/lib/scan-preview/ingredientDetail';

const BRAND_GREEN = '#2d4a3e';
const BLUE_B = '#4a6781';
const CANVAS = '#f1ece2';
const CARD_BORDER = '#dad2c3';
const CARD_SHADOW = '0 2px 8px rgba(26,46,39,0.065)';
const HAIRLINE = '#ece7de';
const THUMB = 88;

type Props = {
  record: RatingRecord;
  catalog: RatingRecord[];
  findRecord: (id: string) => RatingRecord | undefined;
  onOpenProduct?: (id: string) => void;
  onRemember?: (record: RatingRecord) => void;
  onBack?: () => void;
  saved?: boolean;
  onToggleSaved?: (id: string) => boolean | 'picker';
  onToast?: (message: string) => void;
  onScanAnother?: () => void;
  photoNote?: string;
  omitAlternatives?: boolean;
  onSearchCatalog?: () => void;
  masterCapture?: InstantGradeMasterCapture;
  showDeals?: boolean;
  onSeeDeal?: (productId: string) => void;
  dogMode?: boolean;
  dogNotRated?: boolean;
  dogDoseNote?: string | null;
  dogMultiNote?: string | null;
  childGuard?: import('@/lib/account/childAge').ChildAgeGuard | null;
  dogCards?: Record<string, {
    name: string;
    role: string;
    grade: 'Clean' | 'Usable' | 'Not clean' | 'Not rated yet';
    whatItIs: string;
    why: string;
    risks: string[];
    doseNote: string | null;
    opacityNote: string | null;
    flagNote: { text: string; sources: { label: string; url: string }[] } | null;
    sources: { label: string; url: string }[];
  }>;
};

function riskDotColor(level: RiskLevel): string {
  if (level === 'high') return VERDICT_COLORS.avoid;
  if (level === 'moderate' || level === 'limited') return VERDICT_COLORS.caution;
  return VERDICT_COLORS.clean;
}

function activeSafetyRisk(flag: ActiveSafetyFlag): RiskLevel {
  return flag.cappedAt === 'avoid' ? 'high' : 'moderate';
}

function inactiveSortRank(level: RiskLevel): number {
  if (level === 'high') return 0;
  if (level === 'limited') return 1;
  if (level === 'moderate') return 2;
  return 3;
}

function inactiveDotColor(level: RiskLevel): string {
  if (level === 'high') return '#c0392b';
  if (level === 'limited') return '#6d5614';
  if (level === 'moderate') return '#c4a035';
  return '#27ae60';
}

function sortedInactives(record: RatingRecord) {
  return [...record.inactiveIngredients].sort((a, b) => {
    const rank = inactiveSortRank(a.riskLevel) - inactiveSortRank(b.riskLevel);
    if (rank !== 0) return rank;
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  });
}

// Record-level cap only. Match an existing active by name when the flag
// cites one; otherwise the first active. Never invent a flag.
function flaggedActiveIndex(record: RatingRecord): number {
  if (!record.activeSafetyFlag || record.activeIngredients.length === 0) return -1;
  const haystack = `${record.activeSafetyFlag.description} ${record.activeSafetyFlag.source}`.toLowerCase();
  const match = record.activeIngredients.findIndex((active) =>
    haystack.includes(active.name.toLowerCase()),
  );
  return match >= 0 ? match : 0;
}

function Chevron({ open, size = 14 }: { open: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s', flexShrink: 0 }}
    >
      <path d="M6 9l6 6 6-6" stroke="#8a938e" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function hasTileImage(image?: ProductImage): image is ProductImage {
  return Boolean(image?.url);
}

function productPhotoUrl(image?: ProductImage): string {
  if (!image?.url) return '';
  if (image.brandMark || /-mark\.(png|jpe?g|webp)$/i.test(image.url)) return '';
  if (image.url.startsWith('data:image/svg')) return '';
  return image.url;
}

function ProductPhotoViewer({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const [scale, setScale] = useState(1);
  const pinch = useRef<{ distance: number; scale: number } | null>(null);

  useEffect(() => {
    window.history.pushState({ ...(window.history.state && typeof window.history.state === 'object' ? window.history.state : {}), kyrPhotoViewer: true }, '');
    let fromPop = false;
    const onPop = () => {
      fromPop = true;
      onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
      const state = window.history.state as { kyrPhotoViewer?: boolean } | null;
      if (!fromPop && state?.kyrPhotoViewer) window.history.back();
    };
  }, [onClose]);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Product photo"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 240,
        background: 'rgba(10, 16, 14, 0.92)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        boxSizing: 'border-box',
        touchAction: 'none',
      }}
    >
      <button type="button" aria-label="Close photo" onClick={onClose} style={{ position: 'absolute', top: 14, right: 14, width: 36, height: 36, borderRadius: '50%', border: 0, background: '#fff', color: '#1a2e27', fontSize: 22, lineHeight: 1, zIndex: 1 }}>×</button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={() => setScale((current) => (current === 1 ? 2 : 1))}
        onTouchStart={(event) => {
          if (event.touches.length === 2) {
            const [a, b] = [event.touches[0], event.touches[1]];
            pinch.current = { distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), scale };
          }
        }}
        onTouchMove={(event) => {
          if (event.touches.length !== 2 || !pinch.current) return;
          const [a, b] = [event.touches[0], event.touches[1]];
          const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
          const next = Math.min(4, Math.max(1, pinch.current.scale * (distance / pinch.current.distance)));
          setScale(next);
        }}
        onTouchEnd={() => { pinch.current = null; }}
        style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', transform: `scale(${scale})`, transformOrigin: 'center center' }}
      />
    </div>,
    document.body,
  );
}

function ProductThumb({
  productName,
  image,
}: {
  productName: string;
  image?: ProductImage;
}) {
  const [open, setOpen] = useState(false);
  const closeViewer = useCallback(() => setOpen(false), []);
  const photo = productPhotoUrl(image);
  const box = {
    background: '#fff',
    border: `1px solid ${HAIRLINE}`,
    borderRadius: 10,
    width: THUMB,
    height: THUMB,
    overflow: 'hidden' as const,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };

  return (
    <div style={{ position: 'relative', width: THUMB, height: THUMB, flexShrink: 0 }}>
      {hasTileImage(image) ? (
        <button
          type="button"
          onClick={() => { if (photo) setOpen(true); }}
          aria-label={photo ? `View ${productName} photo` : undefined}
          style={{ ...box, padding: 0, cursor: photo ? 'pointer' : 'default' }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.url}
            alt={productName}
            style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#fff', padding: image.brandMark ? 10 : 0, boxSizing: 'border-box' }}
          />
        </button>
      ) : (
        <div role="img" aria-label={`${productName} — image coming`} style={box}>
          <div style={{
            fontSize: '0.58rem',
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: '#9aa39d',
            textAlign: 'center',
            lineHeight: 1.3,
            padding: '0 6px',
          }}>
            Image coming
          </div>
        </div>
      )}
      {open && photo ? <ProductPhotoViewer src={photo} alt={productName} onClose={closeViewer} /> : null}
    </div>
  );
}

function ProductTile({
  productName,
  image,
  compact = false,
}: {
  productName: string;
  image?: ProductImage;
  compact?: boolean;
}) {
  if (hasTileImage(image)) {
    return (
      <div style={{
        background: '#fff',
        border: `1px solid ${HAIRLINE}`,
        borderRadius: compact ? 10 : 16,
        width: '100%',
        height: compact ? 132 : 240,
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image.url}
          alt={productName}
          style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#fff', padding: image.brandMark ? 10 : 0, boxSizing: 'border-box' }}
        />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={`${productName} — image coming`}
      style={{
        background: '#fff',
        border: `1px solid ${HAIRLINE}`,
        borderRadius: compact ? 12 : 16,
        width: '100%',
        minHeight: compact ? 132 : 240,
        height: compact ? 132 : 240,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: compact ? '0.7rem 0.65rem' : '1.15rem 1.25rem',
        boxSizing: 'border-box',
        boxShadow: compact ? 'none' : '0 8px 22px rgba(26, 46, 39, 0.05)',
        flexShrink: 0,
      }}
    >
      <div style={{
        fontSize: compact ? '0.62rem' : '0.72rem',
        fontWeight: 700,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: '#9aa39d',
        marginBottom: compact ? 8 : 12,
      }}>
        Image coming
      </div>
      <div style={{
        fontFamily: 'var(--font-playfair), Georgia, serif',
        fontSize: compact ? '0.92rem' : '1.35rem',
        fontWeight: 700,
        color: '#1a2e27',
        lineHeight: 1.25,
        letterSpacing: '-0.02em',
      }}>
        {productName}
      </div>
    </div>
  );
}

function WhyPanel({ why }: { why: IngredientWhy }) {
  return (
    <div style={{
      marginTop: 8,
      background: '#fff',
      border: `1px solid ${HAIRLINE}`,
      borderRadius: 12,
      padding: '0.75rem 0.85rem',
    }}>
      <div style={{ fontSize: '0.82rem', color: '#3a433e', lineHeight: 1.45 }}>
        {why.body}
      </div>
      {why.body === PENDING_DAILYMED_REVIEW && !why.sourceName && why.sourceHref == null && (
        <div style={{ fontSize: '0.76rem', color: '#6b756f', lineHeight: 1.4, marginTop: 6 }}>
          Source pending review
        </div>
      )}
      {why.sourceName && (
        <div style={{ marginTop: 8 }}>
          {why.sourceHref ? (
            <a
              href={why.sourceHref}
              target="_blank"
              rel="noreferrer"
              style={{ color: BRAND_GREEN, fontSize: '0.78rem', fontWeight: 600 }}
            >
              {why.sourceName}
            </a>
          ) : (
            <div style={{ color: '#3a433e', fontSize: '0.78rem', lineHeight: 1.4 }}>
              {why.sourceName}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function IngredientRow({
  name,
  riskLevel,
  unrated = false,
  role,
  onOpen,
}: {
  name: string;
  riskLevel: RiskLevel;
  unrated?: boolean;
  role?: string;
  onOpen: () => void;
}) {
  return (
    <div style={{
      borderBottom: `1px solid ${HAIRLINE}`,
      padding: '0.72rem 0',
    }}>
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        style={{
          display: 'block',
          width: '100%',
          textAlign: 'left',
          background: 'none',
          border: 'none',
          padding: 0,
          cursor: 'pointer',
          fontFamily: 'inherit',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: unrated ? '#6b756f' : inactiveDotColor(riskLevel),
            flexShrink: 0,
          }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontWeight: 700,
              fontSize: '0.9rem',
              color: '#1a2e27',
              lineHeight: 1.25,
            }}>
              {name}
            </div>
            <div style={{
              fontSize: '0.74rem',
              color: '#8a938e',
              marginTop: 3,
              lineHeight: 1.3,
            }}>
              {unrated ? 'Not rated yet' : (role || displayRole(name, riskLevel))}
            </div>
          </div>
          <GradePill grade={unrated ? 'Not rated yet' : shopperGrade(riskLevel)} />
          <span aria-hidden="true" style={{ color: '#8a938e', fontSize: '1.05rem', lineHeight: 1 }}>›</span>
        </div>
      </button>
    </div>
  );
}

const BRAND_EYEBROW = {
  fontSize: '0.7rem',
  fontWeight: 600,
  letterSpacing: '0.07em',
  textTransform: 'uppercase' as const,
  color: '#4a6b5d',
  marginBottom: 3,
};

function AlternativeCard({
  item,
  onOpen,
  peeking = false,
}: {
  item: MatchedCleanAlternative;
  onOpen?: (id: string) => void;
  peeking?: boolean;
}) {
  const alt = item.record;
  const title = stripLeadingBrand(alt.productName, alt.brand);
  const image = previewOverlayImage(alt) ?? alt.productImage;
  return (
    <button
      type="button"
      onClick={() => {
        noteTrend({
          kind: 'clean_alternative',
          productId: alt.id,
          brand: alt.brand,
          category: alt.category,
          activeName: alt.activeIngredients[0]?.name ?? '',
        });
        onOpen?.(alt.id);
      }}
      style={{
        flex: peeking ? '0 0 78%' : '1 1 auto',
        width: peeking ? undefined : '100%',
        scrollSnapAlign: peeking ? 'start' : undefined,
        background: '#fff',
        border: `1px solid ${CARD_BORDER}`,
        boxShadow: CARD_SHADOW,
        borderRadius: 14,
        padding: '0.9rem',
        textAlign: 'left',
        cursor: onOpen ? 'pointer' : 'default',
        fontFamily: 'inherit',
      }}
    >
      <ProductTile
        productName={title}
        image={image}
        compact
      />
      {alt.brand.trim() ? (
        <div style={{ ...BRAND_EYEBROW, marginTop: 10 }}>{alt.brand.trim()}</div>
      ) : null}
      {hasTileImage(image) ? (
        <div style={{
          fontWeight: 700,
          color: '#1a2e27',
          fontSize: '0.92rem',
          lineHeight: 1.25,
          marginTop: alt.brand.trim() ? 0 : 10,
        }}>
          {title}
        </div>
      ) : null}
      <div style={{ marginTop: 10 }}>
        <span style={{
          display: 'inline-block',
          fontSize: '0.72rem',
          fontWeight: 600,
          color: BRAND_GREEN,
          background: '#e7f3ec',
          borderRadius: 999,
          padding: '0.2rem 0.58rem',
          letterSpacing: '0.01em',
        }}>
          {VERDICT_LABELS[alt.verdict]}
        </span>
      </div>
      {alt.form && (
        <div style={{ fontSize: '0.72rem', color: '#8a938e', marginTop: 6 }}>
          Form: {alt.form}
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 8 }}>
        {alt.retailers.slice(0, 3).map((retailer) => (
          <span key={retailer} style={{
            fontSize: '0.68rem',
            padding: '3px 7px',
            border: `1px solid ${HAIRLINE}`,
            borderRadius: 6,
            color: '#3a433e',
          }}>
            {retailer}
          </span>
        ))}
      </div>
    </button>
  );
}

function HonestNote({ note }: { note: string }) {
  const [open, setOpen] = useState(false);

  return (
    <section style={{ margin: '0.65rem 0 0' }}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          width: '100%',
          background: '#ffffff',
          border: `1px solid ${CARD_BORDER}`,
          boxShadow: CARD_SHADOW,
          borderLeft: `6px solid ${BRAND_GREEN}`,
          borderRadius: 12,
          padding: '1.3rem 1.35rem',
          minHeight: 64,
          cursor: 'pointer',
          fontFamily: 'inherit',
          textAlign: 'left',
        }}
      >
        <span style={{
          flex: 1,
          fontSize: '0.8rem',
          fontWeight: 600,
          color: '#4a534e',
        }}>
          Honest note
        </span>
        <Chevron open={open} />
      </button>
      {open && (
        <p style={{
          margin: '0.45rem 0 0',
          padding: '1.25rem 1.35rem',
          background: '#ffffff',
          border: `1px solid ${CARD_BORDER}`,
          boxShadow: CARD_SHADOW,
          borderLeft: `6px solid ${BRAND_GREEN}`,
          borderRadius: 12,
          fontSize: '0.8rem',
          fontWeight: 500,
          color: '#4a534e',
          lineHeight: 1.5,
        }}>
          {note}
        </p>
      )}
    </section>
  );
}

function activeSafetyWhy(active: ActiveIngredient, flag: ActiveSafetyFlag): IngredientWhy {
  const why = ingredientWhy({
    name: active.name,
    riskLevel: activeSafetyRisk(flag),
    source: flag.source,
  });
  return {
    body: flag.description,
    sourceName: why.sourceName,
    sourceHref: why.sourceHref,
  };
}

function ActiveRow({
  active,
  safetyFlag,
  last = false,
}: {
  active: ActiveIngredient;
  safetyFlag?: ActiveSafetyFlag;
  last?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const riskLevel = safetyFlag ? activeSafetyRisk(safetyFlag) : null;

  const body = (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
          <div style={{
            fontWeight: 600,
            fontSize: '0.74rem',
            color: '#1a2e27',
            flex: 1,
            lineHeight: 1.3,
            overflowWrap: 'anywhere',
          }}>
            {active.name}
          </div>
          {riskLevel && (
            <span style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: riskDotColor(riskLevel),
              flexShrink: 0,
              marginTop: 4,
            }} />
          )}
          {safetyFlag && <Chevron open={open} size={12} />}
        </div>
        <div style={{
          fontSize: '0.68rem',
          color: '#8a938e',
          marginTop: 1,
          lineHeight: 1.3,
          overflowWrap: 'anywhere',
        }}>
          {active.strength}
        </div>
      </div>
    </div>
  );

  return (
    <div style={{
      padding: last ? '0.22rem 0 0' : '0.22rem 0 0.28rem',
    }}>
      {safetyFlag ? (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          style={{
            display: 'block',
            width: '100%',
            textAlign: 'left',
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
        >
          {body}
        </button>
      ) : body}
      {open && safetyFlag && <WhyPanel why={activeSafetyWhy(active, safetyFlag)} />}
    </div>
  );
}

function ActivesBlock({ record }: { record: RatingRecord }) {
  const actives = record.activeIngredients;
  const count = actives.length;
  const [open, setOpen] = useState(() => activesStartOpen());
  if (count === 0) return null;
  const flaggedIndex = flaggedActiveIndex(record);

  return (
    <section style={{ margin: '0.28rem 0 0' }}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={`Active ingredients, ${count}`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 3,
          width: 'auto',
          maxWidth: '100%',
          background: 'none',
          border: 'none',
          padding: '0.1rem 0',
          cursor: 'pointer',
          fontFamily: 'inherit',
          textAlign: 'left',
        }}
      >
        <span style={{
          fontSize: '0.7rem',
          fontWeight: 600,
          color: '#3a433e',
          lineHeight: 1.2,
          whiteSpace: 'nowrap',
        }}>
          Active ingredients · {count}
        </span>
        <Chevron open={open} size={12} />
      </button>
      {open && (
        <div>
          {actives.map((active, index) => (
            <ActiveRow
              key={`${active.name}-${active.strength}-${index}`}
              active={active}
              last={index === actives.length - 1}
              safetyFlag={index === flaggedIndex ? record.activeSafetyFlag : undefined}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function SizesRow({ packs }: { packs: RatingRecord[] }) {
  const [open, setOpen] = useState(false);
  if (packs.length < 2) return null;
  const count = packs.length;

  return (
    <div style={{ marginTop: 2 }}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label="Same formula in all counts"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 3,
          width: 'auto',
          maxWidth: '100%',
          background: 'none',
          border: 'none',
          padding: '0.1rem 0',
          cursor: 'pointer',
          fontFamily: 'inherit',
          textAlign: 'left',
        }}
      >
        <span style={{
          fontSize: '0.7rem',
          fontWeight: 600,
          color: '#3a433e',
          lineHeight: 1.2,
        }}>
          Same formula in all counts
        </span>
        <Chevron open={open} size={12} />
      </button>
      {open && (
        <div>
          {packs.map((pack) => (
            <div
              key={pack.id}
              style={{
                fontSize: '0.68rem',
                color: '#8a938e',
                lineHeight: 1.35,
                padding: '0.08rem 0',
              }}
            >
              {packSizeLine(pack)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function InactiveIngredientsLabel({ dogMode = false }: { dogMode?: boolean }) {
  return (
    <div style={{ margin: '0.85rem 0 0.15rem' }}>
      <div style={{
        fontSize: '0.78rem',
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.07em',
        color: BLUE_B,
        marginBottom: '0.35rem',
      }}>
        {dogMode ? 'Ingredients' : 'Inactive ingredients'}
      </div>
      <div style={{
        width: 28,
        height: 2,
        background: BLUE_B,
      }} />
    </div>
  );
}

const catalogSearchButton: CSSProperties = {
  width: '100%',
  minHeight: 52,
  marginTop: '1.25rem',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 10,
  background: '#1D4ED8',
  color: '#fff',
  border: 'none',
  borderRadius: 16,
  padding: '0.85rem 1rem',
  fontFamily: 'inherit',
  fontWeight: 750,
  fontSize: '1rem',
  lineHeight: 1.25,
  cursor: 'pointer',
};

function InstantGradeInfoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }}>
      <circle cx="12" cy="12" r="8.25" stroke="#1D4ED8" strokeWidth="1.8" />
      <path d="M12 11v5" stroke="#1D4ED8" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="12" cy="8" r="1" fill="#1D4ED8" />
    </svg>
  );
}

function CatalogSearchIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="6.2" stroke="#fff" strokeWidth="1.6" />
      <path d="M15.8 15.8L20 20" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function AlternativesBlock({
  record,
  catalog,
  findRecord,
  onOpenProduct,
  onRemember,
  instantGrade = false,
  onSearchCatalog,
}: {
  record: RatingRecord;
  catalog: RatingRecord[];
  findRecord: (id: string) => RatingRecord | undefined;
  onOpenProduct?: (id: string) => void;
  onRemember?: (record: RatingRecord) => void;
  instantGrade?: boolean;
  onSearchCatalog?: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const [resolved, setResolved] = useState<ReadonlyMap<string, RatingRecord | null>>(() => new Map());
  const storedKey = (record.cleanAlternatives ?? []).map((ref) => ref.productId).join('\n');

  useEffect(() => {
    let cancelled = false;
    const ids = storedKey.split('\n').filter(Boolean);
    for (const id of ids) {
      if (findRecord(id)) continue;
      fetchRatingById(id).then((result) => {
        if (cancelled) return;
        const row = result.ok ? result.record : null;
        if (row) onRemember?.(row);
        setResolved((current) => {
          if (current.has(id)) return current;
          const next = new Map(current);
          next.set(id, row);
          return next;
        });
      }).catch(() => {
        if (cancelled) return;
        setResolved((current) => {
          if (current.has(id)) return current;
          const next = new Map(current);
          next.set(id, null);
          return next;
        });
      });
    }
    return () => {
      cancelled = true;
    };
    // Resolve each stored id once per product. findRecord is read at start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record.id, storedKey]);

  const findStored = (id: string): RatingRecord | undefined | null => {
    const known = findRecord(id);
    if (known) return known;
    if (!resolved.has(id)) return undefined;
    return resolved.get(id) ?? null;
  };

  const stored = useMemo(
    () => storedProductAlternatives(record, findStored),
    // findStored closes over the latest findRecord and resolved map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [findRecord, record, resolved],
  );
  const matches = useMemo(() => {
    if (stored.pendingIds.length > 0) return orderShownAlternatives(stored.shown);
    const needed = stored.shown.length >= 5 ? 0 : 5 - stored.shown.length;
    const already = new Set(stored.shown.map((item) => item.record.id));
    const fallback = record.id.startsWith('dog:') ? [] : fallbackProductAlternatives(record, catalog, already, needed, instantGrade);
    return orderShownAlternatives([
      ...stored.shown,
      ...fallback,
    ]).slice(0, 5);
  }, [catalog, record, stored]);
  const waiting = stored.pendingIds.length > 0 && matches.length === 0;
  if (waiting) return null;
  if (record.verdict === 'clean' && matches.length === 0) return null;
  if (instantGrade && matches.length === 0 && onSearchCatalog) {
    return (
      <button type="button" onClick={onSearchCatalog} style={catalogSearchButton}>
        <CatalogSearchIcon />
        Looking for a cleaner option? Search our catalog
      </button>
    );
  }
  const count = matches.length;
  const header = count === 1 ? '1 clean alternative' : `${count} clean alternatives`;

  return (
    <section style={{ marginTop: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={{
            fontSize: '0.92rem',
            fontWeight: 700,
            color: '#27ae60',
            marginBottom: '0.3rem',
          }}>
            {header}
          </div>
          <div style={{ width: 28, height: 2, background: '#27ae60', marginBottom: instantGrade && record.category ? '0.35rem' : '0.65rem' }} />
          {instantGrade && record.category ? (
            <div style={{ fontSize: '0.74rem', fontWeight: 400, color: '#6b756f', lineHeight: 1.35 }}>
              {`Clean options in ${record.category}`}
            </div>
          ) : null}
        </div>
        {count > 0 && (
          <button
            type="button"
            onClick={() => setShowAll((value) => !value)}
            style={{
              background: 'none',
              border: 'none',
              color: BRAND_GREEN,
              fontWeight: 700,
              fontSize: '0.82rem',
              cursor: 'pointer',
              fontFamily: 'inherit',
              minHeight: 44,
              display: 'flex',
              alignItems: 'center',
              padding: '0 4px',
            }}
          >
            {showAll ? 'Hide' : 'See all →'}
          </button>
        )}
      </div>

      {count === 0 ? (
        <div style={{ fontSize: '0.92rem', color: '#3a433e', lineHeight: 1.5 }}>
          {NO_CLEANER_MATCH_COPY}
        </div>
      ) : showAll ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {matches.map((item) => (
            <AlternativeCard key={item.record.id} item={item} onOpen={onOpenProduct} />
          ))}
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            gap: 12,
            overflowX: 'auto',
            scrollSnapType: 'x mandatory',
            paddingBottom: 8,
            marginRight: -16,
            paddingRight: 16,
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {matches.map((item) => (
            <AlternativeCard key={item.record.id} item={item} onOpen={onOpenProduct} peeking />
          ))}
        </div>
      )}
    </section>
  );
}

function GoldStar({ filled }: { filled: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3.6l2.35 4.76 5.25.76-3.8 3.7.9 5.23L12 15.58 7.3 18.05l.9-5.23-3.8-3.7 5.25-.76L12 3.6z"
        fill={filled ? '#F5B301' : 'none'}
        stroke={filled ? undefined : '#F5B301'}
        strokeWidth={filled ? undefined : 1.9}
        strokeLinejoin="round"
      />
    </svg>
  );
}

function money(value: number): string {
  return `$${value.toFixed(2)}`;
}

function OnSaleStrip({ offer, onSee }: { offer: DealOffer; onSee: () => void }) {
  const percent = offer.offerType === 'percent';
  const label = offerLabel(offer.offerType, offer.offerText);
  return (
    <section style={{
      background: '#fff',
      border: `1px solid ${CARD_BORDER}`,
      borderRadius: 16,
      padding: '0.85rem 0.9rem',
    }}
    >
      <div style={{ fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.06em', color: '#8a6a12' }}>ON SALE NOW</div>
      <div style={{ marginTop: 6, fontSize: '0.95rem', fontWeight: 750, color: '#1a1a1a' }}>{offer.storeName}</div>
      {percent ? (
        <div style={{ marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
          {offer.salePrice != null ? <span style={{ fontSize: '1.15rem', fontWeight: 750 }}>{money(offer.salePrice)}</span> : null}
          {offer.regularPrice != null && offer.salePrice != null && offer.regularPrice > offer.salePrice ? (
            <span style={{ color: '#6b756f', textDecoration: 'line-through' }}>{money(offer.regularPrice)}</span>
          ) : null}
          {offer.pctOff >= 1 ? <span style={{ fontWeight: 700, color: '#1D4ED8' }}>{`${Math.round(offer.pctOff)}% off`}</span> : null}
        </div>
      ) : (
        <div style={{ marginTop: 6, fontWeight: 700, color: '#1a1a1a' }}>{label}</div>
      )}
      {offer.couponNote ? <div style={{ marginTop: 4, fontSize: '0.78rem', color: '#6b756f' }}>{offer.couponNote}</div> : null}
      <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
        <a
          href={offer.productUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 42,
            borderRadius: 12,
            background: '#1D4ED8',
            color: '#fff',
            fontWeight: 700,
            textDecoration: 'none',
            fontSize: '0.82rem',
          }}
        >
          View deal
        </a>
        <button
          type="button"
          onClick={onSee}
          style={{
            flex: 1,
            minHeight: 42,
            borderRadius: 12,
            border: `1.5px solid ${BRAND_GREEN}`,
            background: '#fff',
            color: BRAND_GREEN,
            fontWeight: 700,
            fontFamily: 'inherit',
            fontSize: '0.82rem',
            cursor: 'pointer',
          }}
        >
          See on Deal$
        </button>
      </div>
    </section>
  );
}

export default function PostScanProductScreen({
  record,
  catalog,
  findRecord,
  onOpenProduct,
  onRemember,
  onBack,
  saved: savedProp,
  onToggleSaved,
  onToast,
  onScanAnother,
  photoNote,
  omitAlternatives = false,
  onSearchCatalog,
  masterCapture,
  showDeals = false,
  onSeeDeal,
  dogMode = false,
  dogNotRated = false,
  dogDoseNote = null,
  dogMultiNote = null,
  dogCards,
  childGuard: childGuardProp = null,
}: Props) {
  const activeChildGuard = useChildAgeGuard();
  const childGuard = childGuardProp ?? activeChildGuard;
  const [savedLocal, setSavedLocal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [starBounce, setStarBounce] = useState(false);
  const [sale, setSale] = useState<DealOffer | null>(null);
  const [detailIngredient, setDetailIngredient] = useState<RatingRecord['inactiveIngredients'][number] | null>(null);
  const saved = savedProp ?? savedLocal;

  useEffect(() => {
    if (!showDeals) return undefined;
    let cancel = false;
    void loadBestDeal(record.id).then((offer) => {
      if (!cancel) setSale(offer);
    });
    return () => {
      cancel = true;
    };
  }, [record.id, showDeals]);

  const inactives = useMemo(() => sortedInactives(record), [record]);
  const sizePacks = useMemo(
    () => packsOnSearchTile(catalog, record.id),
    [catalog, record.id],
  );
  const label = dogNotRated ? 'Not rated yet' : VERDICT_LABELS[record.verdict];
  const color = dogNotRated ? '#6b756f' : VERDICT_COLORS[record.verdict];
  const typeColor = dogNotRated ? '#ffffff' : VERDICT_TYPE_COLORS[record.verdict];
  const subline = dogNotRated ? null : VERDICT_SUBLINES[record.verdict];
  const [gradeFlash, setGradeFlash] = useState<'on' | 'out' | 'off'>('on');
  const catalogFront = catalogHistoryFront(record);

  useEffect(() => {
    rememberPreviewViewedId(record.id, catalogFront);
  }, [record.id, catalogFront]);

  useEffect(() => {
    setGradeFlash('on');
    const hide = window.setTimeout(() => setGradeFlash('out'), 1000);
    const done = window.setTimeout(() => setGradeFlash('off'), 1180);
    return () => {
      window.clearTimeout(hide);
      window.clearTimeout(done);
    };
  }, [record.id]);

  useEffect(() => {
    if (savedProp != null) return;
    setSavedLocal(loadPreviewCabinetIds().includes(record.id));
  }, [record.id, savedProp]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function showToast(message: string) {
    if (onToast) onToast(message);
    else setToast(message);
  }

  function toggleSaved() {
    const next = onToggleSaved
      ? onToggleSaved(record.id)
      : togglePreviewCabinetId(record.id).saved;
    if (next === 'picker') return;
    setSavedLocal(next);
    setStarBounce(true);
    window.setTimeout(() => setStarBounce(false), 280);
    showToast(next ? 'Saved to your cabinet.' : 'Removed.');
  }

  const actions = (
    <div style={{ display: 'flex', gap: 8 }}>
      <button
        type="button"
        onClick={toggleSaved}
        aria-pressed={saved}
        style={{
          flex: 1,
          minWidth: 0,
          background: saved ? '#eef5ef' : '#fff',
          color: BRAND_GREEN,
          border: saved ? `1.5px solid ${BRAND_GREEN}` : `1px solid ${CARD_BORDER}`,
          borderRadius: 12,
          padding: '0.72rem 0.6rem',
          fontWeight: 700,
          fontSize: '0.82rem',
          fontFamily: 'inherit',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          transform: starBounce ? 'scale(1.03)' : 'scale(1)',
          transition: 'transform 0.18s ease',
        }}
      >
        <GoldStar filled={saved} />
        {saved ? 'In Cabinet' : 'Save to Cabinet'}
      </button>
      <button
        type="button"
        onClick={onScanAnother ?? onBack}
        style={{
          flex: 1,
          minWidth: 0,
          background: dogMode ? '#46627a' : BRAND_GREEN,
          color: '#fff',
          border: 'none',
          borderRadius: 12,
          padding: '0.72rem 0.6rem',
          fontWeight: 700,
          fontSize: '0.82rem',
          fontFamily: 'inherit',
          cursor: 'pointer',
        }}
      >
        Scan another
      </button>
    </div>
  );

  return (
    <div style={{
      background: CANVAS,
      flex: 1,
      height: '100%',
      minHeight: 0,
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      fontFamily: 'var(--font-inter), sans-serif',
    }}>
      {gradeFlash !== 'off' ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 40,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: color,
            color: typeColor,
            fontSize: '2.5rem',
            fontWeight: 800,
            letterSpacing: '-0.03em',
            lineHeight: 1,
            textAlign: 'center',
            padding: '1rem',
            opacity: gradeFlash === 'out' ? 0 : 1,
            transition: 'opacity 180ms ease',
          }}
        >
          {label}
        </div>
      ) : null}
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', WebkitOverflowScrolling: 'touch', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {!dogMode && labelAgeMismatch(childGuard, record.minAge) && childGuard?.age != null ? <ChildAgeAlert name={childGuard.name} age={childGuard.age} /> : null}
      {!dogMode && labelAgeUnknown(childGuard, record.minAge) && childGuard ? <ChildAgeUnknownNote name={childGuard.name} /> : null}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '44px 1fr 44px',
        alignItems: 'center',
        columnGap: 10,
        padding: subline ? '0.62rem 0.7rem 0.68rem' : '0.7rem 0.7rem',
        background: color,
        position: 'sticky',
        top: 0,
        zIndex: 6,
      }}>
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: 8,
              margin: -8,
              color: typeColor,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minWidth: 44,
              minHeight: 44,
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M15 6l-6 6 6 6" stroke={typeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        ) : (
          <div />
        )}
        <div style={{ textAlign: 'center', minWidth: 0 }}>
          <div style={{
            fontSize: '1.7rem',
            fontWeight: 800,
            color: typeColor,
            letterSpacing: '-0.03em',
            lineHeight: 1,
          }}>
            {label}
          </div>
          {subline && (
            <div style={{
              fontSize: '0.74rem',
              fontWeight: 500,
              color: typeColor,
              marginTop: 4,
            }}>
              {subline}
            </div>
          )}
        </div>
        <div aria-hidden="true" style={{ width: 44, height: 44, justifySelf: 'end' }} />
      </div>

      <div style={{ padding: '0.7rem 0.9rem 1.4rem', background: CANVAS, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{
          background: '#fff',
          border: `1px solid ${CARD_BORDER}`,
          borderRadius: 16,
          boxShadow: CARD_SHADOW,
          padding: '0.85rem',
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <ProductThumb
              productName={record.productName}
              image={instantGradeResultImage(record)}
            />
            <div style={{ flex: 1, minWidth: 0, paddingTop: 2 }}>
              {record.brand.trim() ? (
                <div style={BRAND_EYEBROW}>{record.brand.trim()}</div>
              ) : null}
              <h1 style={{
                fontFamily: 'var(--font-playfair), Georgia, serif',
                fontSize: '1.05rem',
                fontWeight: 700,
                color: '#1a2e27',
                lineHeight: 1.25,
                letterSpacing: '-0.02em',
                margin: 0,
              }}>
                {stripLeadingBrand(record.productName, record.brand)}
              </h1>
              {dogMode && record.sizeOrCount ? (
                <div style={{ marginTop: 4, fontSize: '0.78rem', color: '#5c6660', lineHeight: 1.3 }}>{record.sizeOrCount}</div>
              ) : null}
              <ActivesBlock key={`actives-${record.id}`} record={record} />
              <SizesRow packs={sizePacks} />
            </div>
          </div>
        </div>

        {actions}

        {photoNote ? (
          <p style={{
            margin: 0,
            fontSize: '0.75rem',
            lineHeight: 1.45,
            color: '#6b756f',
          }}>
            {photoNote}
          </p>
        ) : null}
        {record.recordStatus === 'provisional-pending-review' ? (
          <p style={{
            margin: 0,
            fontSize: '0.75rem',
            lineHeight: 1.45,
            color: '#6b756f',
          }}>
            This grade is from these photos and is pending verification.
          </p>
        ) : null}

        {dogDoseNote ? (
          <p style={{ margin: 0, fontSize: '0.82rem', lineHeight: 1.45, color: '#1a2e27' }}>{dogDoseNote}</p>
        ) : null}
        {dogMultiNote ? (
          <p style={{ margin: 0, fontSize: '0.78rem', lineHeight: 1.45, color: '#5b6f7e' }}>{dogMultiNote}</p>
        ) : null}
        {!dogMode && record.honestNote && (
          <HonestNote key={record.id} note={record.honestNote} />
        )}

        {inactives.length > 0 ? <div
          key={`inactives-${record.id}`}
          style={{
            background: '#fff',
            border: `1px solid ${CARD_BORDER}`,
            borderRadius: 16,
            boxShadow: CARD_SHADOW,
            padding: photoNote ? '0.35rem 0.85rem 0.75rem' : '0.35rem 0.85rem 0.5rem',
          }}
        >
          <InactiveIngredientsLabel dogMode={dogMode} />
          {inactives.map((ingredient, index) => (
            <IngredientRow
              key={`${ingredient.name}-${index}`}
              name={ingredient.name}
              riskLevel={ingredient.riskLevel}
              unrated={dogMode && ingredient.source === 'Not rated yet'}
              role={dogMode ? dogCards?.[ingredient.name]?.role : undefined}
              onOpen={() => setDetailIngredient(ingredient)}
            />
          ))}
          {photoNote ? (
            <div style={{
              margin: '0.65rem 0 0.1rem',
              padding: '0.55rem 0.7rem',
              borderRadius: 12,
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              color: '#1e3a8a',
              fontSize: '0.78rem',
              fontWeight: 500,
              lineHeight: 1.35,
            }}>
              <InstantGradeInfoIcon />
              <span>Instant grade based only on the ingredients visible in your photos. If any were cut off, the grade may differ.</span>
            </div>
          ) : null}
        </div> : null}

        {showDeals && sale && !dogMode ? <OnSaleStrip offer={sale} onSee={() => onSeeDeal?.(record.id)} /> : null}

        {!dogNotRated && !omitAlternatives && (record.verdict !== 'clean' || (record.cleanAlternatives?.length ?? 0) > 0) && (
          <AlternativesBlock
            record={record}
            catalog={catalog}
            findRecord={findRecord}
            onOpenProduct={onOpenProduct}
            onRemember={onRemember}
            instantGrade={Boolean(photoNote)}
            onSearchCatalog={onSearchCatalog}
          />
        )}

        {masterCapture ? <InstantGradeMasterPublish capture={masterCapture} /> : null}
      </div>
      </div>

      {detailIngredient ? (
        <IngredientDetailSheet
          ingredient={detailIngredient}
          form={record.form}
          dogCard={dogCards?.[detailIngredient.name] ?? null}
          dogMode={dogMode}
          onClose={() => setDetailIngredient(null)}
        />
      ) : null}

      {toast && (
        <div style={{
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: 16,
          zIndex: 7,
          background: BRAND_GREEN,
          color: '#fff',
          textAlign: 'center',
          padding: '0.65rem 0.9rem',
          borderRadius: 10,
          fontSize: '0.82rem',
          fontWeight: 600,
        }}>
          {toast}
        </div>
      )}
    </div>
  );
}
