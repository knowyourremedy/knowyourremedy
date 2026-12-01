'use client';

import { useEffect, useMemo, useState } from 'react';
import type { RatingRecord } from '@/lib/ratingRecord';
import {
  brandBandColor,
  buildCabinetShelves,
  cabinetJumpBarVisible,
  cabinetScanFace,
  cabinetVerdictStyle,
  containerShape,
  type CabinetShelf,
  type CabinetShelfItem,
} from '@/lib/scan/cabinetShelves';
import { ensureStarredScansStored, toggleSavedScanId, type PreviouslyScannedItem } from '@/lib/scan-preview/previewClient';
import { InstantGradeResult } from './InstantGradeFlow';
import CabinetContainer from './CabinetContainer';

const BRAND_GREEN = '#2d4a3e';
const CANVAS = '#faf7f2';
const DOOR_MS = 1000;

const WOOD_FRAME = `
  repeating-linear-gradient(92deg, rgba(92, 58, 28, 0.16) 0 2px, transparent 2px 8px),
  repeating-linear-gradient(180deg, rgba(255, 236, 210, 0.16) 0 1px, transparent 1px 5px),
  linear-gradient(180deg, #e6cfa6 0%, #c49658 16%, #8d5c30 48%, #d7b27a 54%, #7a4e28 100%)
`;

const SHELF_BOARD = 'linear-gradient(180deg, #f0d7b0 0%, #d2a56a 28%, #a8743e 62%, #7d542c 100%)';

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

function CabinetDoors({ fading }: { fading: boolean }) {
  return (
    <div
      className="kyr-cabinet-doors"
      aria-hidden="true"
      style={{
        position: 'sticky',
        top: 0,
        height: 'min(78vh, 640px)',
        marginBottom: 'calc(min(78vh, 640px) * -1)',
        zIndex: 6,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        animation: fading ? `kyr-cabinet-fade ${DOOR_MS}ms ease forwards` : undefined,
      }}
    >
      <style>{`
        @keyframes kyr-cabinet-door-left {
          0% { transform: perspective(900px) rotateY(0deg); }
          78% { transform: perspective(900px) rotateY(-108deg); }
          100% { transform: perspective(900px) rotateY(-108deg); }
        }
        @keyframes kyr-cabinet-door-right {
          0% { transform: perspective(900px) rotateY(0deg); }
          78% { transform: perspective(900px) rotateY(108deg); }
          100% { transform: perspective(900px) rotateY(108deg); }
        }
        @keyframes kyr-cabinet-fade {
          0%, 70% { opacity: 1; }
          100% { opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .kyr-cabinet-doors { display: none !important; }
        }
      `}</style>
      <div style={{
        width: 'min(340px, 92%)',
        height: 390,
        position: 'relative',
        borderRadius: 18,
        padding: 12,
        background: WOOD_FRAME,
        boxShadow: 'inset 0 1px 0 rgba(255,244,220,0.65), inset 0 -3px 0 rgba(70,40,16,0.28), 0 16px 28px rgba(70,42,18,0.2)',
      }}>
        <div style={{
          position: 'absolute',
          inset: 12,
          borderRadius: 10,
          background: 'linear-gradient(180deg, #ece4d6, #e8dfd0)',
          boxShadow: 'inset 0 10px 18px rgba(70,48,22,0.16)',
        }} />
        <div style={{ position: 'absolute', inset: 12, display: 'flex', perspective: 900 }}>
          <Door side="left" />
          <Door side="right" />
        </div>
      </div>
    </div>
  );
}

function Door({ side }: { side: 'left' | 'right' }) {
  const left = side === 'left';
  return (
    <div style={{
      flex: 1,
      transformOrigin: left ? 'left center' : 'right center',
      animation: `${left ? 'kyr-cabinet-door-left' : 'kyr-cabinet-door-right'} ${DOOR_MS}ms ease-in-out forwards`,
      position: 'relative',
      borderRadius: left ? '10px 0 0 10px' : '0 10px 10px 0',
      background: WOOD_FRAME,
      boxShadow: left
        ? 'inset -10px 0 12px rgba(70,40,16,0.18), inset 0 1px 0 rgba(255,244,220,0.4)'
        : 'inset 10px 0 12px rgba(70,40,16,0.18), inset 0 1px 0 rgba(255,244,220,0.4)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: left ? 'flex-end' : 'flex-start',
      padding: left ? '0 14px 0 0' : '0 0 0 14px',
    }}>
      <div style={{
        width: '72%',
        height: '78%',
        borderRadius: 8,
        boxShadow: 'inset 0 0 0 7px rgba(120, 78, 40, 0.35), inset 0 0 0 9px rgba(255, 236, 210, 0.25)',
      }} />
      <span style={{
        position: 'absolute',
        top: '50%',
        marginTop: -21,
        left: left ? undefined : 16,
        right: left ? 16 : undefined,
        width: 7,
        height: 42,
        borderRadius: 4,
        background: 'linear-gradient(90deg, #8a6a32, #f3e2b0 42%, #b08a45 70%, #6e5324)',
        boxShadow: '0 1px 2px rgba(70,42,18,0.35)',
      }} />
    </div>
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
            gap: 8,
            overflowX: 'auto',
            overflowY: 'hidden',
            WebkitOverflowScrolling: 'touch',
            scrollSnapType: 'x proximity',
            padding: '0.15rem 0.35rem 0.35rem',
            scrollbarWidth: 'none',
          }}
        >
          {shelf.items.map((item) => {
            const face = item.kind === 'product'
              ? { brand: item.record.brand, productName: item.record.productName, form: item.record.form, verdict: item.record.verdict }
              : { ...cabinetScanFace(item.scan), verdict: item.scan.verdict };
            const verdict = cabinetVerdictStyle(face.verdict);
            const shape = containerShape(face.form);
            return (
              <div key={itemKey(item)} style={{ flexShrink: 0, width: 90, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <CabinetContainer
                  shape={shape}
                  band={brandBandColor(face.brand)}
                  brand={face.brand}
                  productName={face.productName}
                  form={face.form}
                  label={`${face.brand} ${face.productName}`.trim()}
                  onOpen={() => {
                    if (item.kind === 'product') onOpenProduct(item.record.id);
                    else onOpenScan(item.scan);
                  }}
                />
                <span style={{
                  marginTop: 2,
                  position: 'relative',
                  zIndex: 2,
                  background: verdict.background,
                  color: verdict.color,
                  borderRadius: 999,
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
          })}
        </div>
        {hint ? (
          <div aria-hidden="true" style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 18,
            zIndex: 3,
            width: 36,
            pointerEvents: 'none',
            background: 'linear-gradient(90deg, rgba(232,223,208,0), rgba(232,223,208,0.96))',
          }} />
        ) : null}
        <div aria-hidden="true" style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 1,
          height: 18,
          background: SHELF_BOARD,
          boxShadow: '0 8px 10px rgba(70,42,18,0.16), inset 0 1px 0 rgba(255,244,220,0.45)',
        }} />
      </div>
    </section>
  );
}

function EmptyBay() {
  return (
    <div style={{ flexShrink: 0, position: 'relative', minHeight: 92 }}>
      <div aria-hidden="true" style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 16,
        background: SHELF_BOARD,
        boxShadow: '0 8px 10px rgba(70,42,18,0.16), inset 0 1px 0 rgba(255,244,220,0.45)',
      }} />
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
      {doors ? <CabinetDoors fading /> : null}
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
        padding: 8,
        boxSizing: 'border-box',
        background: WOOD_FRAME,
        boxShadow: 'inset 0 1px 0 rgba(255,244,220,0.6), inset 0 -3px 0 rgba(70,40,16,0.28), 0 12px 24px rgba(70,42,18,0.16)',
      }}>
        <div style={{
          position: 'relative',
          borderRadius: 12,
          background: 'linear-gradient(180deg, #ece4d6 0%, #e8dfd0 100%)',
          boxShadow: 'inset 0 10px 18px rgba(70,48,22,0.16), inset 0 -8px 14px rgba(70,48,22,0.06)',
          overflow: 'hidden',
        }}>
          <div aria-hidden="true" style={{ position: 'absolute', top: 18, bottom: 18, left: 7, width: 8, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            {[0, 1, 2].map((hinge) => (
              <span key={hinge} style={{
                width: 8,
                height: 22,
                borderRadius: 2,
                background: 'linear-gradient(90deg, #8a6a32, #f3e2b0 45%, #a17c3d)',
                boxShadow: '0 1px 1px rgba(70,42,18,0.25)',
              }} />
            ))}
          </div>
          {shelves.length === 0 ? (
            <div style={{ padding: '0.85rem 0.85rem 0.35rem 1.15rem' }}>
              <p style={{
                margin: '0.15rem 0 0.85rem',
                textAlign: 'center',
                color: '#3d3428',
                fontWeight: 700,
                fontSize: '0.92rem',
                lineHeight: 1.45,
              }}>
                Star any product from Search, or after a scan, and it will stand on these shelves.
              </p>
              <EmptyBay />
              <EmptyBay />
              <EmptyBay />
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
