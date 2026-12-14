'use client';

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  VERDICT_COLORS,
  VERDICT_LABELS,
  VERDICT_SUBLINES,
  VERDICT_TYPE_COLORS,
} from '@/lib/clean-picks/verdictLabels';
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
  restingTypeLine,
  storedProductAlternatives,
  togglePreviewCabinetId,
  type IngredientWhy,
  type MatchedCleanAlternative,
} from '@/lib/scan-preview/previewClient';
import { packSizeLine, packsOnSearchTile } from '@/lib/scan-preview/searchTileCollapse';
import { stripLeadingBrand } from '@/lib/scan/displayName';
import { catalogHistoryFront } from '@/lib/scan/catalogFrontPhoto';
import { activesStartOpen, defaultOpenInactiveGroups, postScanInactiveBuckets, type InactiveGroupKind } from '@/lib/scan/productResult';
import InstantGradeMasterPublish, { type InstantGradeMasterCapture } from './InstantGradeMasterPublish';

const BRAND_GREEN = '#2d4a3e';
const BLUE_B = '#4a6781';
const CANVAS = '#f1ece2';
const CARD_BORDER = '#dad2c3';
const CARD_SHADOW = '0 2px 8px rgba(26,46,39,0.065)';
const HAIRLINE = '#ece7de';
const THUMB = 88;
const PHOTO_REVIEW_TOAST = 'Photo review coming soon.';

type Props = {
  record: RatingRecord;
  catalog: RatingRecord[];
  findRecord: (id: string) => RatingRecord | undefined;
  onOpenProduct?: (id: string) => void;
  onRemember?: (record: RatingRecord) => void;
  onBack?: () => void;
  saved?: boolean;
  onToggleSaved?: (id: string) => boolean;
  onToast?: (message: string) => void;
  onScanAnother?: () => void;
  photoNote?: string;
  omitAlternatives?: boolean;
  onSearchCatalog?: () => void;
  masterCapture?: InstantGradeMasterCapture;
  showDeals?: boolean;
  onSeeDeal?: (productId: string) => void;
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
  if (level === 'moderate' || level === 'limited') return 1;
  return 2;
}

function sortedInactives(record: RatingRecord) {
  return record.inactiveIngredients
    .map((ingredient, index) => ({ ingredient, index }))
    .sort((a, b) => {
      const rank = inactiveSortRank(a.ingredient.riskLevel) - inactiveSortRank(b.ingredient.riskLevel);
      return rank !== 0 ? rank : a.index - b.index;
    })
    .map(({ ingredient }) => ingredient);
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

function ProductThumb({
  productName,
  image,
  onAddPhoto,
}: {
  productName: string;
  image?: ProductImage;
  onAddPhoto?: () => void;
}) {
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
        <div style={box}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.url}
            alt={productName}
            style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#fff' }}
          />
        </div>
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
      {onAddPhoto && (
        <button
          type="button"
          onClick={onAddPhoto}
          aria-label="Add a photo"
          style={{
            position: 'absolute',
            right: 6,
            bottom: 6,
            width: 26,
            height: 26,
            borderRadius: '50%',
            background: '#fff',
            border: `1px solid ${HAIRLINE}`,
            boxShadow: '0 2px 6px rgba(26, 46, 39, 0.08)',
            color: BRAND_GREEN,
            fontSize: '1rem',
            fontWeight: 600,
            lineHeight: 1,
            padding: 0,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'inherit',
          }}
        >
          ＋
        </button>
      )}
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
          style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#fff' }}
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
  typeLine,
  why,
}: {
  name: string;
  riskLevel: RiskLevel;
  typeLine: string;
  why: IngredientWhy;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div style={{
      borderBottom: `1px solid ${HAIRLINE}`,
      padding: '0.72rem 0',
    }}>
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
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <span style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: riskDotColor(riskLevel),
            flexShrink: 0,
            marginTop: 6,
          }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{
                fontWeight: 700,
                fontSize: '0.9rem',
                color: '#1a2e27',
                flex: 1,
                lineHeight: 1.25,
              }}>
                {name}
              </div>
              <Chevron open={open} />
            </div>
            <div style={{
              fontSize: '0.74rem',
              color: '#8a938e',
              marginTop: 3,
              lineHeight: 1.3,
            }}>
              {typeLine}
            </div>
          </div>
        </div>
      </button>
      {open && <WhyPanel why={why} />}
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

const INACTIVE_ROW_TINT: Record<InactiveGroupKind, { background: string; edge: string }> = {
  high: { background: 'rgba(220, 38, 38, 0.055)', edge: 'rgba(220, 38, 38, 0.45)' },
  limited: { background: 'rgba(217, 155, 22, 0.065)', edge: 'rgba(217, 155, 22, 0.5)' },
  cleared: { background: 'rgba(22, 163, 74, 0.055)', edge: 'rgba(22, 163, 74, 0.42)' },
};

function InactiveColorGroup({
  label,
  color,
  kind,
  ingredients,
  defaultOpen = false,
}: {
  label: string;
  color: string;
  kind: InactiveGroupKind;
  ingredients: ReturnType<typeof sortedInactives>;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const tint = INACTIVE_ROW_TINT[kind];
  if (ingredients.length === 0) return null;
  return (
    <div style={{ borderBottom: `1px solid ${HAIRLINE}` }}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          width: '100%',
          textAlign: 'left',
          background: '#fff',
          border: 'none',
          padding: '0.72rem 0',
          cursor: 'pointer',
          fontFamily: 'inherit',
        }}
      >
        <span style={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: color,
          flexShrink: 0,
        }} />
        <span style={{
          fontWeight: 700,
          fontSize: '0.9rem',
          color: '#1a2e27',
          lineHeight: 1.25,
        }}>
          {label}
        </span>
        <span style={{
          fontSize: '0.84rem',
          fontWeight: 700,
          color: '#5a635e',
        }}>
          {ingredients.length}
        </span>
        <span style={{ marginLeft: 'auto' }}>
          <Chevron open={open} />
        </span>
      </button>
      {open ? (
        <div style={{
          background: tint.background,
          borderLeft: `3px solid ${tint.edge}`,
          borderRadius: '0 10px 10px 0',
          margin: '0 0 0.4rem',
          padding: '0.1rem 0.2rem 0.1rem 0.55rem',
        }}>
          {ingredients.map((ingredient, index) => (
            <IngredientRow
              key={`${ingredient.name}-${index}`}
              name={ingredient.name}
              riskLevel={ingredient.riskLevel}
              typeLine={restingTypeLine(ingredient)}
              why={ingredientWhy(ingredient)}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function InactiveIngredientsLabel() {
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
        Inactive ingredients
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
    return orderShownAlternatives([
      ...stored.shown,
      ...fallbackProductAlternatives(record, catalog, already, needed, instantGrade),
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

function GoldStar() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.6l2.35 4.76 5.25.76-3.8 3.7.9 5.23L12 15.58 7.3 18.05l.9-5.23-3.8-3.7 5.25-.76L12 3.6z" fill="#F5B301" />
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
}: Props) {
  const [savedLocal, setSavedLocal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [starBounce, setStarBounce] = useState(false);
  const [sale, setSale] = useState<DealOffer | null>(null);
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
  const label = VERDICT_LABELS[record.verdict];
  const color = VERDICT_COLORS[record.verdict];
  const typeColor = VERDICT_TYPE_COLORS[record.verdict];
  const subline = VERDICT_SUBLINES[record.verdict];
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
    setSavedLocal(next);
    setStarBounce(true);
    window.setTimeout(() => setStarBounce(false), 280);
    showToast(next ? 'Saved to your cabinet.' : 'Removed.');
  }

  const buckets = postScanInactiveBuckets(inactives);
  const highInactives = buckets.high;
  const limitedInactives = buckets.limited;
  const clearedInactives = buckets.cleared;
  const openInactiveGroups = defaultOpenInactiveGroups({
    high: highInactives.length,
    limited: limitedInactives.length,
    cleared: clearedInactives.length,
  });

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
        <GoldStar />
        {saved ? 'Saved' : 'Save to Cabinet'}
      </button>
      <button
        type="button"
        onClick={onScanAnother ?? onBack}
        style={{
          flex: 1,
          minWidth: 0,
          background: BRAND_GREEN,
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
              onAddPhoto={() => showToast(PHOTO_REVIEW_TOAST)}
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

        {record.honestNote && (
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
          <InactiveIngredientsLabel />
          <InactiveColorGroup
            key={`${record.id}-high`}
            label="high risk"
            kind="high"
            color={riskDotColor('high')}
            ingredients={highInactives}
            defaultOpen={openInactiveGroups.includes('high')}
          />
          <InactiveColorGroup
            key={`${record.id}-limited`}
            label="limited"
            kind="limited"
            color={riskDotColor('limited')}
            ingredients={limitedInactives}
            defaultOpen={openInactiveGroups.includes('limited')}
          />
          <InactiveColorGroup
            key={`${record.id}-cleared`}
            label="cleared"
            kind="cleared"
            color={riskDotColor('cleared')}
            ingredients={clearedInactives}
            defaultOpen={openInactiveGroups.includes('cleared')}
          />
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

        {showDeals && sale ? <OnSaleStrip offer={sale} onSee={() => onSeeDeal?.(record.id)} /> : null}

        {!omitAlternatives && (record.verdict !== 'clean' || (record.cleanAlternatives?.length ?? 0) > 0) && (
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
