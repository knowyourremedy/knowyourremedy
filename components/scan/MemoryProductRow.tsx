'use client';

import {
  VERDICT_COLORS,
  VERDICT_LABELS,
} from '@/lib/clean-picks/verdictLabels';
import type { ProductImage, RatingRecord } from '@/lib/ratingRecord';
import { previewOverlayImage } from '@/lib/scan-preview/previewClient';
import { stripLeadingBrand } from '@/lib/scan/displayName';
import HistoryCheckbox from './HistoryCheckbox';
import { ChildAgePill, useChildAgeGuard } from '@/components/account/ChildAgeNotice';
import { labelAgeMismatch } from '@/lib/account/childAge';

const BRAND_GREEN = '#2d4a3e';
const HAIRLINE = '#dad2c3';
const CARD_SHADOW = '0 2px 8px rgba(26,46,39,0.065)';
const THUMB = 52;

function rowImage(record: RatingRecord): ProductImage | undefined {
  return previewOverlayImage(record) ?? record.productImage;
}

function MemoryThumb({
  productName,
  image,
}: {
  productName: string;
  image?: ProductImage;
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
    flexShrink: 0,
  };

  if (image?.url) {
    return (
      <div style={box}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image.url}
          alt={productName}
          style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#fff', padding: image.brandMark ? 6 : 0, boxSizing: 'border-box' }}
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

export default function MemoryProductRow({
  record,
  onOpen,
  onUnsave,
  onToggleSaved,
  selecting = false,
  selected = false,
  onSelect,
  saved = false,
  lines,
  front,
}: {
  record: RatingRecord;
  onOpen: () => void;
  onUnsave?: () => void;
  onToggleSaved?: () => void;
  selecting?: boolean;
  selected?: boolean;
  onSelect?: () => void;
  saved?: boolean;
  lines?: { title: string; detail: string };
  front?: string;
}) {
  const notRated = record.honestNote === 'Not rated yet';
  const color = notRated ? '#6b756f' : VERDICT_COLORS[record.verdict];
  const childGuard = useChildAgeGuard();

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      width: '100%',
      minHeight: 76,
      boxSizing: 'border-box',
      background: selected ? '#f3f7f4' : '#fff',
      border: `1px solid ${selected ? '#c9d9cf' : HAIRLINE}`,
      boxShadow: CARD_SHADOW,
      borderRadius: 14,
      padding: '0.7rem 0.7rem 0.7rem 0.8rem',
    }}>
      <button
        type="button"
        onClick={() => {
          if (selecting && onSelect) onSelect();
          else onOpen();
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flex: 1,
          minWidth: 0,
          background: 'none',
          border: 'none',
          padding: 0,
          textAlign: 'left',
          cursor: 'pointer',
          fontFamily: 'inherit',
        }}
      >
        {front ? (
          <div style={{
            background: '#fff',
            border: `1px solid ${HAIRLINE}`,
            borderRadius: 10,
            width: THUMB,
            height: THUMB,
            overflow: 'hidden',
            flexShrink: 0,
          }}>
            <img src={front} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
        ) : (
          <MemoryThumb productName={record.productName} image={rowImage(record)} />
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontSize: '0.92rem',
            fontWeight: 700,
            color: '#1a2e27',
            lineHeight: 1.25,
            letterSpacing: '-0.01em',
          }}>
            {lines?.title || stripLeadingBrand(record.productName, record.brand)}
          </div>
          <div style={{
            fontSize: '0.76rem',
            color: '#6b756f',
            marginTop: 3,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}>
            {lines?.detail || record.brand}
          </div>
        </div>
        <span style={{
          flexShrink: 0,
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
        {childGuard?.age != null && labelAgeMismatch(childGuard, record.minAge) ? <ChildAgePill age={childGuard.age} /> : null}
      </button>
      {selecting && onSelect ? <HistoryCheckbox checked={selected} onToggle={onSelect} /> : null}
      {onToggleSaved && !selecting && (
        <button
          type="button"
          aria-label={saved ? 'Remove from Cabinet' : 'Save to Cabinet'}
          aria-pressed={saved}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onToggleSaved();
          }}
          style={{
            flexShrink: 0,
            width: 36,
            height: 36,
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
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
      )}
      {onUnsave && (
        <button
          type="button"
          aria-label="Remove from cabinet"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onUnsave();
          }}
          style={{
            flexShrink: 0,
            width: 36,
            height: 36,
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 3.6l2.35 4.76 5.25.76-3.8 3.7.9 5.23L12 15.58 7.3 18.05l.9-5.23-3.8-3.7 5.25-.76L12 3.6z"
              fill={BRAND_GREEN}
              stroke={BRAND_GREEN}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
    </div>
  );
}
