'use client';

import type { CSSProperties } from 'react';
import {
  cabinetBrandFontSize,
  cabinetTitleFontSize,
  getBrandLabelColor,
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
  bottle: { top: '30.25%', left: '20%', width: '60%', height: '56.90%' },
  dropper: { top: '46.47%', left: '31%', width: '38%', height: '41.56%' },
  jar: { top: '30.23%', left: '19%', width: '62%', height: '55.27%' },
  box: { top: '6.64%', left: '14%', width: '72%', height: '86.73%' },
  spray: { top: '50.16%', left: '29%', width: '42%', height: '40.24%' },
  liquid: { top: '29.19%', left: '20%', width: '60%', height: '59.26%' },
  'liquid-pink': { top: '29.17%', left: '20%', width: '60%', height: '59.08%' },
  'liquid-amber': { top: '30.23%', left: '20%', width: '60%', height: '56.73%' },
  tube: { top: '12.05%', left: '32%', width: '36%', height: '65.45%' },
  tub: { top: '26.23%', left: '15%', width: '70%', height: '61.50%' },
};

const NARROW = new Set<ContainerShape>(['dropper', 'spray', 'tube']);
const CURVED = new Set<ContainerShape>(['bottle', 'dropper', 'spray', 'liquid', 'liquid-pink', 'liquid-amber', 'jar', 'tub']);

export default function CabinetContainer({
  shape,
  brand,
  brandLine,
  subtitle,
  onOpen,
  label,
}: {
  shape: ContainerShape;
  brand: string;
  brandLine: string;
  subtitle?: string | null;
  onOpen: () => void;
  label: string;
}) {
  const tight = NARROW.has(shape);
  const ink = getBrandLabelColor(brand || brandLine);
  const brandSize = cabinetBrandFontSize(brandLine, tight);
  const subtitleSize = subtitle ? cabinetTitleFontSize(subtitle, tight) : brandSize;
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
            <span style={{ height: tight ? 2 : 3, background: ink, flexShrink: 0 }} />
            <span style={{
              flex: 1,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
              padding: tight ? '1px 2px' : '2px 3px',
            }}>
              <span style={{
                color: ink,
                fontSize: brandSize,
                fontWeight: 700,
                letterSpacing: '0.02em',
                lineHeight: 1.15,
                textAlign: 'center',
                textTransform: 'uppercase',
                maxWidth: '100%',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                wordBreak: 'normal',
                overflowWrap: 'normal',
              }}>
                {brandLine}
              </span>
              {subtitle ? (
                <span style={{
                  color: ink,
                  fontSize: subtitleSize,
                  fontWeight: 700,
                  lineHeight: 1.15,
                  letterSpacing: '-0.015em',
                  textAlign: 'center',
                  maxWidth: '100%',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  wordBreak: 'normal',
                  overflowWrap: 'normal',
                }}>
                  {subtitle}
                </span>
              ) : null}
            </span>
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
