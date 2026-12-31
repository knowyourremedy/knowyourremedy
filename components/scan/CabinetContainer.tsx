'use client';

import type { CSSProperties } from 'react';
import { brandBandColor, type ContainerShape } from '@/lib/scan/cabinetShelves';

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
  pouch: '/cabinet/container-pouch.webp',
};

const ZONE: Record<ContainerShape, CSSProperties> = {
  bottle: { top: '31%', left: '17.4%', width: '65.2%', height: '42%' },
  dropper: { top: '42%', left: '31.2%', width: '37.6%', height: '38%' },
  jar: { top: '28%', left: '14%', width: '72.3%', height: '44%' },
  box: { top: '14%', left: '13.4%', width: '72.9%', height: '38%' },
  spray: { top: '46%', left: '31.8%', width: '36.1%', height: '34%' },
  liquid: { top: '28%', left: '20.9%', width: '58.2%', height: '48%' },
  'liquid-pink': { top: '28%', left: '21.2%', width: '57.3%', height: '48%' },
  'liquid-amber': { top: '30%', left: '17.4%', width: '64.9%', height: '44%' },
  tube: { top: '20%', left: '33.4%', width: '32.9%', height: '50%' },
  tub: { top: '28%', left: '10.6%', width: '78.8%', height: '36%' },
  'pellet-tube': { top: '23%', left: '39.5%', width: '21%', height: '50%' },
  'liquid-green': { top: '28%', left: '17.4%', width: '57.3%', height: '48%' },
  blister: { top: '24%', left: '25.3%', width: '49.1%', height: '42%' },
  pouch: { top: '41.8%', left: '26.2%', width: '46.9%', height: '28%' },
};

const NARROW = new Set<ContainerShape>(['dropper', 'spray', 'tube', 'pellet-tube']);
const PAPER = new Set<ContainerShape>(['dropper']);
const GLASS = new Set<ContainerShape>(['liquid', 'liquid-pink', 'liquid-green', 'liquid-amber']);
const PAPER_FACE = 'linear-gradient(90deg, #e3dacb 0%, #efe8dc 14%, #f8f4ec 28%, #f8f4ec 72%, #efe8dc 86%, #e3dacb 100%)';
const CURVE_SHADE = 'linear-gradient(90deg, rgba(31,28,24,0.20) 0%, rgba(31,28,24,0.07) 14%, rgba(255,255,255,0.16) 32%, rgba(255,255,255,0) 52%, rgba(31,28,24,0.08) 86%, rgba(31,28,24,0.18) 100%)';

function brandStyle(text: string, narrow: boolean): CSSProperties {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const longest = words.reduce((max, word) => Math.max(max, word.replace(/[^A-Za-z0-9+]/g, '').length), 1);
  // Inter 700 caps: HEALTHA2Z is 6.12em, PROFESSIONAL is 7.71em. Size from the
  // longest word in container-query units so the last letter stays inside the zone.
  const tracking = longest >= 10 ? -0.03 : longest >= 8 ? -0.012 : narrow ? 0.01 : 0.03;
  const em = longest * 0.68 + Math.max(0, longest - 1) * tracking;
  const fitted = 82 / Math.max(em, 1);
  const fontSize = `${Math.round(Math.min(narrow ? 16 : 14.2, fitted) * 10) / 10}cqw`;
  const hyphenatedName = text.includes('-') && text.replace(/[^A-Za-z0-9]/g, '').length > 10;
  const shared: CSSProperties = {
    fontSize,
    letterSpacing: `${tracking}em`,
    boxSizing: 'border-box',
    padding: 0,
  };
  if (words.length < 2 && !hyphenatedName) {
    return {
      ...oneLine,
      textOverflow: 'clip',
      ...shared,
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
    ...shared,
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
  overflowWrap: 'normal',
  textAlign: 'center',
  lineHeight: 1.15,
};

function subtitleFont(text: string, tight: boolean, blister: boolean): { block: string; word: (token: string) => string } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const inner = blister ? 86 : 92;
  const chars = words.reduce((sum, word) => sum + word.length, 0);
  const lineEm = (Math.max(chars, 1) * 0.6) / (2 * 0.9);
  const fitCqw = inner / Math.max(lineEm, 0.1);
  const cap = tight ? 7 : 8;
  return {
    block: `max(5px, min(${cap}px, ${fitCqw.toFixed(2)}cqw))`,
    word: (token: string) => {
      const wordCqw = inner / Math.max(token.length * 0.6, 0.1);
      return `max(4.5px, min(${cap}px, ${Math.min(fitCqw, wordCqw).toFixed(2)}cqw))`;
    },
  };
}

function detailFont(text: string, blister: boolean): string {
  const inner = blister ? 86 : 92;
  const detailCqw = inner / Math.max(text.replace(/\s+/g, '').length * 0.62, 1);
  return `max(4.5px, min(6.5px, ${detailCqw.toFixed(2)}cqw))`;
}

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
  const paper = PAPER.has(shape);
  const glass = GLASS.has(shape);
  const blister = shape === 'blister';
  const brandLook = brandStyle(brandLine, tight);
  const detailText = detail && detail.trim() && detail.trim().toLowerCase() !== (subtitle ?? '').trim().toLowerCase()
    && !(subtitle ?? '').toLowerCase().includes(detail.trim().toLowerCase())
    ? detail.trim()
    : '';
  const fittedSubtitle = subtitle ? subtitleFont(subtitle, tight, blister) : null;
  const lightInk = glass;
  const brandColor = brandBandColor(brand);
  const typeColor = lightInk ? 'rgba(255,252,246,0.96)' : '#1f2421';
  const brandTypeColor = lightInk ? '#f8f4ec' : brandColor;
  const softColor = lightInk ? 'rgba(255,248,236,0.82)' : '#4b554e';
  const ruleColor = lightInk ? 'rgba(255,248,236,0.55)' : `${brandColor}66`;
  const pelletRemedy = brandLine.trim();
  const pelletSize = pelletRemedy.replace(/\s+/g, '').length <= 7
    ? '11px'
    : pelletRemedy.replace(/\s+/g, '').length <= 10
      ? '9px'
      : '7.5px';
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
            filter: 'sepia(0.08) brightness(1.03) contrast(1.02) drop-shadow(7px 6px 8px rgba(42, 26, 10, 0.22)) drop-shadow(2px 2px 3px rgba(32, 18, 6, 0.18))',
          }}
        />
        <span style={{
          position: 'absolute',
          ...ZONE[shape],
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          justifyContent: 'center',
          pointerEvents: 'none',
          background: 'transparent',
          containerType: 'inline-size',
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
                color: brandColor,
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
                  color: '#1f2421',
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
            <span style={{
              width: '100%',
              maxWidth: '100%',
              height: blister ? 'auto' : '100%',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
              padding: blister ? '4px 6%' : '3px 4%',
              overflow: 'hidden',
              position: 'relative',
              borderRadius: paper || blister ? 2 : 0,
              backgroundImage: paper ? PAPER_FACE : 'none',
              backgroundColor: blister ? 'rgba(252, 249, 243, 0.96)' : 'transparent',
              borderTop: blister ? `1px solid ${brandColor}73` : 'none',
              borderBottom: blister ? `1px solid ${brandColor}66` : 'none',
              boxShadow: blister ? '0 1px 4px rgba(24, 16, 8, 0.22)' : 'none',
            }}>
              <span style={{
                color: brandTypeColor,
                fontWeight: blister ? 750 : 650,
                textTransform: 'uppercase',
                ...brandLook,
              }}>
                {brandLine}
              </span>
              {subtitle ? (
                <span style={{
                  width: '70%',
                  height: 1,
                  background: ruleColor,
                  flexShrink: 0,
                }} />
              ) : null}
              {subtitle && fittedSubtitle ? (
                <span style={{
                  color: typeColor,
                  fontSize: fittedSubtitle.block,
                  fontWeight: 750,
                  ...twoLine,
                }}>
                  {subtitle.trim().split(/\s+/).map((word, index) => (
                    <span key={`${word}-${index}`} style={{ fontSize: fittedSubtitle.word(word) }}>
                      {index ? ' ' : ''}{word}
                    </span>
                  ))}
                </span>
              ) : null}
              {detailText ? (
                <span style={{
                  color: softColor,
                  fontWeight: 600,
                  ...oneLine,
                  fontSize: detailFont(detailText, blister),
                  textOverflow: 'clip',
                  overflowWrap: 'normal',
                }}>
                  {detailText}
                </span>
              ) : null}
              {paper ? (
                <span aria-hidden="true" style={{
                  position: 'absolute',
                  inset: 0,
                  pointerEvents: 'none',
                  backgroundImage: CURVE_SHADE,
                }} />
              ) : null}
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
