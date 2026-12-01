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
  bottle: { top: '36%', left: '22%', width: '56%', height: '24%' },
  dropper: { top: '48%', left: '34%', width: '32%', height: '28%' },
  jar: { top: '32%', left: '24%', width: '52%', height: '36%' },
  box: { top: '18%', left: '18%', width: '64%', height: '28%' },
  spray: { top: '52%', left: '34%', width: '32%', height: '26%' },
  liquid: { top: '34%', left: '24%', width: '46%', height: '40%' },
  'liquid-pink': { top: '34%', left: '24%', width: '52%', height: '40%' },
  'liquid-amber': { top: '36%', left: '24%', width: '52%', height: '36%' },
  tube: { top: '24%', left: '36%', width: '28%', height: '42%' },
  tub: { top: '34%', left: '16%', width: '68%', height: '26%' },
  'pellet-tube': { top: '23%', left: '39.5%', width: '21%', height: '50%' },
  'liquid-green': { top: '34%', left: '22%', width: '48%', height: '40%' },
  blister: { top: '36%', left: '28%', width: '44%', height: '22%' },
};

const NARROW = new Set<ContainerShape>(['dropper', 'spray', 'tube', 'pellet-tube']);
const WIDE = new Set<ContainerShape>(['bottle', 'tub', 'blister']);
const CYLINDER = new Set<ContainerShape>(['bottle', 'spray', 'tube', 'tub']);
const FLAT = new Set<ContainerShape>(['blister', 'box']);
const COLORED = new Set<ContainerShape>(['liquid', 'liquid-pink', 'liquid-amber', 'liquid-green', 'jar', 'dropper']);
const CYLINDER_LIGHT = 'linear-gradient(90deg, rgba(0,0,0,0.46) 0%, rgba(0,0,0,0.18) 7%, rgba(255,255,255,0.22) 32%, rgba(255,255,255,0.05) 44%, rgba(0,0,0,0.10) 74%, rgba(0,0,0,0.42) 100%)';
const FLAT_LIGHT = 'linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(0,0,0,0.06) 100%)';
const EDGE_FADE = 'linear-gradient(90deg, transparent 0%, #000 9%, #000 91%, transparent 100%)';
const PELLET_INK = '#1A4E8A';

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
  const printedShadow = colored
    ? '0 1px 0 rgba(255,255,255,0.35), 0 1px 2px rgba(0,0,0,0.35)'
    : '0 1px 1px rgba(0,0,0,0.24)';
  const pelletRemedy = brandLine.trim();
  const pelletSize = pelletRemedy.replace(/\s+/g, '').length <= 7
    ? '11px'
    : pelletRemedy.replace(/\s+/g, '').length <= 10
      ? '9px'
      : '7.5px';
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
    borderRadius: cylinder ? (wide ? 10 : 8) : flat ? 4 : 6,
    backgroundColor: ink,
    backgroundImage: cylinder ? CYLINDER_LIGHT : flat ? FLAT_LIGHT : 'none',
    boxShadow: cylinder
      ? 'inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -1px 1px rgba(0,0,0,0.28), 0 1px 2px rgba(0,0,0,0.12)'
      : flat
        ? 'inset 0 1px 0 rgba(255,255,255,0.2), 0 1px 2px rgba(0,0,0,0.18)'
        : '0 1px 2px rgba(0,0,0,0.18)',
    WebkitMaskImage: cylinder ? EDGE_FADE : undefined,
    maskImage: cylinder ? EDGE_FADE : undefined,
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
          alignItems: shape === 'pellet-tube' ? 'stretch' : 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          background: 'transparent',
        }}>
          {shape === 'pellet-tube' ? (
            <span style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'flex-start',
              background: 'transparent',
              gap: 2,
            }}>
              <span style={{
                color: PELLET_INK,
                fontSize: '5.5px',
                fontWeight: 700,
                letterSpacing: '0.04em',
                lineHeight: 1,
                textAlign: 'center',
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
                maxWidth: '100%',
              }}>
                {eyebrow || brand}
              </span>
              {pelletRemedy.toLowerCase() !== (eyebrow || brand).trim().toLowerCase() ? (
                <span style={{
                  color: PELLET_INK,
                  fontSize: pelletSize,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  lineHeight: 1,
                  textAlign: 'center',
                  writingMode: 'vertical-rl',
                  textOrientation: 'mixed',
                  maxHeight: '100%',
                  whiteSpace: 'nowrap',
                }}>
                  {pelletRemedy}
                </span>
              ) : null}
            </span>
          ) : (
          <span style={band}>
            <span style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
              maxWidth: '100%',
              WebkitMaskImage: colored ? EDGE_FADE : undefined,
              maskImage: colored ? EDGE_FADE : undefined,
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
          )}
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
