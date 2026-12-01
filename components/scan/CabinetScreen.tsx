'use client';

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import type { RatingRecord } from '@/lib/ratingRecord';
import {
  buildCabinetShelves,
  cabinetDetailLine,
  cabinetJumpBarVisible,
  cabinetScanFace,
  cabinetShelfLabels,
  cabinetShelfRowCount,
  pelletTubeLabel,
  cabinetVerdictStyle,
  containerShape,
  type CabinetShelf,
  type CabinetShelfItem,
} from '@/lib/scan/cabinetShelves';
import { ensureStarredScansStored, toggleSavedScanId, type PreviouslyScannedItem } from '@/lib/scan-preview/previewClient';
import { instantGradePhotoNote, instantGradeRecord } from '@/lib/scan/instantGradeRecord';
import { InstantGradeResult } from './InstantGradeFlow';
import PostScanProductScreen from './PostScanProductScreen';
import CabinetContainer from './CabinetContainer';

const BRAND_GREEN = '#2d4a3e';
const CANVAS = '#faf7f2';
const DOOR_MS = 1000;
const LIP = 24;

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);
  return reduced;
}

function CabinetDoors() {
  return (
    <div
      className="kyr-cabinet-doors"
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 60,
        display: 'flex',
        perspective: '1400px',
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes kyr-cabinet-door-left {
          from { transform: rotateY(0deg); }
          to { transform: rotateY(-105deg); }
        }
        @keyframes kyr-cabinet-door-right {
          from { transform: rotateY(0deg); }
          to { transform: rotateY(105deg); }
        }
        @media (prefers-reduced-motion: reduce) {
          .kyr-cabinet-doors { display: none !important; }
        }
      `}</style>
      <img
        src="/cabinet/door-left.webp"
        alt=""
        draggable={false}
        style={{
          width: '50%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'right center',
          transformOrigin: 'left center',
          animation: `kyr-cabinet-door-left ${DOOR_MS}ms ease-in-out forwards`,
        }}
      />
      <img
        src="/cabinet/door-right.webp"
        alt=""
        draggable={false}
        style={{
          width: '50%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'left center',
          transformOrigin: 'right center',
          animation: `kyr-cabinet-door-right ${DOOR_MS}ms ease-in-out forwards`,
        }}
      />
    </div>
  );
}

const OAK_PLANK = '/cabinet/shelf-plank.webp';
const RAIL = 14;

function ShelfLip() {
  return (
    <div aria-hidden="true" style={{
      position: 'relative',
      zIndex: 2,
      height: LIP,
      backgroundImage: `linear-gradient(180deg, rgba(255,236,210,0.45), rgba(90,52,22,0.18)), url(${OAK_PLANK})`,
      backgroundRepeat: 'repeat-x',
      backgroundSize: 'auto 100%',
      backgroundPosition: 'center',
      boxShadow: 'inset 0 1px 0 rgba(255,236,210,0.8), 0 10px 12px rgba(36,22,10,0.22)',
    }}>
      <span style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: '100%',
        height: 26,
        background: 'linear-gradient(180deg, rgba(36,22,10,0.26), rgba(36,22,10,0))',
        pointerEvents: 'none',
      }} />
    </div>
  );
}

function GrainRail({
  vertical,
  style,
}: {
  vertical: boolean;
  style: CSSProperties;
}) {
  if (!vertical) {
    return (
      <div aria-hidden="true" style={{
        ...style,
        backgroundImage: `url(${OAK_PLANK})`,
        backgroundRepeat: 'repeat-x',
        backgroundSize: 'auto 100%',
        backgroundPosition: 'center',
      }} />
    );
  }
  return (
    <div aria-hidden="true" style={{ ...style, overflow: 'hidden' }}>
      <div style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        width: 1600,
        height: RAIL,
        transform: 'translate(-50%, -50%) rotate(90deg)',
        backgroundImage: `url(${OAK_PLANK})`,
        backgroundRepeat: 'repeat-x',
        backgroundSize: 'auto 100%',
      }} />
    </div>
  );
}

function OakFrame({ children }: { children: ReactNode }) {
  return (
    <div style={{
      position: 'relative',
      width: '100%',
      maxWidth: '100%',
      boxSizing: 'border-box',
      padding: RAIL,
      filter: 'drop-shadow(0 10px 16px rgba(70,42,18,0.18))',
    }}>
      <GrainRail vertical={false} style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: RAIL,
        clipPath: `polygon(0 0, 100% 0, calc(100% - ${RAIL}px) 100%, ${RAIL}px 100%)`,
      }} />
      <GrainRail vertical={false} style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: RAIL,
        clipPath: `polygon(${RAIL}px 0, calc(100% - ${RAIL}px) 0, 100% 100%, 0 100%)`,
      }} />
      <GrainRail vertical style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        width: RAIL,
        clipPath: `polygon(0 0, 100% ${RAIL}px, 100% calc(100% - ${RAIL}px), 0 100%)`,
      }} />
      <GrainRail vertical style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        right: 0,
        width: RAIL,
        clipPath: `polygon(0 ${RAIL}px, 100% 0, 100% 100%, 0 calc(100% - ${RAIL}px))`,
      }} />
      <div style={{
        position: 'relative',
        overflow: 'hidden',
        background: '#f3ead8',
        boxShadow: 'inset 0 26px 22px -10px rgba(36,22,10,0.28), inset 14px 0 16px -8px rgba(36,22,10,0.14), inset -14px 0 16px -8px rgba(36,22,10,0.14)',
      }}>
        {children}
      </div>
    </div>
  );
}

function BrassHinge({ side }: { side: 'left' | 'right' }) {
  const left = side === 'left';
  return (
    <span aria-hidden="true" style={{
      position: 'absolute',
      top: '54%',
      transform: 'translateY(-50%)',
      [side]: 0,
      width: 13,
      height: 36,
      zIndex: 4,
      pointerEvents: 'none',
    }}>
      <span style={{
        position: 'absolute',
        top: 3,
        bottom: 3,
        [left ? 'left' : 'right']: -1,
        width: 5,
        borderRadius: 3,
        background: 'linear-gradient(90deg, #6b5122, #f2d48a 46%, #a67c3a)',
        boxShadow: left ? '2px 1px 3px rgba(36,22,10,0.28)' : '-2px 1px 3px rgba(36,22,10,0.28)',
      }} />
      <span style={{
        position: 'absolute',
        top: 7,
        bottom: 7,
        [left ? 'left' : 'right']: 3,
        width: 8,
        borderRadius: 1.5,
        background: 'linear-gradient(180deg, #c9a15a, #8d6b34 45%, #e4c98a)',
        boxShadow: '0 1px 2px rgba(36,22,10,0.3)',
      }}>
        <span style={{ position: 'absolute', top: 3, left: 2.5, width: 3, height: 3, borderRadius: '50%', background: '#5a4218' }} />
        <span style={{ position: 'absolute', bottom: 3, left: 2.5, width: 3, height: 3, borderRadius: '50%', background: '#5a4218' }} />
      </span>
    </span>
  );
}

function VerdictMark({ verdict }: { verdict: 'clean' | 'caution' | 'avoid' | null }) {
  if (verdict === 'clean') {
    return (
      <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 19c8-1 13-8 14-15-7 1-14 6-14 15z" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
        <path d="M9 15c2-2 4-4 7-6" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (verdict === 'caution') {
    return (
      <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3.2l6.5 2.6v5.7c0 4.2-2.7 7-6.5 8.7-3.8-1.7-6.5-4.5-6.5-8.7V5.8L12 3.2z" fill="none" stroke="#b08a3e" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    );
  }
  if (verdict === 'avoid') {
    return (
      <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8" fill="none" stroke="#9f2222" strokeWidth="2" />
        <path d="M9 9l6 6M15 9l-6 6" fill="none" stroke="#9f2222" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  return null;
}

function itemKey(item: CabinetShelfItem): string {
  return item.kind === 'product' ? `product-${item.record.id}` : `scan-${item.scan.id}`;
}

function ShelfBay({
  shelf,
  onOpenProduct,
  onOpenScan,
}: {
  shelf: CabinetShelf;
  onOpenProduct: (id: string) => void;
  onOpenScan: (scan: PreviouslyScannedItem) => void;
}) {
  const rows: CabinetShelfItem[][] = [];
  for (let index = 0; index < shelf.items.length; index += 3) rows.push(shelf.items.slice(index, index + 3));
  const faces = shelf.items.map((item) => item.kind === 'product'
    ? {
      brand: item.record.brand,
      productName: item.record.productName,
      form: item.record.form,
      verdict: item.record.verdict,
      extra: item.record.activeIngredients.map((active) => [active.name, active.strength].filter(Boolean).join(' ')).join(' '),
    }
    : { ...cabinetScanFace(item.scan), verdict: item.scan.verdict, extra: '' });
  const labels = cabinetShelfLabels(faces);
  return (
    <div>
      {rows.map((row, rowIndex) => (
        <section
          key={`${shelf.id}-${rowIndex}`}
          id={rowIndex === 0 ? shelf.id : undefined}
          style={{ position: 'relative', scrollMarginTop: 12 }}
        >
          <BrassHinge side="left" />
          <BrassHinge side="right" />
          {rowIndex === 0 ? (
            <div style={{
              padding: '0.55rem 1.15rem 0.15rem',
              color: '#2b2a27',
              fontSize: '0.82rem',
              fontWeight: 650,
              letterSpacing: '0.01em',
            }}>
              {shelf.label}
              <span>{` · ${shelf.items.length}`}</span>
            </div>
          ) : (
            <div style={{ height: 10 }} />
          )}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            columnGap: 6,
            alignItems: 'end',
            padding: '0.15rem 1rem 0',
          }}>
            {row.map((item) => {
              const index = shelf.items.indexOf(item);
              const face = faces[index];
              const verdict = cabinetVerdictStyle(face.verdict);
              const shape = containerShape({
                form: face.form,
                productName: face.productName,
                brand: face.brand,
              });
              const pellet = shape === 'pellet-tube' ? pelletTubeLabel(face) : null;
              const detail = cabinetDetailLine({
                productName: face.productName,
                form: face.form,
                extra: face.extra,
              });
              return (
                <div key={itemKey(item)} style={{
                  minWidth: 0,
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  marginBottom: -16,
                  zIndex: 2,
                }}>
                  <CabinetContainer
                    shape={shape}
                    brand={face.brand}
                    brandLine={pellet?.remedy ?? labels[index].brand}
                    eyebrow={pellet?.eyebrow}
                    subtitle={labels[index].subtitle}
                    detail={pellet ? null : detail}
                    label={`${face.brand} ${face.productName}`.trim()}
                    onOpen={() => {
                      if (item.kind === 'product') onOpenProduct(item.record.id);
                      else onOpenScan(item.scan);
                    }}
                  />
                  <span style={{
                    position: 'relative',
                    zIndex: 3,
                    marginTop: 2,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 3,
                    maxWidth: '100%',
                    background: verdict.background,
                    color: verdict.color,
                    border: `1px solid ${verdict.border}`,
                    borderRadius: 999,
                    boxShadow: '0 1px 2px rgba(43,32,18,0.18)',
                    padding: '0.12rem 0.38rem',
                    fontSize: '0.62rem',
                    fontWeight: 700,
                    lineHeight: 1.15,
                    whiteSpace: 'nowrap',
                  }}>
                    <VerdictMark verdict={face.verdict} />
                    {verdict.label}
                  </span>
                </div>
              );
            })}
          </div>
          <ShelfLip />
        </section>
      ))}
    </div>
  );
}

function EmptyBay() {
  return (
    <section style={{ position: 'relative' }}>
      <BrassHinge side="left" />
      <BrassHinge side="right" />
      <div style={{ height: 92 }} />
      <ShelfLip />
    </section>
  );
}


export default function CabinetScreen({
  saved,
  savedScans,
  catalog,
  onOpenProduct,
  onUnsave,
}: {
  saved: RatingRecord[];
  savedScans: PreviouslyScannedItem[];
  catalog: RatingRecord[];
  onOpenProduct: (id: string) => void;
  onUnsave: (id: string) => void;
}) {
  const reduced = useReducedMotion();
  const [doors, setDoors] = useState(true);
  const [activeShelf, setActiveShelf] = useState<string | null>(null);
  const [openScan, setOpenScan] = useState<PreviouslyScannedItem | null>(null);
  const shelves = useMemo(() => buildCabinetShelves(saved, savedScans), [saved, savedScans]);
  const showJump = cabinetJumpBarVisible(cabinetShelfRowCount(shelves));
  const activeId = shelves.some((shelf) => shelf.id === activeShelf) ? activeShelf : shelves[0]?.id ?? null;

  useEffect(() => {
    ensureStarredScansStored();
  }, [savedScans]);

  useEffect(() => {
    if (reduced) {
      setDoors(false);
      return;
    }
    setDoors(true);
    const timer = window.setTimeout(() => setDoors(false), DOOR_MS);
    return () => window.clearTimeout(timer);
  }, [reduced]);

  const gradedRecord = openScan?.verdict ? instantGradeRecord(openScan) : null;
  if (openScan && gradedRecord) {
    return (
      <PostScanProductScreen
        key={gradedRecord.id}
        record={gradedRecord}
        catalog={catalog}
        findRecord={(id) => catalog.find((row) => row.id === id)}
        onOpenProduct={onOpenProduct}
        onBack={() => setOpenScan(null)}
        saved
        onToggleSaved={() => {
          const next = toggleSavedScanId(openScan.id);
          if (!next.saved) onUnsave(openScan.id);
          return next.saved;
        }}
        photoNote={instantGradePhotoNote(openScan)}
        omitAlternatives
      />
    );
  }

  if (openScan) {
    return (
      <div style={{ background: CANVAS, minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
        <InstantGradeResult
          upc={openScan.upc}
          title={openScan.title}
          verdict={openScan.verdict}
          blocked={openScan.blocked ?? []}
          identity={openScan.identity ?? null}
          photos={{
            front: openScan.front,
            ingredients: openScan.ingredients,
            facts: openScan.facts,
          }}
          catalog={catalog}
          saved
          showPhotos
          onToggleSaved={() => {
            toggleSavedScanId(openScan.id);
            onUnsave(openScan.id);
            setOpenScan(null);
          }}
          onBack={() => setOpenScan(null)}
          onOpenProduct={onOpenProduct}
        />
      </div>
    );
  }

  return (
    <div style={{
      background: CANVAS,
      minHeight: '100%',
      width: '100%',
      maxWidth: '100%',
      overflowX: 'hidden',
      padding: '0.95rem 0.55rem 6.75rem',
      boxSizing: 'border-box',
      fontFamily: 'var(--font-inter), sans-serif',
      position: 'relative',
    }}>
      <style>{`
        .kyr-shelf-scroll::-webkit-scrollbar { display: none; }
        .kyr-cabinet-jump::-webkit-scrollbar { display: none; }
      `}</style>
      {doors ? <CabinetDoors /> : null}
      <h1 style={{
        margin: 0,
        color: '#1a2e27',
        fontSize: '1.45rem',
        fontWeight: 750,
        letterSpacing: '-0.03em',
        lineHeight: 1.1,
      }}>
        My Cabinet
      </h1>
      <div style={{ height: 1, background: '#e4ddd2', margin: '0.55rem 0 0.75rem' }} />
      {showJump ? (
        <div style={{ marginBottom: 12 }}>
          <div style={{
            color: '#5a635e',
            fontSize: 12,
            fontWeight: 650,
            lineHeight: 1.2,
            marginBottom: 6,
          }}>
            Jump to shelf
          </div>
          <div
            className="kyr-cabinet-jump"
            style={{
              display: 'flex',
              gap: 8,
              overflowX: 'auto',
              overflowY: 'hidden',
              width: '100%',
              maxWidth: '100%',
              minWidth: 0,
              scrollbarWidth: 'none',
            }}
          >
            {shelves.map((shelf) => {
              const selected = activeId === shelf.id;
              return (
                <button
                  key={shelf.id}
                  type="button"
                  aria-current={selected ? 'true' : undefined}
                  onClick={() => {
                    setActiveShelf(shelf.id);
                    document.getElementById(shelf.id)?.scrollIntoView({
                      behavior: reduced ? 'auto' : 'smooth',
                      block: 'start',
                    });
                  }}
                  style={{
                    flexShrink: 0,
                    background: selected ? BRAND_GREEN : '#faf7f2',
                    color: selected ? '#fff' : '#2b2a27',
                    border: `1px solid ${selected ? BRAND_GREEN : '#e2ddd3'}`,
                    borderRadius: 8,
                    padding: '0.32rem 0.72rem',
                    fontWeight: 650,
                    fontSize: '0.75rem',
                    fontFamily: 'inherit',
                    cursor: 'pointer',
                  }}
                >
                  {shelf.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      <OakFrame>
          {shelves.length === 0 ? (
            <div style={{ position: 'relative', minHeight: 460 }}>
              <div style={{ padding: '1.4rem 0.85rem 0.35rem' }}>
                <EmptyBay />
                <EmptyBay />
                <EmptyBay />
              </div>
              <div style={{
                position: 'absolute',
                left: '50%',
                top: '46%',
                transform: 'translate(-50%, -50%)',
                width: 'min(18.5rem, 86%)',
                boxSizing: 'border-box',
                background: 'rgba(250, 247, 242, 0.94)',
                border: '1px solid rgba(90, 60, 30, 0.16)',
                boxShadow: '0 10px 24px rgba(62, 38, 16, 0.16)',
                borderRadius: 16,
                padding: '1.15rem 1.15rem',
                textAlign: 'center',
                color: '#1c1917',
                fontSize: '0.98rem',
                fontWeight: 600,
                lineHeight: 1.5,
              }}>
                Tap{' '}
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  aria-label="star"
                  role="img"
                  style={{ display: 'inline-block', verticalAlign: '-0.2em' }}
                >
                  <path
                    d="M12 3.6l2.35 4.76 5.25.76-3.8 3.7.9 5.23L12 15.58 7.3 18.05l.9-5.23-3.8-3.7 5.25-.76L12 3.6z"
                    fill="#1b4332"
                    stroke="#1b4332"
                    strokeWidth="1.4"
                    strokeLinejoin="round"
                  />
                </svg>
                {' '}on any product to save it to your cabinet.
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {shelves.map((shelf) => (
                <ShelfBay
                  key={shelf.id}
                  shelf={shelf}
                  onOpenProduct={onOpenProduct}
                  onOpenScan={setOpenScan}
                />
              ))}
            </div>
          )}
      </OakFrame>
    </div>
  );
}
