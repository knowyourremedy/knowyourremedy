'use client';

import type { CSSProperties } from 'react';
import {
  cabinetBrandLabel,
  cabinetProductTitle,
  type ContainerShape,
} from '@/lib/scan/cabinetShelves';

const LABEL_NAME: CSSProperties = {
  color: '#1a2e27',
  fontSize: '0.62rem',
  fontWeight: 700,
  lineHeight: 1.2,
  textAlign: 'center',
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
  padding: '0.18rem 0.28rem 0.32rem',
  minHeight: '1.7rem',
};

function LabelCard({ band, brand, title }: { band: string; brand: string; title: string }) {
  const bandText = cabinetBrandLabel(brand) || title.split(' ')[0] || 'Saved';
  return (
    <div style={{
      margin: '7px 5px 8px',
      background: '#fffaf3',
      borderRadius: 4,
      overflow: 'hidden',
      boxShadow: '0 1px 2px rgba(48, 32, 16, 0.16)',
    }}>
      <div style={{
        background: band,
        color: '#fff',
        fontSize: '0.62rem',
        fontWeight: 800,
        letterSpacing: '0.01em',
        lineHeight: 1.15,
        textAlign: 'center',
        padding: '0.22rem 0.2rem',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}>
        {bandText}
      </div>
      <div style={LABEL_NAME}>{title}</div>
    </div>
  );
}

function Bottle({ band, brand, title, amber }: { band: string; brand: string; title: string; amber: boolean }) {
  return (
    <div style={{ width: 68, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{
        width: 30,
        height: 13,
        borderRadius: '4px 4px 2px 2px',
        background: amber
          ? 'repeating-linear-gradient(180deg, #3a342e 0 2px, #2a2622 2px 4px)'
          : 'repeating-linear-gradient(180deg, #f7f4ee 0 2px, #d9d3c7 2px 3px, #f3efe7 3px 5px)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.7), 0 1px 1px rgba(48,32,16,0.18)',
      }} />
      <div style={{ width: 20, height: 5, background: amber ? '#5c4632' : '#efeae2' }} />
      <div style={{
        width: 64,
        height: 84,
        borderRadius: '8px 8px 12px 12px',
        background: amber
          ? 'linear-gradient(90deg, #8a4e16 0%, #e0a04a 38%, #f2c27a 50%, #c47a2a 72%, #8a4e16 100%)'
          : 'linear-gradient(90deg, #e7e1d6 0%, #fff 42%, #f7f4ee 58%, #ddd6cb 100%)',
        boxShadow: 'inset -6px 0 8px rgba(70,42,18,0.08), inset 5px 0 8px rgba(255,255,255,0.35), 0 8px 10px rgba(70,42,18,0.12)',
        overflow: 'hidden',
      }}>
        <LabelCard band={band} brand={brand} title={title} />
      </div>
    </div>
  );
}

function Dropper({ band, brand, title }: { band: string; brand: string; title: string }) {
  return (
    <div style={{ width: 62, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{
        width: 16,
        height: 16,
        borderRadius: '9px 9px 5px 5px',
        background: 'linear-gradient(90deg, #2b2b2b, #4a4a4a 45%, #1a1a1a)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25)',
      }} />
      <div style={{ width: 5, height: 10, background: 'linear-gradient(90deg, #3a3a3a, #111)' }} />
      <div style={{
        width: 48,
        height: 76,
        borderRadius: '6px 6px 18px 18px',
        background: 'linear-gradient(90deg, #7a3e10 0%, #d4893a 36%, #f0c27a 50%, #c56b22 74%, #7a3e10 100%)',
        boxShadow: 'inset -5px 0 8px rgba(70,30,8,0.18), inset 4px 0 8px rgba(255,220,170,0.28), 0 8px 10px rgba(70,42,18,0.12)',
        overflow: 'hidden',
      }}>
        <LabelCard band={band} brand={brand} title={title} />
      </div>
    </div>
  );
}

function Jar({ band, brand, title }: { band: string; brand: string; title: string }) {
  return (
    <div style={{ width: 76, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{
        width: 70,
        height: 11,
        borderRadius: '6px 6px 2px 2px',
        background: 'linear-gradient(180deg, #fff, #e6e0d6)',
        boxShadow: 'inset 0 1px 0 #fff, 0 1px 1px rgba(48,32,16,0.15)',
      }} />
      <div style={{
        width: 74,
        height: 70,
        borderRadius: '4px 4px 14px 14px',
        background: 'linear-gradient(90deg, #e4ddd2 0%, #fff 40%, #f6f2eb 62%, #d9d2c6 100%)',
        boxShadow: 'inset -7px 0 8px rgba(70,42,18,0.08), 0 8px 10px rgba(70,42,18,0.12)',
        overflow: 'hidden',
      }}>
        <LabelCard band={band} brand={brand} title={title} />
      </div>
    </div>
  );
}

function Box({ band, brand, title }: { band: string; brand: string; title: string }) {
  return (
    <div style={{ width: 66, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{
        width: 62,
        height: 8,
        background: 'linear-gradient(180deg, #f3efe7, #d9d0c3)',
        borderRadius: '2px 2px 0 0',
      }} />
      <div style={{
        width: 62,
        height: 86,
        borderRadius: '0 0 3px 3px',
        background: 'linear-gradient(90deg, #e5ddd1 0%, #fff 18%, #f7f3ec 78%, #d4cbbd 100%)',
        boxShadow: 'inset -7px 0 0 rgba(90,70,48,0.08), 0 8px 10px rgba(70,42,18,0.12)',
        overflow: 'hidden',
      }}>
        <LabelCard band={band} brand={brand} title={title} />
      </div>
    </div>
  );
}

export default function CabinetContainer({
  shape,
  band,
  brand,
  productName,
  form,
  onOpen,
  label,
}: {
  shape: ContainerShape;
  band: string;
  brand: string;
  productName: string;
  form?: string;
  onOpen: () => void;
  label: string;
}) {
  const title = cabinetProductTitle({ productName, brand, form });
  const amber = shape === 'bottle' && /\bvitamin\s*d\b/i.test(`${brand} ${productName}`);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      style={{
        width: 90,
        flexShrink: 0,
        scrollSnapAlign: 'start',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 0,
        padding: 0,
        border: 'none',
        background: 'transparent',
        cursor: 'pointer',
        fontFamily: 'inherit',
      }}
    >
      {shape === 'dropper' ? <Dropper band={band} brand={brand} title={title} /> : null}
      {shape === 'jar' ? <Jar band={band} brand={brand} title={title} /> : null}
      {shape === 'box' ? <Box band={band} brand={brand} title={title} /> : null}
      {shape === 'bottle' ? <Bottle band={band} brand={brand} title={title} amber={amber} /> : null}
      <div aria-hidden="true" style={{
        width: '62%',
        height: 7,
        marginTop: -2,
        borderRadius: '50%',
        background: 'rgba(70, 42, 18, 0.22)',
        filter: 'blur(0.6px)',
      }} />
    </button>
  );
}
