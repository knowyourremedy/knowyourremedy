'use client';

import type { CSSProperties } from 'react';
import {
  cabinetBrandLabel,
  cabinetLabelParts,
  type ContainerShape,
} from '@/lib/scan/cabinetShelves';

const SRC: Record<ContainerShape, string> = {
  bottle: '/cabinet/container-bottle.webp',
  dropper: '/cabinet/container-dropper.webp',
  jar: '/cabinet/container-jar.webp',
  box: '/cabinet/container-box.webp',
  spray: '/cabinet/container-spray.webp',
  liquid: '/cabinet/container-liquid.webp',
  'liquid-pink': '/cabinet/container-liquid-pink.webp',
  'liquid-amber': '/cabinet/container-liquid-amber.webp',
  tube: '/cabinet/container-tube.webp',
  tub: '/cabinet/container-tub.webp',
};

const ZONE: Record<ContainerShape, CSSProperties> = {
  bottle: { top: '30.25%', left: '24.75%', width: '50.18%', height: '56.90%' },
  dropper: { top: '46.47%', left: '36.14%', width: '27.41%', height: '41.56%' },
  jar: { top: '30.23%', left: '22.73%', width: '54.22%', height: '55.27%' },
  box: { top: '6.64%', left: '16.41%', width: '66.55%', height: '86.73%' },
  spray: { top: '50.16%', left: '35.74%', width: '27.90%', height: '40.24%' },
  liquid: { top: '29.19%', left: '25.47%', width: '48.75%', height: '59.26%' },
  'liquid-pink': { top: '29.17%', left: '25.97%', width: '47.75%', height: '59.08%' },
  'liquid-amber': { top: '30.23%', left: '24.71%', width: '49.95%', height: '56.73%' },
  tube: { top: '12.05%', left: '37.81%', width: '23.75%', height: '65.45%' },
  tub: { top: '26.23%', left: '17.22%', width: '65.25%', height: '61.50%' },
};

const NARROW = new Set<ContainerShape>(['dropper', 'spray', 'tube']);
const CURVED = new Set<ContainerShape>(['bottle', 'dropper', 'spray', 'liquid', 'liquid-pink', 'liquid-amber', 'jar', 'tub']);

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
  const parts = cabinetLabelParts({ productName, brand, form });
  const bandText = (cabinetBrandLabel(brand) || parts.title.split(' ')[0] || 'Saved').toUpperCase();
  const tight = NARROW.has(shape);
  const showFooter = Boolean(parts.footer) && !tight;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      style={{
        width: '100%',
        flexShrink: 0,
        scrollSnapAlign: 'start',
        display: 'block',
        padding: 0,
        border: 'none',
        background: 'transparent',
        cursor: 'pointer',
        fontFamily: 'inherit',
        position: 'relative',
      }}
    >
      <span style={{
        position: 'relative',
        display: 'block',
        width: '100%',
        aspectRatio: '320 / 440',
      }}>
        <img
          src={SRC[shape]}
          alt=""
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            display: 'block',
            pointerEvents: 'none',
          }}
        />
        <span style={{
          position: 'absolute',
          ...ZONE[shape],
          overflow: 'hidden',
          display: 'flex',
          pointerEvents: 'none',
        }}>
          <span style={{
            width: '100%',
            height: '100%',
            background: '#fffaf3',
            borderRadius: 3,
            overflow: 'hidden',
            border: '1px solid rgba(90, 60, 30, 0.14)',
            boxShadow: '0 1px 2px rgba(48, 32, 16, 0.1)',
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
          }}>
            <span style={{ height: tight ? 2 : 3, background: band, flexShrink: 0 }} />
            <span style={{
              color: '#1a2e27',
              fontSize: tight ? '6.5px' : '8px',
              fontWeight: 800,
              letterSpacing: '0.04em',
              lineHeight: 1.15,
              textAlign: 'center',
              textTransform: 'uppercase',
              padding: tight ? '1px 2px 0' : '2px 3px 0',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              wordBreak: 'normal',
            }}>
              {bandText}
            </span>
            <span style={{
              flex: 1,
              minHeight: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: tight ? '1px 2px' : '2px 3px',
            }}>
              <span style={{
                color: '#1a2e27',
                fontSize: tight ? '7.5px' : '9.5px',
                fontWeight: 700,
                lineHeight: 1.15,
                textAlign: 'center',
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                wordBreak: 'normal',
                overflowWrap: 'break-word',
                maxWidth: '100%',
              }}>
                {parts.title}
              </span>
            </span>
            {showFooter ? (
              <span style={{
                flexShrink: 0,
                borderTop: '1px solid rgba(90, 60, 30, 0.16)',
                color: '#6b6458',
                fontSize: '6.5px',
                fontWeight: 600,
                lineHeight: 1.2,
                textAlign: 'center',
                padding: '1px 3px 2px',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                wordBreak: 'normal',
              }}>
                {parts.footer}
              </span>
            ) : null}
            {CURVED.has(shape) ? (
              <span aria-hidden="true" style={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(90deg, rgba(0,0,0,0.06) 0%, transparent 16%, transparent 84%, rgba(0,0,0,0.08) 100%)',
                pointerEvents: 'none',
              }} />
            ) : null}
          </span>
        </span>
      </span>
      <span aria-hidden="true" style={{
        position: 'absolute',
        left: '18%',
        right: '18%',
        bottom: '1.2%',
        height: 7,
        borderRadius: '50%',
        background: 'rgba(70, 42, 18, 0.28)',
        filter: 'blur(1px)',
        pointerEvents: 'none',
      }} />
    </button>
  );
}
