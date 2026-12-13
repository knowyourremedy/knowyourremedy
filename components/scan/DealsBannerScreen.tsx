'use client';

import { useId } from 'react';

const GREEN = '#2d4a3e';
const SAGE = '#a9cfa9';
const BLUE = '#1D4ED8';
const INK = '#2d4a3e';
const MUTED = '#5d675f';

const CATEGORIES = [
  'Vitamins',
  'Herbs',
  'Pain & Fever',
  'Digestive',
  'Cold & Flu',
  'Allergies',
  'Sleep',
  'Prenatal',
  'Immune Support',
  'First Aid',
  'Eye & Ear',
] as const;

const PERKS = [
  {
    title: 'Only Clean-Graded Deals',
    body: "Every featured product already passes Know Your Remedy's ingredient standard.",
    icon: 'check',
  },
  {
    title: 'Brand & Store Sales',
    body: 'Direct links to active discounts from brands and retailers you already shop.',
    icon: 'tag',
  },
  {
    title: 'Ratings Stay 100% Independent',
    body: 'Deals never influence our grades — every offer links right back to its KYR card.',
    icon: 'shield',
  },
] as const;

function PerkIcon({ kind }: { kind: 'check' | 'tag' | 'shield' }) {
  const stroke = GREEN;
  if (kind === 'check') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6 12.5l4 4 8-9" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === 'tag') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M10.2 4.8h6.2a1.4 1.4 0 0 1 1.4 1.4v6.2a1.6 1.6 0 0 1-.5 1.1l-7.2 7.2a1.6 1.6 0 0 1-2.3 0l-5.3-5.3a1.6 1.6 0 0 1 0-2.3l7.2-7.2a1.6 1.6 0 0 1 1.1-.5z" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="15.2" cy="8.2" r="1.15" fill={stroke} />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3.6l6.4 2.4v5.1c0 3.7-2.6 6.6-6.4 8.3-3.8-1.7-6.4-4.6-6.4-8.3V6z" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

function TrafficCone() {
  const clipId = useId().replace(/:/g, '');
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M9 0.6 15.2 14.2H2.8Z" fill="#f97316" />
      <clipPath id={clipId}>
        <path d="M9 0.6 15.2 14.2H2.8Z" />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <rect x="1" y="6.1" width="16" height="2.1" fill="#fff" />
        <rect x="1" y="9.7" width="16" height="2.2" fill="#fff" />
      </g>
      <rect x="3.4" y="14.3" width="11.2" height="2.4" rx="0.5" fill="#9a3412" />
    </svg>
  );
}

export default function DealsBannerScreen({ onOpenSearch }: { onOpenSearch: () => void }) {
  return (
    <div style={{
      boxSizing: 'border-box',
      minHeight: '100%',
      padding: '1rem 1rem 1.35rem',
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
    }}>
      <section style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 20,
        padding: '1.15rem 1.05rem 1.25rem',
        background: `linear-gradient(160deg, ${GREEN} 0%, #233c32 100%)`,
        color: '#eef5ef',
      }}>
        <span aria-hidden="true" style={{
          position: 'absolute',
          right: -6,
          bottom: -28,
          fontFamily: 'var(--font-playfair), Georgia, serif',
          fontWeight: 700,
          fontSize: '7.5rem',
          lineHeight: 1,
          color: 'rgba(255,255,255,0.08)',
          pointerEvents: 'none',
          userSelect: 'none',
        }}>$</span>
        <div style={{
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          background: '#fff4e5',
          border: '2px solid #f97316',
          color: '#9a3412',
          borderRadius: 999,
          padding: '4px 10px 4px 8px',
          fontWeight: 800,
          fontSize: '0.68rem',
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
        }}>
          <TrafficCone />
          Under Construction
        </div>
        <h1 style={{
          position: 'relative',
          margin: '0.85rem 0 0',
          fontFamily: 'var(--font-playfair), Georgia, serif',
          fontWeight: 700,
          fontSize: '1.85rem',
          lineHeight: 1.12,
          letterSpacing: '-0.02em',
        }}>
          Clean Deal$ Are
          <br />
          <span style={{ color: SAGE }}>Dropping Soon.</span>
        </h1>
        <p style={{
          position: 'relative',
          margin: '0.75rem 0 0',
          maxWidth: '34rem',
          fontSize: '0.92rem',
          lineHeight: 1.45,
          color: 'rgba(238, 245, 239, 0.9)',
        }}>
          We&apos;re building your Deal$ hub for vetted Clean vitamins, herbs, and OTC remedies currently on sale.
        </p>
      </section>

      <section style={cardStyle}>
        <div style={kickerStyle}>What&apos;s coming here</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 12 }}>
          {PERKS.map((perk) => (
            <div key={perk.title} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: '#e7f3e4',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flex: '0 0 36px',
              }}>
                <PerkIcon kind={perk.icon} />
              </span>
              <span>
                <span style={{ display: 'block', fontWeight: 700, color: INK, fontSize: '0.92rem', lineHeight: 1.3 }}>{perk.title}</span>
                <span style={{ display: 'block', marginTop: 2, color: MUTED, fontSize: '0.84rem', lineHeight: 1.4 }}>{perk.body}</span>
              </span>
            </div>
          ))}
        </div>
      </section>

      <section style={cardStyle}>
        <div style={kickerStyle}>Categories we&apos;ll feature</div>
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          marginTop: 12,
        }}>
          {CATEGORIES.map((name) => (
            <span key={name} style={{
              flex: '1 1 22%',
              boxSizing: 'border-box',
              textAlign: 'center',
              background: '#f7f3ec',
              color: INK,
              borderRadius: 999,
              padding: '8px 8px',
              fontSize: '0.74rem',
              fontWeight: 650,
              lineHeight: 1.25,
            }}>{name}</span>
          ))}
        </div>
      </section>

      <button
        type="button"
        onClick={onOpenSearch}
        style={{
          width: '100%',
          border: 'none',
          borderRadius: 14,
          background: BLUE,
          color: '#fff',
          fontFamily: 'inherit',
          fontWeight: 700,
          fontSize: '0.98rem',
          padding: '0.9rem 1rem',
          cursor: 'pointer',
          minHeight: 48,
        }}
      >
        Browse Clean Products in Search →
      </button>
    </div>
  );
}

const cardStyle = {
  background: '#faf7f2',
  border: '1px solid #e4dccf',
  borderRadius: 18,
  padding: '0.95rem 1rem 1.05rem',
} as const;

const kickerStyle = {
  fontSize: '0.7rem',
  fontWeight: 800,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: '#6b756f',
} as const;
