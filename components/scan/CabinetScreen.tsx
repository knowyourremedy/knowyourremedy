'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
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
import { ensureStarredScansStored, rememberScanPackageShape, toggleSavedScanId, type PreviouslyScannedItem } from '@/lib/scan-preview/previewClient';
import { packageShapeFromPhoto } from '@/lib/scan/packageFromPhoto';
import type { ContainerShape } from '@/lib/scan/cabinetShelves';
import { stripLeadingBrand } from '@/lib/scan/displayName';
import { instantGradePhotoNote, instantGradeRecord } from '@/lib/scan/instantGradeRecord';
import { InstantGradeResult } from './InstantGradeFlow';
import PostScanProductScreen from './PostScanProductScreen';
import DogSavedScanScreen from './DogSavedScanScreen';
import { isDogRecordId } from '@/lib/scan/dog/dogRecord';
import { presentDogScan, presentDogScans } from '@/lib/scan/dog/dogScanGrade';
import CabinetContainer from './CabinetContainer';
import AddFamilyMemberModal from '@/components/account/AddFamilyMemberModal';
import { useFamilyProfiles } from '@/components/account/FamilyProfileControls';
import { ownerCabinetName } from '@/lib/account/cabinetLinks';
import AddDogModal from '@/components/dog/AddDogModal';
import EditDogModal from '@/components/dog/EditDogModal';
import DogWeightCheckInCard from '@/components/dog/DogWeightCheckInCard';
import { confirmDogWeight, dogGrowingColumnsReady, updateDogProfile } from '@/lib/account/familyStore';
import { dogWeightCheckInDismissKey, dogWeightCheckInDue, dogWeightUpdatedToast } from '@/lib/account/dogWeightCheckIn';
import { Paw } from '@/components/dog/DogStrip';
import { GuideDogArt } from '@/components/app/GuideHouseholdArt';
import { dismissDogReminder, dogReminderDismissed } from '@/lib/account/guideStore';
import { chooseFamilyProfile } from '@/lib/account/familyStore';
import DeleteCabinetSheet from './DeleteCabinetSheet';
import EditChildBirthYear from '@/components/account/EditChildBirthYear';
import EditOwnerCabinet from '@/components/account/EditOwnerCabinet';
import { ChildAgePill } from '@/components/account/ChildAgeNotice';
import { childAgeGuard, formatChildAge, labelAgeMismatch } from '@/lib/account/childAge';

function dogWeightCheckInDismissed(profileId: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(dogWeightCheckInDismissKey(profileId)) === '1';
  } catch {
    return false;
  }
}

function PersonPlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3.8 18.2c.6-2.8 2.6-4.3 5.2-4.3s4.6 1.5 5.2 4.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M17 8v6M14 11h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function roleLabel(relationship: string | null | undefined): string {
  if (relationship === 'self') return 'Self';
  if (relationship === 'spouse') return 'Spouse';
  if (relationship === 'parent') return 'Parent';
  if (relationship === 'sibling') return 'Sibling';
  if (relationship === 'other') return 'Other';
  return 'Self';
}

const BRAND_GREEN = '#2d4a3e';
const CANVAS = '#faf7f2';
const DOOR_MS = 1000;
const LIP = 21;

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

const OAK_H = '/cabinet/oak-grain-h.webp';
const OAK_V = '/cabinet/oak-grain-v.webp';
const RAIL = 15;

function ShelfLip() {
  return (
    <div aria-hidden="true" style={{
      position: 'relative',
      zIndex: 5,
      height: LIP,
    }}>
      <div style={{
        height: 5,
        backgroundImage: `linear-gradient(180deg, rgba(255,236,214,0.55), rgba(255,236,214,0.05)), url(${OAK_H})`,
        backgroundRepeat: 'repeat-x',
        backgroundSize: 'auto 100%',
        boxShadow: 'inset 0 1px 0 rgba(255,244,226,0.85)',
      }} />
      <div style={{
        height: LIP - 5,
        backgroundImage: `linear-gradient(180deg, rgba(40,22,8,0.18), rgba(40,22,8,0.34)), url(${OAK_H})`,
        backgroundRepeat: 'repeat-x',
        backgroundSize: 'auto 100%',
      }} />
      <span style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: '100%',
        height: 28,
        background: 'linear-gradient(180deg, rgba(26,14,4,0.34), rgba(26,14,4,0))',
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
  return (
    <div aria-hidden="true" style={{
      ...style,
      backgroundImage: `url(${vertical ? OAK_V : OAK_H})`,
      backgroundRepeat: vertical ? 'repeat-y' : 'repeat-x',
      backgroundSize: vertical ? '100% auto' : 'auto 100%',
      backgroundPosition: 'center',
    }} />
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
      filter: 'drop-shadow(0 14px 18px rgba(36,22,10,0.22))',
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
        background: '#efe6d5',
        boxShadow: 'inset 0 0 0 3px rgba(62,36,14,0.34), inset 0 28px 22px -6px rgba(26,14,4,0.34), inset 16px 0 18px -6px rgba(26,14,4,0.2), inset -16px 0 18px -6px rgba(26,14,4,0.2)',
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
      width: 16,
      height: 40,
      zIndex: 4,
      pointerEvents: 'none',
      filter: left ? 'drop-shadow(2px 2px 2px rgba(26,14,4,0.28))' : 'drop-shadow(-2px 2px 2px rgba(26,14,4,0.28))',
    }}>
      <span style={{
        position: 'absolute',
        top: 2,
        bottom: 2,
        left: 0,
        width: 7,
        borderRadius: '1px 0 0 1px',
        background: 'linear-gradient(90deg, #947648, #d8c091 70%, #b89b6a)',
      }} />
      <span style={{
        position: 'absolute',
        top: 1,
        bottom: 1,
        left: 6.5,
        width: 3,
        borderRadius: 2,
        background: 'linear-gradient(90deg, #6d5430, #b89b6a 55%, #6d5430)',
      }} />
      <span style={{
        position: 'absolute',
        top: 2,
        bottom: 2,
        right: 0,
        width: 7,
        borderRadius: '0 1px 1px 0',
        background: 'linear-gradient(90deg, #b89b6a, #d8c091 30%, #947648)',
      }} />
      <span style={{ position: 'absolute', top: 7, left: 2, width: 2.5, height: 2.5, borderRadius: '50%', background: '#5c4524', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35)' }} />
      <span style={{ position: 'absolute', bottom: 7, left: 2, width: 2.5, height: 2.5, borderRadius: '50%', background: '#5c4524', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35)' }} />
      <span style={{ position: 'absolute', top: 7, right: 2, width: 2.5, height: 2.5, borderRadius: '50%', background: '#5c4524', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35)' }} />
      <span style={{ position: 'absolute', bottom: 7, right: 2, width: 2.5, height: 2.5, borderRadius: '50%', background: '#5c4524', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35)' }} />
    </span>
  );
}

function VerdictMark({ verdict }: { verdict: 'clean' | 'caution' | 'avoid' | null }) {
  if (verdict === 'clean') {
    return (
      <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4.5 13.5C6 8 10 4.5 19 3.2 17.2 10 13.5 16.5 6.2 19.2 5.2 16.8 4.6 15 4.5 13.5z" fill="#fff" />
        <path d="M8.2 13.6c1.6-1.5 3.4-2.8 6.4-3.8" fill="none" stroke="#3a6343" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }
  if (verdict === 'caution') {
    return (
      <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.6l7.2 2.9v6.4c0 4.7-3.1 7.8-7.2 9.5-4.1-1.7-7.2-4.8-7.2-9.5V5.5L12 2.6z" fill="#c6932b" />
        <path d="M8.3 12.2l2.4 2.4 5-5.1" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (verdict === 'avoid') {
    return (
      <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8.4" fill="#c93b33" />
        <path d="M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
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
  dimmed,
  scrollMarginTop,
  onOpenProduct,
  onOpenScan,
  onUnsave,
}: {
  shelf: CabinetShelf;
  dimmed: boolean;
  scrollMarginTop: number;
  onOpenProduct: (id: string) => void;
  onOpenScan: (scan: PreviouslyScannedItem) => void;
  onUnsave: (id: string) => void;
}) {
  const rows: CabinetShelfItem[][] = [];
  for (let index = 0; index < shelf.items.length; index += 3) rows.push(shelf.items.slice(index, index + 3));
  const faces = shelf.items.map((item) => item.kind === 'product'
    ? {
      brand: item.record.brand,
      productName: item.record.productName,
      form: item.record.form,
      verdict: item.record.verdict,
      notRated: item.record.honestNote === 'Not rated yet',
      extra: item.record.activeIngredients.map((active) => [active.name, active.strength].filter(Boolean).join(' ')).join(' '),
    }
    : { ...cabinetScanFace(item.scan), verdict: item.scan.verdict, notRated: item.scan.honestNote === 'Not rated yet', extra: '' });
  const labels = cabinetShelfLabels(faces);
  return (
    <div style={{ opacity: dimmed ? 0.36 : 1, transition: 'opacity 220ms ease' }}>
      {rows.map((row, rowIndex) => (
        <section
          key={`${shelf.id}-${rowIndex}`}
          id={rowIndex === 0 ? shelf.id : undefined}
          style={{
            position: 'relative',
            scrollMarginTop,
            background: 'radial-gradient(ellipse at 50% 38%, #f7f0e4 0%, #efe6d5 56%, #e5d8c3 100%)',
            boxShadow: 'inset 0 16px 18px -10px rgba(26,14,4,0.38), inset 12px 0 14px -10px rgba(26,14,4,0.28), inset -12px 0 14px -10px rgba(26,14,4,0.28)',
          }}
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
              const verdict = cabinetVerdictStyle(face.verdict, face.notRated);
              const shape = containerShape({
                id: item.kind === 'product' ? item.record.id : undefined,
                form: face.form,
                productName: face.productName,
                brand: face.brand,
                photoShape: item.kind === 'scan' ? face.photoShape : null,
              });
              const pellet = shape === 'pellet-tube' ? pelletTubeLabel(face) : null;
              const detail = cabinetDetailLine({
                productName: face.productName,
                form: face.form,
                extra: face.extra,
              });
              const shownName = stripLeadingBrand(face.productName, face.brand);
              const brandName = face.brand.trim();
              const accessibleName = !brandName || shownName.toLowerCase() === brandName.toLowerCase()
                ? (shownName || brandName)
                : `${brandName} ${shownName}`.trim();
              return (
                <div key={itemKey(item)} style={{
                  minWidth: 0,
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  zIndex: 6,
                }}>
                  <CabinetContainer
                    shape={shape}
                    brand={face.brand}
                    brandLine={pellet?.remedy ?? labels[index].brand}
                    eyebrow={pellet?.eyebrow}
                    subtitle={labels[index].subtitle}
                    detail={pellet ? null : detail}
                    label={accessibleName}
                    onOpen={() => {
                      if (item.kind === 'product') onOpenProduct(item.record.id);
                      else onOpenScan(item.scan);
                    }}
                  />
                  <button
                    type="button"
                    aria-label={`Remove ${face.productName || face.brand} from cabinet`}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      const id = item.kind === 'product' ? item.record.id : item.scan.id;
                      onUnsave(id);
                    }}
                    style={{
                      position: 'absolute',
                      top: 2,
                      right: 2,
                      zIndex: 8,
                      width: 36,
                      height: 36,
                      padding: 0,
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        d="M12 3.6l2.35 4.76 5.25.76-3.8 3.7.9 5.23L12 15.58 7.3 18.05l.9-5.23-3.8-3.7 5.25-.76L12 3.6z"
                        fill={BRAND_GREEN}
                        stroke={BRAND_GREEN}
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <span style={{
                    position: 'absolute',
                    left: '50%',
                    bottom: -16,
                    transform: 'translateX(-50%)',
                    zIndex: 20,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 3,
                    maxWidth: '100%',
                    background: verdict.background,
                    color: verdict.color,
                    border: `1px solid ${verdict.border}`,
                    borderRadius: 999,
                    boxShadow: '0 2px 6px rgba(24, 14, 4, 0.38)',
                    padding: '0.12rem 0.38rem',
                    fontSize: '0.62rem',
                    fontWeight: 700,
                    lineHeight: 1.15,
                    whiteSpace: 'nowrap',
                  }}>
                    <VerdictMark verdict={face.notRated ? null : face.verdict} />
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

function EmptyBay({ children, openHeight = 92 }: { children?: ReactNode; openHeight?: number }) {
  return (
    <section style={{ position: 'relative' }}>
      <BrassHinge side="left" />
      <BrassHinge side="right" />
      <div style={{
        height: openHeight,
        position: 'relative',
        zIndex: 8,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: children ? '0.7rem 0.85rem' : 0,
        boxSizing: 'border-box',
      }}>
        {children}
      </div>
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
  onSearchCatalog,
  showDeals = false,
  onSeeDeal,
  profileName,
  profileIds = [],
  activeProfileId,
  onSwitchProfile,
  savedCounts,
  masterExempt = false,
  onToggleSaved,
  onMoveToCabinet,
  onBlockingSheetChange,
}: {
  saved: RatingRecord[];
  savedScans: PreviouslyScannedItem[];
  catalog: RatingRecord[];
  onOpenProduct: (id: string) => void;
  onUnsave: (id: string) => void;
  onSearchCatalog?: () => void;
  showDeals?: boolean;
  onSeeDeal?: (productId: string) => void;
  profileName?: string | null;
  profileIds?: string[];
  activeProfileId?: string | null;
  onSwitchProfile?: (direction: 1 | -1) => void;
  savedCounts?: Record<string, number>;
  masterExempt?: boolean;
  onToggleSaved?: (id: string) => boolean | 'picker';
  onMoveToCabinet?: (id: string) => void;
  onBlockingSheetChange?: (open: boolean) => void;
}) {
  const reduced = useReducedMotion();
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const canSwipe = profileIds.length >= 2 && Boolean(onSwitchProfile);
  const family = useFamilyProfiles();
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [dogOpen, setDogOpen] = useState(false);
  const [editDog, setEditDog] = useState(false);
  const [editChild, setEditChild] = useState(false);
  const [editOwner, setEditOwner] = useState(false);
  const [weightToast, setWeightToast] = useState<string | null>(null);
  const [dismissedCheckInId, setDismissedCheckInId] = useState<string | null>(null);
  const [dogReminderOff, setDogReminderOff] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const cabinets = family.profiles;
  const activeDog = cabinets.find((cabinet) => cabinet.id === activeProfileId && cabinet.relationship === 'dog') ?? null;
  const activeChild = cabinets.find((cabinet) => cabinet.id === activeProfileId && cabinet.relationship === 'child') ?? null;
  const activeOwner = cabinets.find((cabinet) => cabinet.id === activeProfileId && cabinet.relationship === 'self') ?? null;
  const childGuard = childAgeGuard(activeChild);
  const dogWeight = activeDog?.weight_lbs ?? null;
  const [photoShapes, setPhotoShapes] = useState<Record<string, ContainerShape>>({});
  useEffect(() => {
    let cancelled = false;
    for (const scan of savedScans) {
      if (scan.packageShape || !scan.front || photoShapes[scan.id]) continue;
      void packageShapeFromPhoto(scan.front).then((shape) => {
        if (cancelled || !shape) return;
        setPhotoShapes((current) => current[scan.id] ? current : { ...current, [scan.id]: shape });
        rememberScanPackageShape(scan.id, shape);
      });
    }
    return () => { cancelled = true; };
  }, [savedScans, photoShapes]);
  const shownScans = useMemo(() => {
    const scans = activeDog ? presentDogScans(savedScans, dogWeight) : savedScans;
    return scans.map((scan) => photoShapes[scan.id] && !scan.packageShape ? { ...scan, packageShape: photoShapes[scan.id] } : scan);
  }, [activeDog, dogWeight, savedScans, photoShapes]);
  const multi = cabinets.length >= 2;
  const title = profileName?.trim() ? `${profileName.trim()}'s Cabinet` : 'My Cabinet';
  const deleteTarget = cabinets.find((cabinet) => cabinet.id === activeProfileId && cabinet.relationship !== 'self') ?? null;
  const [doors, setDoors] = useState(true);
  const [activeShelf, setActiveShelf] = useState<string | null>(null);
  const [openScan, setOpenScan] = useState<PreviouslyScannedItem | null>(null);
  const checkItems = useMemo(() => {
    if (!childGuard || childGuard.ageMonths == null) return [];
    const products = saved.filter((record) => labelAgeMismatch(childGuard, record)).map((record) => ({ kind: 'product' as const, record }));
    const scans = shownScans.filter((scan) => labelAgeMismatch(childGuard, catalog.find((record) => record.id === scan.id))).map((scan) => ({ kind: 'scan' as const, scan }));
    return [...products, ...scans];
  }, [catalog, childGuard, saved, shownScans]);
  const shelfSaved = useMemo(() => saved.filter((record) => !checkItems.some((item) => item.kind === 'product' && item.record.id === record.id)), [checkItems, saved]);
  const shelfScans = useMemo(() => shownScans.filter((scan) => !checkItems.some((item) => item.kind === 'scan' && item.scan.id === scan.id)), [checkItems, shownScans]);
  const shelves = useMemo(() => buildCabinetShelves(shelfSaved, shelfScans), [shelfSaved, shelfScans]);
  const showJump = shelves.length >= 2 || cabinetJumpBarVisible(cabinetShelfRowCount(shelves));
  const activeId = shelves.some((shelf) => shelf.id === activeShelf) ? activeShelf : null;

  useEffect(() => {
    ensureStarredScansStored();
  }, [savedScans]);

  useEffect(() => {
    if (!weightToast) return;
    const timer = window.setTimeout(() => setWeightToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [weightToast]);

  useEffect(() => {
    onBlockingSheetChange?.(dogOpen || addOpen || editDog || editChild || editOwner || menuOpen || deleteOpen);
    return () => onBlockingSheetChange?.(false);
  }, [dogOpen, addOpen, editDog, editChild, editOwner, menuOpen, deleteOpen, onBlockingSheetChange]);

  useEffect(() => {
    if (reduced) {
      setDoors(false);
      return;
    }
    setDoors(true);
    const timer = window.setTimeout(() => setDoors(false), DOOR_MS);
    return () => window.clearTimeout(timer);
  }, [reduced]);

  const gradedRecord = useMemo(
    () => (openScan?.verdict && !isDogRecordId(openScan.id) ? instantGradeRecord(openScan) : null),
    // The opened scan object stays put. Rebuild only when the scan id or verdict changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [openScan?.id, openScan?.verdict],
  );
  if (openScan && isDogRecordId(openScan.id)) {
    return (
      <DogSavedScanScreen
        scan={presentDogScan(openScan, dogWeight)}
        dogWeightLbs={dogWeight}
        catalog={catalog}
        findRecord={(id) => catalog.find((row) => row.id === id)}
        saved
        onToggleSaved={() => {
          if (onToggleSaved) return onToggleSaved(openScan.id);
          const next = toggleSavedScanId(openScan.id);
          if (!next.saved) onUnsave(openScan.id);
          return next.saved;
        }}
        onBack={() => setOpenScan(null)}
        onOpenProduct={onOpenProduct}
        onSearchCatalog={onSearchCatalog}
      />
    );
  }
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
          if (onToggleSaved) return onToggleSaved(openScan.id);
          const next = toggleSavedScanId(openScan.id);
          if (!next.saved) onUnsave(openScan.id);
          return next.saved;
        }}
        photoNote={instantGradePhotoNote(openScan)}
        onSearchCatalog={onSearchCatalog}
        showDeals={showDeals}
        onSeeDeal={onSeeDeal}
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
          dogMode={isDogRecordId(openScan.id)}
          onToggleSaved={() => {
            const next = onToggleSaved
              ? onToggleSaved(openScan.id)
              : toggleSavedScanId(openScan.id).saved;
            if (next === 'picker') return;
            if (!onToggleSaved) onUnsave(openScan.id);
            if (!next) setOpenScan(null);
          }}
          onBack={() => setOpenScan(null)}
          onOpenProduct={onOpenProduct}
        />
      </div>
    );
  }

  return (
    <div
      style={{
      background: CANVAS,
      minHeight: '100%',
      width: '100%',
      maxWidth: '100%',
      overflowX: 'clip',
      padding: '0.95rem 0.55rem 6.75rem',
      boxSizing: 'border-box',
      fontFamily: 'var(--font-inter), sans-serif',
      position: 'relative',
      touchAction: canSwipe ? 'pan-y' : undefined,
      }}
      onPointerDown={canSwipe ? (event) => {
        if (event.clientX <= 28) {
          swipe.current = null;
          return;
        }
        swipe.current = { x: event.clientX, y: event.clientY };
      } : undefined}
      onPointerUp={canSwipe ? (event) => {
        const start = swipe.current;
        swipe.current = null;
        if (!start || !onSwitchProfile) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
        onSwitchProfile(dx < 0 ? 1 : -1);
      } : undefined}
      onPointerCancel={canSwipe ? () => { swipe.current = null; } : undefined}
    >
      <style>{`
        .kyr-shelf-scroll::-webkit-scrollbar { display: none; }
        .kyr-cabinet-jump::-webkit-scrollbar { display: none; }
      `}</style>
      {doors ? <CabinetDoors /> : null}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flexWrap: 'wrap' }}>
        {family.userId ? (
          <button type="button" onClick={() => setMenuOpen((open) => !open)} style={{ background: 'transparent', border: 0, padding: 0, color: '#1a2e27', fontSize: '1.45rem', fontWeight: 750, letterSpacing: '-0.03em', lineHeight: 1.1, textAlign: 'left' }}>
            {activeDog ? <Paw size={18} /> : null}{title} ▾
          </button>
        ) : (
          <h1 style={{ margin: 0, color: '#1a2e27', fontSize: '1.45rem', fontWeight: 750, letterSpacing: '-0.03em', lineHeight: 1.1 }}>
            {title}
          </h1>
        )}
        {activeDog ? (
          <>
            <span style={{ background: '#e6edf2', color: '#2b4254', borderRadius: 999, padding: '4px 10px', fontSize: '0.78rem', fontWeight: 700 }}>
              {activeDog.weight_lbs != null ? `${activeDog.weight_lbs} lbs` : 'Weight needed'}
            </span>
            <button type="button" onClick={() => setEditDog(true)} style={{ background: 'transparent', border: 0, color: '#46627a', fontWeight: 700, fontSize: '0.78rem' }}>Edit</button>
          </>
        ) : null}
        {activeChild && childGuard ? (
          <span style={{ display: 'inline-block', background: '#f8efe4', border: '1px solid #e4d3bf', color: '#5c4632', borderRadius: 999, padding: '3px 8px', fontSize: 12, fontWeight: 700 }}>
            {childGuard.name}{formatChildAge(childGuard) ? ` · ${formatChildAge(childGuard)}` : ''}
          </span>
        ) : null}
        {activeChild && family.userId ? (
          <button type="button" onClick={() => setEditChild(true)} style={{ background: 'transparent', border: 0, color: BRAND_GREEN, fontWeight: 700, fontSize: '0.78rem' }}>Edit</button>
        ) : null}
        {activeOwner && family.userId ? (
          <button type="button" onClick={() => setEditOwner(true)} style={{ background: 'transparent', border: 0, color: BRAND_GREEN, fontWeight: 700, fontSize: '0.78rem' }}>Edit</button>
        ) : null}
        </div>
        {family.userId ? (
          <button type="button" onClick={() => setMenuOpen(true)} style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            borderRadius: 999,
            border: multi ? '1.5px solid #d5ccb9' : '1.5px solid #c5d7c8',
            background: multi ? '#fff' : '#e7efe9',
            color: BRAND_GREEN,
            padding: '0.4rem 0.7rem',
            fontWeight: 700,
            fontSize: '0.82rem',
          }}>
            <PersonPlusIcon />
            {multi ? 'Add' : 'Add member'}
          </button>
        ) : null}
      </div>
      {family.userId && !activeDog && !cabinets.some((cabinet) => cabinet.relationship === 'dog') && !dogReminderOff && !dogReminderDismissed(family.userId) && (cabinets.find((cabinet) => cabinet.id === activeProfileId)?.relationship ?? 'self') === 'self' ? (
        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: '45px minmax(0,1fr)', gridTemplateRows: 'auto auto', columnGap: 10, rowGap: 7, marginTop: 12, padding: '11px 12px 11px 11px', background: 'linear-gradient(120deg,#e2ecd9,#edf1df)', border: '1.5px solid #9fb69b', borderRadius: 17, boxShadow: '0 3px 9px rgba(47,74,58,.07)' }}>
          <span style={{ gridColumn: 1, gridRow: '1 / span 2', width: 45, height: 45, borderRadius: '50%', background: '#f4d47f', border: '2px solid #fffaf0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <GuideDogArt size={36} />
          </span>
          <p style={{ gridColumn: 2, gridRow: 1, margin: 0, paddingRight: 20, fontSize: 13.5, lineHeight: 1.36, color: '#2c4033' }}>
            <strong style={{ fontWeight: 800, color: '#233f30' }}>Have a dog?</strong> We grade dog supplements and treats too.
          </p>
          <button type="button" onClick={() => setDogOpen(true)} style={{ gridColumn: 2, gridRow: 2, justifySelf: 'end', border: 0, borderRadius: 999, background: '#2F4A3A', color: '#fff', fontWeight: 750, fontSize: 12.5, padding: '7px 14px' }}>Add a dog</button>
          <button type="button" aria-label="Dismiss" onClick={() => { dismissDogReminder(family.userId!); setDogReminderOff(true); }} style={{ position: 'absolute', top: 5, right: 5, width: 28, height: 28, border: 0, borderRadius: '50%', background: 'rgba(255,255,255,.65)', color: '#526557', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      ) : null}
      {multi ? (
        <>
          <div aria-hidden="true" style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            {profileIds.map((id) => (
              <span key={id} style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: id === activeProfileId ? BRAND_GREEN : '#d5ccb9',
              }} />
            ))}
          </div>
          <p style={{ margin: '6px 0 0', color: '#6b756f', fontSize: '0.78rem' }}>{cabinets.length} Cabinets · swipe to switch</p>
        </>
      ) : (
        <p style={{ margin: '6px 0 0', color: '#6b756f', fontSize: '0.78rem' }}>Separate Cabinets for spouse & kids under 18</p>
      )}
      {activeDog ? (
        <p style={{ margin: '6px 0 0', color: '#5b6f7e', fontSize: '0.78rem' }}>Dog Cabinet · grades use {activeDog.name}&apos;s weight when a dose limit applies</p>
      ) : null}
      {activeDog && family.profiles.filter((profile) => profile.relationship === 'dog').length > 1 ? (
        <p style={{ margin: '6px 0 0', color: '#5b6f7e', fontSize: '0.75rem' }}>Grades depend on weight. If you have more than one dog, pick the one you&apos;re giving it to.</p>
      ) : null}
      {activeDog && family.userId && dogGrowingColumnsReady() && dismissedCheckInId !== activeDog.id && !dogWeightCheckInDismissed(activeDog.id) && dogWeightCheckInDue({
        isGrowing: activeDog.is_growing,
        weightUpdatedAt: activeDog.weight_updated_at,
      }) && activeDog.weight_lbs != null && activeDog.weight_updated_at ? (
        <DogWeightCheckInCard
          name={activeDog.name}
          weightLbs={activeDog.weight_lbs}
          weightUpdatedAt={activeDog.weight_updated_at}
          onUpdate={async (weightLbs) => {
            const ok = await updateDogProfile(family.userId!, activeDog.id, activeDog.name, weightLbs, activeDog.is_growing === true);
            if (ok) setWeightToast(dogWeightUpdatedToast(activeDog.name, weightLbs));
            return ok;
          }}
          onSameWeight={async () => confirmDogWeight(family.userId!, activeDog.id)}
          onDismiss={() => {
            try { window.sessionStorage.setItem(dogWeightCheckInDismissKey(activeDog.id), '1'); } catch { /* Session storage is optional. */ }
            setDismissedCheckInId(activeDog.id);
          }}
        />
      ) : null}
      {childGuard?.birthYearMissing ? (
        <div style={{ marginTop: 10, background: '#fff8ee', border: '1px solid #ead7bc', borderRadius: 12, padding: '0.7rem 0.8rem' }}>
          <p style={{ margin: 0, color: '#5c4632', fontSize: '0.82rem', lineHeight: 1.4 }}>Add {childGuard.name}&apos;s birth month and year so we can check age labels. Grades stay the same.</p>
          {family.userId ? (
            <button type="button" onClick={() => setEditChild(true)} style={{ marginTop: 6, background: 'transparent', border: 0, padding: 0, color: BRAND_GREEN, fontWeight: 750, fontSize: '0.8rem' }}>Add birth month and year</button>
          ) : null}
        </div>
      ) : null}
      {weightToast ? (
        <div role="status" style={{ marginTop: 10, background: '#2d4a3e', color: '#fff', borderRadius: 10, padding: '0.65rem 0.8rem', fontSize: '0.82rem', fontWeight: 600 }}>
          {weightToast}
        </div>
      ) : null}
      {menuOpen && family.userId ? (
        <div data-cabinet-menu="" style={{ marginTop: 8, background: '#fff', border: '1px solid #e4ddd2', borderRadius: 14, padding: '0.7rem', maxHeight: 'min(52vh, 360px)', overflowY: 'auto' }}>
          <p style={{ margin: '0 0 8px', fontSize: '0.68rem', letterSpacing: '0.08em', fontWeight: 750, color: '#6b756f' }}>YOUR HOUSEHOLD CABINETS</p>
          {cabinets.map((cabinet) => {
            const child = cabinet.relationship === 'child';
            const childAge = child ? formatChildAge(childAgeGuard(cabinet)) : null;
            const role = cabinet.relationship === 'dog' ? 'Dog' : child ? `${cabinet.name}${childAge ? ` · ${childAge}` : ' · Under 18'}` : `Adult · ${roleLabel(cabinet.relationship)}`;
            const count = savedCounts?.[cabinet.id] ?? 0;
            const label = cabinet.relationship === 'self' && !ownerCabinetName(cabinet.name) ? 'My Cabinet' : `${cabinet.name}'s Cabinet`;
            return (
              <button key={cabinet.id} type="button" onClick={() => { chooseFamilyProfile(cabinet.id); setMenuOpen(false); }} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, background: 'transparent', border: 0, padding: '0.45rem 0', textAlign: 'left' }}>
                <span style={{ width: 32, height: 32, borderRadius: '50%', background: '#e7efe9', color: BRAND_GREEN, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>{cabinet.name.trim().charAt(0).toUpperCase() || '?'}</span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: '#1a2e27' }}>{cabinet.relationship === 'dog' ? <Paw size={14} /> : null}{label}</span>
                  <span style={{ display: 'block', fontSize: '0.72rem', color: '#6b756f' }}>{role} · {count} saved</span>
                </span>
                {cabinet.id === activeProfileId ? <span aria-hidden="true" style={{ color: BRAND_GREEN, fontWeight: 800 }}>✓</span> : null}
              </button>
            );
          })}
          <div style={{ height: 1, background: '#e4ddd2', margin: '6px 0' }} />
          <button type="button" onClick={() => { setMenuOpen(false); setAddOpen(true); }} style={{ width: '100%', background: 'transparent', border: 0, textAlign: 'left', padding: '0.35rem 0' }}>
            <span style={{ display: 'block', fontWeight: 700, color: BRAND_GREEN }}>Add family member</span>
            <span style={{ display: 'block', fontSize: '0.72rem', color: '#6b756f' }}>2 adults max · unlimited kids under 18</span>
          </button>
          <button type="button" onClick={() => { setMenuOpen(false); setDogOpen(true); }} style={{ width: '100%', background: 'transparent', border: 0, textAlign: 'left', padding: '0.35rem 0' }}>
            <span style={{ display: 'block', fontWeight: 700, color: '#2b4254' }}>Add a dog</span>
            <span style={{ display: 'block', fontSize: '0.72rem', color: '#6b756f' }}>A separate Cabinet for your dog&apos;s medicines &amp; supplements</span>
          </button>
          {deleteTarget ? (
            <>
              <div style={{ height: 1, background: '#e4ddd2', margin: '6px 0' }} />
              <button type="button" onClick={() => { setMenuOpen(false); setDeleteOpen(true); }} style={{ width: '100%', background: 'transparent', border: 0, textAlign: 'left', padding: '0.45rem 0', color: '#c0392b', fontWeight: 750 }}>
                Delete {deleteTarget.name}&apos;s Cabinet
              </button>
            </>
          ) : null}
        </div>
      ) : null}
      {dogOpen && family.userId ? (
        <AddDogModal
          userId={family.userId}
          onClose={() => setDogOpen(false)}
          onSaved={() => {
            setDogOpen(false);
          }}
        />
      ) : null}
      {editDog && activeDog && family.userId ? (
        <EditDogModal
          userId={family.userId}
          profileId={activeDog.id}
          name={activeDog.name}
          weightLbs={activeDog.weight_lbs ?? null}
          isGrowing={activeDog.is_growing === true}
          onClose={() => setEditDog(false)}
        />
      ) : null}
      {editOwner && activeOwner && family.userId ? (
        <EditOwnerCabinet
          userId={family.userId}
          profileId={activeOwner.id}
          name={activeOwner.name}
          onClose={() => setEditOwner(false)}
        />
      ) : null}
      {editChild && activeChild && family.userId ? (
        <EditChildBirthYear
          userId={family.userId}
          profileId={activeChild.id}
          name={activeChild.name}
          birthYear={activeChild.birth_year ?? null}
          birthMonth={activeChild.birth_month ?? null}
          onClose={() => setEditChild(false)}
        />
      ) : null}
      {addOpen && family.userId ? (
        <AddFamilyMemberModal
          userId={family.userId}
          profiles={cabinets}
          masterExempt={masterExempt}
          onClose={() => setAddOpen(false)}
          onSaved={() => setAddOpen(false)}
        />
      ) : null}
      {deleteOpen && activeProfileId ? (
        <DeleteCabinetSheet
          profileId={activeProfileId}
          name={cabinets.find((cabinet) => cabinet.id === activeProfileId)?.name ?? ''}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => setDeleteOpen(false)}
        />
      ) : null}
      <div style={{ height: 1, background: '#e4ddd2', margin: '0.55rem 0 0.75rem' }} />
      {showJump ? (
        <div style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          marginBottom: 12,
          padding: '0.4rem 0 0.45rem',
          background: '#f7f4ee',
          borderBottom: '1px solid #e4ddd2',
          boxShadow: '0 6px 10px rgba(36,22,10,0.06)',
        }}>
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
                    if (activeId === shelf.id) {
                      setActiveShelf(null);
                      return;
                    }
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
      {checkItems.length > 0 && childGuard?.age != null ? (
        <section style={{ margin: '0 0 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: '0.95rem', color: '#8f2a24' }}>{`Check these · ${checkItems.length}`}</h2>
          {checkItems.map((item) => {
            const id = item.kind === 'product' ? item.record.id : item.scan.id;
            const titleText = item.kind === 'product' ? item.record.productName : cabinetScanFace(item.scan).productName;
            const verdict = item.kind === 'product' ? item.record.verdict : item.scan.verdict;
            const notRated = item.kind === 'product' ? item.record.honestNote === 'Not rated yet' : item.scan.honestNote === 'Not rated yet';
            const badge = cabinetVerdictStyle(verdict, notRated);
            const limit = item.kind === 'product' ? item.record : catalog.find((record) => record.id === item.scan.id);
            return (
              <article key={id} style={{ opacity: 0.72, background: '#fff', border: '1.5px solid #C62828', borderLeft: '5px solid #C62828', borderRadius: 12, padding: '0.7rem 0.75rem' }}>
                <button type="button" onClick={() => item.kind === 'product' ? onOpenProduct(item.record.id) : setOpenScan(item.scan)} style={{ display: 'block', width: '100%', background: 'transparent', border: 0, padding: 0, textAlign: 'left', fontFamily: 'inherit', cursor: 'pointer' }}>
                  <span style={{ display: 'block', fontWeight: 750, color: '#1a2e27' }}>{titleText}</span>
                  <span style={{ display: 'inline-block', marginTop: 6, background: '#eceae6', color: '#6b756f', border: '1px solid #d5d1cb', borderRadius: 999, padding: '2px 8px', fontSize: '0.66rem', fontWeight: 750 }}>{badge.label}</span>
                </button>
                <div style={{ marginTop: 8 }}><ChildAgePill limit={limit} cabinet /></div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <button type="button" onClick={() => onMoveToCabinet?.(id)} style={{ flex: 1, background: '#fff', border: '1px solid #C62828', color: '#C62828', borderRadius: 10, padding: '0.45rem', fontWeight: 750, fontFamily: 'inherit' }}>Move to another Cabinet</button>
                  <button type="button" onClick={() => onUnsave(id)} style={{ flex: 1, background: '#fff', border: '1px solid #d7cebe', color: '#5c4632', borderRadius: 10, padding: '0.45rem', fontWeight: 750, fontFamily: 'inherit' }}>Remove</button>
                </div>
              </article>
            );
          })}
        </section>
      ) : null}
      <OakFrame>
          {shelves.length === 0 && checkItems.length === 0 ? (
            <div style={{ padding: '0.85rem 0.7rem 0.35rem' }}>
              <EmptyBay />
              <EmptyBay openHeight={156}>
                <div style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  background: 'rgba(250, 247, 242, 0.96)',
                  border: '1px solid rgba(90, 60, 30, 0.16)',
                  boxShadow: '0 10px 24px rgba(62, 38, 16, 0.16)',
                  borderRadius: 16,
                  padding: '0.95rem 1rem',
                  textAlign: 'center',
                  color: '#1c1917',
                  fontSize: '0.98rem',
                  fontWeight: 600,
                  lineHeight: 1.45,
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
                  {' '}on any remedy to save it to your cabinet.
                </div>
              </EmptyBay>
              <EmptyBay />
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {shelves.map((shelf) => (
                <ShelfBay
                  key={shelf.id}
                  shelf={shelf}
                  dimmed={activeId != null && activeId !== shelf.id}
                  scrollMarginTop={showJump ? 72 : 12}
                  onOpenProduct={onOpenProduct}
                  onOpenScan={setOpenScan}
                  onUnsave={onUnsave}
                />
              ))}
            </div>
          )}
      </OakFrame>
    </div>
  );
}
