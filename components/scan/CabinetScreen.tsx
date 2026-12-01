'use client';

import { useEffect, useMemo, useState } from 'react';
import type { RatingRecord } from '@/lib/ratingRecord';
import {
  buildCabinetShelves,
  cabinetJumpBarVisible,
  cabinetScanFace,
  cabinetShelfLabels,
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
const PLANK_HEIGHT = 79;
const PLANK_LIP = 47;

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

function ShelfPlank() {
  return (
    <div aria-hidden="true" style={{
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 1,
      height: PLANK_HEIGHT,
      backgroundImage: 'url(/cabinet/shelf-plank.webp)',
      backgroundRepeat: 'repeat-x',
      backgroundSize: 'auto 79px',
      backgroundPosition: 'left bottom',
      pointerEvents: 'none',
      filter: 'drop-shadow(0 8px 8px rgba(70, 42, 18, 0.2))',
    }} />
  );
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
  const [hint, setHint] = useState(shelf.items.length > 3);
  return (
    <section id={shelf.id} style={{ flexShrink: 0, scrollMarginTop: 8, position: 'relative' }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        padding: '0.55rem 0.7rem 0.35rem',
      }}>
        <div style={{
          background: 'rgba(255,252,247,0.88)',
          color: '#1a2e27',
          border: '1px solid rgba(90, 60, 30, 0.14)',
          boxShadow: '0 2px 6px rgba(70,42,18,0.08)',
          borderRadius: 999,
          padding: '0.28rem 0.72rem',
          fontWeight: 800,
          fontSize: '0.84rem',
          letterSpacing: '0.01em',
        }}>
          {shelf.label}
          <span style={{ color: '#6b4b2a', fontWeight: 800 }}>{` · ${shelf.items.length}`}</span>
        </div>
        {hint ? (
          <div style={{
            flexShrink: 0,
            background: 'rgba(255,252,247,0.88)',
            color: '#6b4b2a',
            border: '1px solid #e5d7c3',
            borderRadius: 999,
            padding: '0.16rem 0.5rem',
            fontSize: '0.68rem',
            fontWeight: 800,
          }}>
            Swipe →
          </div>
        ) : null}
      </div>
      <div style={{ position: 'relative' }}>
        <div
          className="kyr-shelf-scroll"
          onScroll={(event) => {
            if (event.currentTarget.scrollLeft > 8) setHint(false);
          }}
          style={{
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            alignItems: 'flex-end',
            gap: 6,
            overflowX: 'auto',
            overflowY: 'hidden',
            WebkitOverflowScrolling: 'touch',
            scrollSnapType: 'x proximity',
            padding: '0.15rem 0.35rem 0',
            scrollbarWidth: 'none',
          }}
        >
          {(() => {
            const faces = shelf.items.map((item) => item.kind === 'product'
              ? { brand: item.record.brand, productName: item.record.productName, form: item.record.form, verdict: item.record.verdict }
              : { ...cabinetScanFace(item.scan), verdict: item.scan.verdict });
            const labels = cabinetShelfLabels(faces);
            return faces.map((face, index) => {
            const item = shelf.items[index];
            const verdict = cabinetVerdictStyle(face.verdict);
            const shape = containerShape({
              form: face.form,
              productName: face.productName,
              brand: face.brand,
            });
            const pellet = shape === 'pellet-tube' ? pelletTubeLabel(face) : null;
            return (
              <div key={itemKey(item)} style={{
                flexShrink: 0,
                width: 106,
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                paddingBottom: PLANK_LIP,
                zIndex: 2,
              }}>
                <CabinetContainer
                  shape={shape}
                  brand={face.brand}
                  brandLine={pellet?.remedy ?? labels[index].brand}
                  eyebrow={pellet?.eyebrow}
                  subtitle={labels[index].subtitle}
                  label={`${face.brand} ${face.productName}`.trim()}
                  onOpen={() => {
                    if (item.kind === 'product') onOpenProduct(item.record.id);
                    else onOpenScan(item.scan);
                  }}
                />
                <span style={{
                  position: 'absolute',
                  left: '50%',
                  bottom: 14,
                  transform: 'translateX(-50%)',
                  zIndex: 3,
                  background: verdict.background,
                  color: verdict.color,
                  borderRadius: 999,
                  border: face.verdict === 'caution' ? '1.5px solid rgba(255, 255, 255, 0.92)' : '1.5px solid transparent',
                  boxShadow: face.verdict === 'caution'
                    ? '0 2px 5px rgba(0, 0, 0, 0.38)'
                    : '0 1px 3px rgba(0, 0, 0, 0.28)',
                  padding: '0.1rem 0.42rem',
                  fontSize: '0.62rem',
                  fontWeight: 800,
                  lineHeight: 1.3,
                  whiteSpace: 'nowrap',
                }}>
                  {verdict.label}
                </span>
              </div>
            );
            });
          })()}
        </div>
        {hint ? (
          <div aria-hidden="true" style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: PLANK_LIP,
            zIndex: 3,
            width: 36,
            pointerEvents: 'none',
            background: 'linear-gradient(90deg, rgba(232,223,208,0), rgba(232,223,208,0.96))',
          }} />
        ) : null}
        <ShelfPlank />
      </div>
    </section>
  );
}

function EmptyBay() {
  return (
    <div style={{ flexShrink: 0, position: 'relative', minHeight: PLANK_HEIGHT }}>
      <ShelfPlank />
    </div>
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
  const showJump = cabinetJumpBarVisible(shelves.length);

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
      padding: '0.85rem 0.4rem 5.5rem',
      boxSizing: 'border-box',
      fontFamily: 'var(--font-inter), sans-serif',
      position: 'relative',
    }}>
      <style>{`
        .kyr-shelf-scroll::-webkit-scrollbar { display: none; }
        .kyr-cabinet-jump::-webkit-scrollbar { display: none; }
      `}</style>
      {doors ? <CabinetDoors /> : null}
      {showJump ? (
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
            marginBottom: 10,
            scrollbarWidth: 'none',
          }}
        >
          {shelves.map((shelf) => {
            const selected = activeShelf === shelf.id;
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
                  background: selected ? BRAND_GREEN : '#fff',
                  color: selected ? '#fff' : BRAND_GREEN,
                  border: `1px solid ${BRAND_GREEN}`,
                  borderRadius: 999,
                  padding: '0.28rem 0.7rem',
                  fontWeight: 700,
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
      ) : null}
      <div style={{
        width: '100%',
        maxWidth: '100%',
        overflow: 'hidden',
        borderRadius: 18,
        boxSizing: 'border-box',
        backgroundImage: 'url(/cabinet/wood-back.webp)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        boxShadow: 'inset 0 14px 24px rgba(62, 38, 16, 0.28), 0 12px 24px rgba(70,42,18,0.16)',
      }}>
        <div style={{
          position: 'relative',
          overflow: 'hidden',
        }}>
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
            <div style={{ display: 'flex', flexDirection: 'column', paddingLeft: 6 }}>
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
        </div>
      </div>
    </div>
  );
}
