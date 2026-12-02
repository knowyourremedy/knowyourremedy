'use client';

import type { CSSProperties } from 'react';
import {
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
  bottle: { top: '31%', left: '16%', width: '68%', height: '42%' },
  dropper: { top: '42%', left: '20%', width: '60%', height: '38%' },
  jar: { top: '28%', left: '18%', width: '64%', height: '44%' },
  box: { top: '14%', left: '12%', width: '76%', height: '38%' },
  spray: { top: '46%', left: '26%', width: '48%', height: '34%' },
  liquid: { top: '28%', left: '18%', width: '58%', height: '48%' },
  'liquid-pink': { top: '28%', left: '16%', width: '66%', height: '48%' },
  'liquid-amber': { top: '30%', left: '16%', width: '66%', height: '44%' },
  tube: { top: '20%', left: '30%', width: '40%', height: '50%' },
  tub: { top: '28%', left: '12%', width: '76%', height: '36%' },
  'pellet-tube': { top: '23%', left: '39.5%', width: '21%', height: '50%' },
  'liquid-green': { top: '28%', left: '18%', width: '58%', height: '48%' },
  blister: { top: '24%', left: '12%', width: '76%', height: '42%' },
};

const NARROW = new Set<ContainerShape>(['dropper', 'spray', 'tube', 'pellet-tube']);
const WIDE = new Set<ContainerShape>(['bottle', 'tub', 'blister']);
const CYLINDER = new Set<ContainerShape>(['bottle', 'spray', 'tube', 'tub']);
const FLAT = new Set<ContainerShape>(['blister', 'box']);
const PHARMACY = new Set<ContainerShape>(['bottle', 'tub', 'spray', 'tube', 'dropper']);
const COLORED = new Set<ContainerShape>(['liquid', 'liquid-pink', 'liquid-amber', 'liquid-green', 'jar']);
const CYLINDER_LIGHT = 'linear-gradient(90deg, rgba(0,0,0,0.40) 0%, rgba(0,0,0,0.14) 8%, rgba(255,255,255,0.05) 18%, rgba(255,255,255,0.55) 32%, rgba(255,255,255,0.08) 40%, rgba(0,0,0,0.06) 72%, rgba(0,0,0,0.38) 100%)';
const FLAT_LIGHT = 'linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(0,0,0,0.06) 100%)';
const EDGE_FADE = 'linear-gradient(90deg, transparent 0%, #000 9%, #000 91%, transparent 100%)';
const PELLET_INK = '#1A4E8A';

function brandStyle(text: string, narrow: boolean): CSSProperties {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const longest = words.reduce((max, word) => Math.max(max, word.replace(/[^A-Za-z0-9+]/g, '').length), 1);
  const inner = narrow ? 42 : 62;
  const fitted = Math.max(5.5, Math.min(narrow ? 8 : 10, inner / (longest * 0.62)));
  const fontSize = `${Math.round(fitted * 10) / 10}px`;
  const hyphenatedName = text.includes('-') && text.replace(/[^A-Za-z0-9]/g, '').length > 10;
  if (words.length < 2 && !hyphenatedName) {
    return {
      ...oneLine,
      textOverflow: 'clip',
      fontSize,
    };
  }
  return {
    display: '-webkit-box',
    width: '100%',
    maxWidth: '100%',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
    wordBreak: 'normal',
    overflowWrap: 'normal',
    whiteSpace: 'normal',
    textAlign: 'center',
    lineHeight: 1.05,
    flexShrink: 0,
    fontSize,
  };
}

const oneLine: CSSProperties = {
  display: 'block',
  width: '100%',
  maxWidth: '100%',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  textAlign: 'center',
  lineHeight: 1.15,
  flexShrink: 0,
  wordBreak: 'normal',
};

const twoLine: CSSProperties = {
  display: '-webkit-box',
  width: '100%',
  maxWidth: '100%',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
  wordBreak: 'normal',
  overflowWrap: 'break-word',
  textAlign: 'center',
  lineHeight: 1.15,
};

export default function CabinetContainer({
  shape,
  brand,
  brandLine,
  eyebrow,
  subtitle,
  detail,
  onOpen,
  label,
}: {
  shape: ContainerShape;
  brand: string;
  brandLine: string;
  eyebrow?: string | null;
  subtitle?: string | null;
  detail?: string | null;
  onOpen: () => void;
  label: string;
}) {
  const tight = NARROW.has(shape);
  const wide = WIDE.has(shape);
  const pharmacy = PHARMACY.has(shape);
  const colored = COLORED.has(shape);
  const cylinder = CYLINDER.has(shape);
  const flat = FLAT.has(shape);
  const ink = getBrandLabelColor(brand || brandLine);
  const brandLook = brandStyle(brandLine, tight && !wide);
  const detailText = detail && detail.trim() && detail.trim().toLowerCase() !== (subtitle ?? '').trim().toLowerCase()
    && !(subtitle ?? '').toLowerCase().includes(detail.trim().toLowerCase())
    ? detail.trim()
    : '';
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
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
    maxWidth: '100%',
    boxSizing: 'border-box',
    padding: '4px 3px',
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
            filter: 'drop-shadow(2px 4px 5px rgba(32, 18, 6, 0.24)) sepia(0.06) saturate(1.02)',
          }}
        />
        <span style={{
          position: 'absolute',
          ...ZONE[shape],
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          justifyContent: 'stretch',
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
          ) : pharmacy ? (
            <span style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              borderRadius: tight ? 6 : 8,
              overflow: 'hidden',
              position: 'relative',
              boxSizing: 'border-box',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -1px 1.5px rgba(0,0,0,0.24), 0 1px 2px rgba(0,0,0,0.12)',
            }}>
              <span style={{
                background: ink,
                color: 'rgba(255,255,255,0.96)',
                fontWeight: 800,
                letterSpacing: '0.01em',
                textTransform: 'uppercase',
                padding: '3px 3px 2px',
                ...brandLook,
              }}>
                {brandLine}
              </span>
              {subtitle || detailText ? (
                <span style={{
                  background: '#FAF8F4',
                  color: '#1C2430',
                  borderTop: '1px solid rgba(28,36,48,0.16)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flex: 1,
                  minHeight: 0,
                  padding: '3px 3px 4px',
                  gap: 1,
                  boxSizing: 'border-box',
                }}>
                  {subtitle ? (
                    <span style={{
                      fontSize: tight ? '7px' : '8px',
                      fontWeight: 700,
                      color: '#1C2430',
                      ...twoLine,
                    }}>
                      {subtitle}
                    </span>
                  ) : null}
                  {detailText ? (
                    <span style={{
                      fontSize: '7px',
                      fontWeight: 650,
                      color: '#1C2430',
                      ...oneLine,
                    }}>
                      {detailText}
                    </span>
                  ) : null}
                </span>
              ) : null}
              <span aria-hidden="true" style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                backgroundImage: CYLINDER_LIGHT,
                WebkitMaskImage: EDGE_FADE,
                maskImage: EDGE_FADE,
              }} />
            </span>
          ) : colored ? (
            <span style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              gap: 1,
              boxSizing: 'border-box',
              padding: '3px 2px',
              overflow: 'hidden',
            }}>
              <span style={{
                color: printedInk,
                fontWeight: 800,
                letterSpacing: '0.01em',
                textTransform: 'uppercase',
                textShadow: printedShadow,
                ...brandLook,
              }}>
                {brandLine}
              </span>
              <span aria-hidden="true" style={{
                width: '46%',
                height: 1,
                background: 'rgba(255,255,255,0.78)',
              }} />
              {subtitle ? (
                <span style={{
                  color: printedInk,
                  fontSize: tight ? '7px' : '8px',
                  fontWeight: 800,
                  textShadow: printedShadow,
                  ...twoLine,
                }}>
                  {subtitle}
                </span>
              ) : null}
              {detailText ? (
                <span style={{
                  color: printedInk,
                  fontSize: '7px',
                  fontWeight: 700,
                  textShadow: printedShadow,
                  ...oneLine,
                }}>
                  {detailText}
                </span>
              ) : null}
              <span aria-hidden="true" style={{
                position: 'absolute',
                inset: 0,
                pointerEvents: 'none',
                backgroundImage: CYLINDER_LIGHT,
                WebkitMaskImage: EDGE_FADE,
                maskImage: EDGE_FADE,
              }} />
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
            }}>
              <span style={{
                color: printedInk,
                fontWeight: 800,
                letterSpacing: '0.01em',
                textTransform: 'uppercase',
                textShadow: printedShadow,
                ...brandLook,
              }}>
                {brandLine}
              </span>
              {subtitle ? (
                <span style={{
                  color: printedInk,
                  fontSize: subtitleSize,
                  fontWeight: 700,
                  textShadow: printedShadow,
                  ...twoLine,
                }}>
                  {subtitle}
                </span>
              ) : null}
              {detailText ? (
                <span style={{
                  color: printedInk,
                  fontSize: '7px',
                  fontWeight: 700,
                  textShadow: printedShadow,
                  ...oneLine,
                }}>
                  {detailText}
                </span>
              ) : null}
            </span>
          </span>
          )}
        </span>
      </span>
      <span aria-hidden="true" style={{
        position: 'absolute',
        left: '8%',
        right: '8%',
        bottom: '0%',
        height: '16%',
        borderRadius: '50%',
        background: 'radial-gradient(ellipse at center, rgba(28,16,6,0.42) 0%, rgba(28,16,6,0.14) 55%, transparent 75%)',
        filter: 'blur(1.5px)',
        pointerEvents: 'none',
        zIndex: 0,
      }} />
    </button>
  );
}
