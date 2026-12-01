'use client';

import type { CSSProperties } from 'react';
import {
  cabinetBrandFontSize,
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
  'pellet-tube': '/cabinet/container-pellet-tube.webp',
  'liquid-green': '/cabinet/container-liquid-green.webp',
  blister: '/cabinet/container-blister.webp',
};

const ZONE: Record<ContainerShape, CSSProperties> = {
  bottle: { top: '30.25%', left: '16%', width: '68%', height: '56.90%' },
  dropper: { top: '46.47%', left: '31%', width: '38%', height: '41.56%' },
  jar: { top: '30.23%', left: '19%', width: '62%', height: '55.27%' },
  box: { top: '6.64%', left: '14%', width: '72%', height: '86.73%' },
  spray: { top: '50.16%', left: '29%', width: '42%', height: '40.24%' },
  liquid: { top: '29%', left: '25%', width: '50%', height: '59%' },
  'liquid-pink': { top: '29.17%', left: '20%', width: '60%', height: '59.08%' },
  'liquid-amber': { top: '30.23%', left: '20%', width: '60%', height: '56.73%' },
  tube: { top: '12.05%', left: '32%', width: '36%', height: '65.45%' },
  tub: { top: '26.23%', left: '14%', width: '72%', height: '61.50%' },
  'pellet-tube': { top: '28%', left: '26%', width: '48%', height: '36%' },
  'liquid-green': { top: '29%', left: '25%', width: '50%', height: '59%' },
  blister: { top: '34%', left: '22%', width: '56%', height: '24%' },
};

const NARROW = new Set<ContainerShape>(['dropper', 'spray', 'tube', 'pellet-tube']);
const WIDE = new Set<ContainerShape>(['bottle', 'tub', 'blister']);
const CYLINDER = new Set<ContainerShape>(['bottle', 'spray', 'tube', 'tub', 'pellet-tube']);
const FLAT = new Set<ContainerShape>(['blister', 'box']);
const COLORED = new Set<ContainerShape>(['liquid', 'liquid-pink', 'liquid-amber', 'liquid-green', 'jar', 'dropper']);
const CYLINDER_LIGHT = 'linear-gradient(90deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.08) 12%, rgba(255,255,255,0.16) 34%, rgba(255,255,255,0.04) 55%, rgba(0,0,0,0.06) 82%, rgba(0,0,0,0.26) 100%)';
const FLAT_LIGHT = 'linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(0,0,0,0.06) 100%)';

export default function CabinetContainer({
  shape,
  brand,
  brandLine,
  eyebrow,
  subtitle,
  onOpen,
  label,
}: {
  shape: ContainerShape;
  brand: string;
  brandLine: string;
  eyebrow?: string | null;
  subtitle?: string | null;
  onOpen: () => void;
  label: string;
}) {
  const tight = NARROW.has(shape);
  const wide = WIDE.has(shape);
  const colored = COLORED.has(shape);
  const cylinder = CYLINDER.has(shape);
  const flat = FLAT.has(shape);
  const ink = getBrandLabelColor(brand || brandLine);
  const brandSize = cabinetBrandFontSize(brandLine, tight && !wide);
  const subtitleSize = tight ? '6.5px' : '7px';
  const printedInk = colored ? 'rgba(255,255,255,0.94)' : 'rgba(255,255,255,0.95)';
  const printedShadow = colored ? '0 1px 2px rgba(0,0,0,0.32)' : '0 1px 1px rgba(0,0,0,0.24)';
  const band: CSSProperties = colored ? {
    width: '100%',
    height: '100%',
    backgroundColor: 'transparent',
    backgroundImage: 'none',
    border: 'none',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  } : {
    display: wide ? 'flex' : 'inline-flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    width: wide ? '100%' : 'fit-content',
    maxWidth: wide ? '100%' : '94%',
    minWidth: wide ? undefined : '48%',
    padding: wide ? '4px 5px' : tight ? '3px 6px' : '4px 8px',
    borderRadius: cylinder ? 3 : flat ? 4 : 6,
    backgroundColor: ink,
    backgroundImage: cylinder ? CYLINDER_LIGHT : flat ? FLAT_LIGHT : 'none',
    boxShadow: cylinder
      ? 'inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -1px 0 rgba(0,0,0,0.22), 0 1px 2px rgba(0,0,0,0.14)'
      : flat
        ? 'inset 0 1px 0 rgba(255,255,255,0.2), 0 1px 2px rgba(0,0,0,0.18)'
        : '0 1px 2px rgba(0,0,0,0.18)',
    position: 'relative',
    overflow: 'hidden',
  };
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
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}>
          <span style={band}>
            <span style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
              maxWidth: '100%',
            }}>
              {eyebrow ? (
                <span style={{
                  color: printedInk,
                  fontSize: '6.5px',
                  fontWeight: 700,
                  letterSpacing: '0.05em',
                  lineHeight: 1.1,
                  textAlign: 'center',
                  textTransform: 'uppercase',
                  maxWidth: '100%',
                  whiteSpace: 'nowrap',
                  textShadow: printedShadow,
                }}>
                  {eyebrow}
                </span>
              ) : null}
              <span style={{
                color: printedInk,
                fontSize: brandSize,
                fontWeight: 700,
                letterSpacing: '0.02em',
                lineHeight: 1.15,
                textAlign: 'center',
                textTransform: 'uppercase',
                maxWidth: '100%',
                whiteSpace: 'nowrap',
                wordBreak: 'normal',
                overflowWrap: 'normal',
                textShadow: printedShadow,
              }}>
                {brandLine}
              </span>
              {subtitle ? (
                <span style={{
                  color: printedInk,
                  fontSize: subtitleSize,
                  fontWeight: 700,
                  lineHeight: 1.15,
                  letterSpacing: '-0.015em',
                  textAlign: 'center',
                  maxWidth: '100%',
                  whiteSpace: 'normal',
                  overflow: 'hidden',
                  wordBreak: 'normal',
                  overflowWrap: 'normal',
                  textShadow: printedShadow,
                }}>
                  {subtitle}
                </span>
              ) : null}
            </span>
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
