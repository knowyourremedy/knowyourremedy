'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { parseCabinetKey } from '@/lib/account/familyCabinet';
import DealProductImage from '@/components/scan/DealProductImage';
import FilterLabel from '@/components/scan/FilterLabel';
import { loadActiveDeals, loadDealProducts } from '@/lib/deals/loadDeals';
import { loadActiveDogDeals, loadDogDealCatalog } from '@/lib/deals/loadDogDeals';
import { noteTrend } from '@/lib/deals/noteTrend';
import { offerHelper, offerLabel } from '@/lib/deals/offers';
import { dealUseLabel } from '@/lib/deals/useLabel';
import { bestEffectivePct, brandStoreLine, brandStores, categoryCounts, keyText, rankCabinetDeals, rankCleanDeals, rankTopDeals, type DealSignals } from '@/lib/deals/rankDeals';
import type { DealOffer, DealProduct, DealPromo, FeedItem, RankedDeal } from '@/lib/deals/types';
import { ChildAgePill, useChildAgeGuard } from '@/components/account/ChildAgeNotice';
import { labelAgeMismatch, sortAgeMismatchesLast } from '@/lib/account/childAge';
const GREEN = '#2d4a3e';
const DOG_BLUE = '#46627a';
const BLUE = '#1D4ED8';
const CANVAS = '#f1ece2';
const INK = '#24312b';
const MUTED = '#5d675f';
const OAK = '#e4d2b0';
const OAK_INK = '#6b4f2a';

type Subtab = 'clean' | 'cabinet';
type Chip = 'top' | 'picked';

type Hold = {
  top: FeedItem[];
  picked: RankedDeal[];
  onSale: RankedDeal[];
  similar: RankedDeal[];
};

function rankSnapshot(
  products: DealProduct[],
  offers: DealOffer[],
  promos: DealPromo[],
  cabinetIds: string[],
  scanned: { id: string; verdict: string | null }[],
  searchQuery: string,
  popularity: Map<string, number>,
): Hold {
  const byId = new Map(products.map((product) => [product.id, product]));
  const cabinetCatalogIds = cabinetIds.map((id) => parseCabinetKey(id).rawKey);
  const cabinetProducts = cabinetCatalogIds
    .map((id) => byId.get(id))
    .filter((product): product is DealProduct => product != null);
  const brands = new Set<string>();
  const categories = new Set<string>();
  for (const product of cabinetProducts) {
    brands.add(keyText(product.brand));
    categories.add(keyText(product.category));
  }
  for (const item of scanned) {
    const product = byId.get(item.id);
    if (!product) continue;
    brands.add(keyText(product.brand));
    categories.add(keyText(product.category));
  }
  const dealSignals: DealSignals = {
    cabinetIds: new Set(cabinetCatalogIds),
    brands,
    categories,
    queries: [searchQuery.trim().toLowerCase()].filter((query) => query.length >= 2),
    popularity,
  };
  const scannedNotClean = scanned
    .filter((item) => item.verdict === 'avoid' || item.verdict === 'caution')
    .map((item) => byId.get(item.id))
    .filter((product): product is DealProduct => product != null);
  const cabinet = rankCabinetDeals(products, offers, cabinetProducts, dealSignals);
  return {
    top: rankTopDeals(products, offers, dealSignals, promos, scannedNotClean),
    picked: rankCleanDeals(products, offers, dealSignals, 'picked', scannedNotClean),
    onSale: cabinet.onSale,
    similar: cabinet.similar,
  };
}

const usePillStyle: CSSProperties = {
  display: 'inline-block',
  marginTop: '6px',
  padding: '3px 9px',
  borderRadius: '999px',
  background: '#f5ede0',
  border: '1px solid rgba(107, 79, 42, 0.22)',
  fontSize: '0.75rem',
  fontWeight: 700,
  lineHeight: 1.25,
  color: OAK_INK,
  letterSpacing: '0.005em',
};

const offerPillStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  maxWidth: '100%',
  fontSize: '0.78rem',
  fontWeight: 700,
  lineHeight: 1.3,
  color: GREEN,
  background: '#eef5ef',
  border: '1px solid #2d4a3e',
  borderRadius: 999,
  padding: '2px 8px',
};

const MENU_WIDTH = 210;

function categoryMenuPlace(button: HTMLButtonElement): { top: number; left: number } {
  const rect = button.getBoundingClientRect();
  const margin = 16;
  let left = rect.right - MENU_WIDTH;
  if (left < margin) left = margin;
  const maxLeft = window.innerWidth - margin - MENU_WIDTH;
  if (left > maxLeft) left = Math.max(margin, maxLeft);
  return { top: rect.bottom + 4, left };
}

function chipStyle(selected: boolean): CSSProperties {
  return {
    height: 32,
    padding: '0 clamp(7px, calc(7px + (100vw - 360px) * 0.0962), 12px)',
    borderRadius: 999,
    boxSizing: 'border-box',
    border: selected ? '1.5px solid #2d4a3e' : '1px solid #dad2c3',
    background: selected ? '#eef5ef' : '#fff',
    color: GREEN,
    fontWeight: 700,
    fontSize: 'clamp(12px, calc(12px + (100vw - 360px) * 0.01538), 12.8px)',
    fontFamily: 'inherit',
    whiteSpace: 'nowrap',
    flexShrink: 0,
    WebkitAppearance: 'none',
  };
}

function money(value: number): string {
  return `$${value.toFixed(2)}`;
}

function updatedAgo(iso: string | null): string | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return null;
  const elapsed = Date.now() - then;
  if (elapsed < 60_000) return 'just now';
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? '1 hr ago' : `${hours} hrs ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

function copyName(text: string): void {
  const clipboard = navigator.clipboard;
  if (clipboard?.writeText) {
    void clipboard.writeText(text).catch(() => undefined);
    return;
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.left = '-9999px';
  document.body.appendChild(area);
  area.select();
  document.execCommand('copy');
  area.remove();
}

function DealChevron() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }}>
      <path d="M9 6l6 6-6 6" fill="none" stroke="#8a938e" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DealAgePill({ product }: { product: { minAge?: number; minAgeMonths?: number; maxAgeMonths?: number } }) {
  const guard = useChildAgeGuard();
  if (!labelAgeMismatch(guard, product)) return null;
  return <ChildAgePill limit={product} />;
}

function DealCard({
  row,
  showGrade,
  onCopied,
  onOpen,
  lit = false,
}: {
  row: RankedDeal;
  showGrade: boolean;
  onCopied: () => void;
  onOpen?: (id: string) => void;
  lit?: boolean;
}) {
  const timer = useRef<number | null>(null);
  const copied = useRef(false);
  const usedFor = dealUseLabel(row.product.category, row.product.actives, row.product.productName);
  const usable = row.product.verdict === 'caution';
  const checked = updatedAgo(row.offer.lastCheckedAt) ?? updatedAgo(row.offer.createdAt);
  function clearHold() {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
  }
  return (
    <article
      id={`deal-card-${row.product.id}`}
      data-deal-products={row.product.id}
      onClick={() => {
        if (copied.current) {
          copied.current = false;
          return;
        }
        onOpen?.(row.product.id);
      }}
      style={{
        background: row.inCabinet ? OAK : '#fff',
        border: row.inCabinet ? '1px solid #c4a574' : '1px solid rgba(45, 74, 62, 0.08)',
        borderRadius: 16,
        padding: '0.85rem',
        boxShadow: lit ? '0 0 0 2px #2d4a3e' : '0 8px 22px rgba(45, 74, 62, 0.05)',
        cursor: onOpen ? 'pointer' : 'default',
      }}
    >
      {row.inCabinet ? (
        <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.04em', color: OAK_INK, marginBottom: 8 }}>
          In Your Cabinet · On Sale
        </div>
      ) : null}
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0, minWidth: 72, gap: 6 }}>
          <DealProductImage
            id={row.product.id}
            brand={row.product.brand}
            productName={row.product.productName}
            imageUrl={row.product.imageUrl}
            brandMark={row.product.imageIsBrandMark === true}
          />
          {showGrade ? (
            <span style={{
              fontSize: '11.5px',
              fontWeight: 700,
              lineHeight: 1.2,
              borderRadius: 999,
              padding: '2px 6px',
              maxWidth: '100%',
              textAlign: 'center',
              whiteSpace: 'nowrap',
              background: usable ? '#f3ead8' : '#eef5ef',
              border: usable ? '1px solid #e0d0b4' : '1px solid rgba(45, 74, 62, 0.28)',
              color: usable ? OAK_INK : GREEN,
            }}
            >
              {usable ? 'Usable' : 'Clean'}
            </span>
          ) : null}
          <DealAgePill product={row.product} />
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
            <div style={{
              flex: 1,
              minWidth: 0,
              fontSize: '1.12rem',
              fontWeight: 800,
              lineHeight: 1.18,
              letterSpacing: '-0.015em',
              color: '#111111',
            }}
            >
              {row.product.brand}
            </div>
            {onOpen ? <DealChevron /> : null}
          </div>
          <h3
            style={{
              margin: '3px 0 0',
              fontSize: '0.92rem',
              fontWeight: 500,
              lineHeight: 1.28,
              color: INK,
              userSelect: 'none',
              WebkitUserSelect: 'none',
              WebkitTouchCallout: 'none',
            }}
            onPointerDown={() => {
              clearHold();
              copied.current = false;
              timer.current = window.setTimeout(() => {
                copied.current = true;
                copyName(row.product.productName);
                onCopied();
              }, 500);
            }}
            onPointerUp={clearHold}
            onPointerCancel={clearHold}
            onPointerLeave={clearHold}
            onContextMenu={(event) => event.preventDefault()}
          >
            {row.product.productName}
          </h3>
          {usedFor ? (
            <div style={usePillStyle}>{usedFor}</div>
          ) : null}
          {row.cleanSwap ? (
            <div style={{ marginTop: 6, fontSize: '0.72rem', fontWeight: 700, color: GREEN }}>Clean swap</div>
          ) : null}
          {row.offer.offerType === 'percent' ? (
            <div style={{ marginTop: 8, display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
              {row.offer.salePrice != null ? (
                <span style={{ fontSize: '1.15rem', fontWeight: 750, color: INK }}>{money(row.offer.salePrice)}</span>
              ) : null}
              {row.offer.regularPrice != null && row.offer.salePrice != null && row.offer.regularPrice > row.offer.salePrice ? (
                <span style={{ fontSize: '0.85rem', color: MUTED, textDecoration: 'line-through' }}>{money(row.offer.regularPrice)}</span>
              ) : null}
              {row.offer.pctOff >= 1 ? (
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: BLUE }}>{Math.round(row.offer.pctOff)}% off</span>
              ) : null}
            </div>
          ) : (
            <div style={{ marginTop: 8 }}>
              {row.offer.regularPrice != null ? (
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '1.15rem', fontWeight: 750, color: INK }}>{money(row.offer.regularPrice)}</span>
                  <span style={{ fontSize: '0.75rem', color: MUTED }}>Regular price</span>
                </div>
              ) : null}
              <div style={{ marginTop: 6 }}>
                <span style={offerPillStyle}>{offerLabel(row.offer.offerType, row.offer.offerText)}</span>
              </div>
              {offerHelper(row.offer.offerType) ? (
                <div style={{ marginTop: 4, fontSize: '0.75rem', color: MUTED }}>{offerHelper(row.offer.offerType)}</div>
              ) : null}
            </div>
          )}
          {row.offer.couponNote ? (
            <div style={{ marginTop: 4, fontSize: '0.75rem', color: MUTED }}>{row.offer.couponNote}</div>
          ) : null}
        </div>
      </div>
      {row.also.length > 0 ? (
        <p style={{ margin: '10px 0 0', fontSize: '0.75rem', color: MUTED }}>
          Also at {row.also.map((item) => `${item.storeName} ${money(item.salePrice)}`).join(' · ')}
        </p>
      ) : null}
      <div style={{ marginTop: 12, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: '15.5px', fontWeight: 700, color: GREEN }}>{row.offer.storeName}</span>
        {checked ? (
          <span style={{ fontSize: 12, color: MUTED, flexShrink: 0 }}>{`Updated ${checked}`}</span>
        ) : null}
      </div>
      <a
        href={row.offer.productUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(event) => {
          event.stopPropagation();
          noteTrend({
            kind: 'deal_click',
            productId: row.product.id,
            brand: row.product.brand,
            category: row.product.category,
            activeName: row.product.actives[0] ?? '',
          });
        }}
        style={{
          marginTop: 6,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          height: 42,
          boxSizing: 'border-box',
          borderRadius: 12,
          background: BLUE,
          color: '#fff',
          fontWeight: 700,
          textDecoration: 'none',
          WebkitAppearance: 'none',
        }}
      >
        View deal$
      </a>
    </article>
  );
}

function feedProducts(items: FeedItem[]): RankedDeal[] {
  return items.flatMap((item) => (item.kind === 'brand' ? item.products : [item.deal]));
}

function filterFeed(item: FeedItem, category: string): FeedItem[] {
  if (item.kind === 'product') return item.deal.product.category === category ? [item] : [];
  const products = item.products.filter((row) => row.product.category === category);
  if (products.length === 0) return [];
  if (products.length === 1) return [{ kind: 'product', deal: products[0] }];
  return [{ ...item, products }];
}

function rememberStore(names: Map<string, string>, storeName: string) {
  const trimmed = storeName.trim();
  if (!trimmed) return;
  const key = trimmed.toLocaleLowerCase('en');
  if (!names.has(key)) names.set(key, trimmed);
}

function rememberDeal(names: Map<string, string>, row: RankedDeal) {
  rememberStore(names, row.offer.storeName);
  for (const extra of row.also) rememberStore(names, extra.storeName);
}

function checkedStores(hold: Hold): string {
  const names = new Map<string, string>();
  for (const item of hold.top) {
    if (item.kind === 'brand') {
      if (item.promo) rememberStore(names, item.promo.storeName);
      for (const row of item.products) rememberDeal(names, row);
    } else {
      rememberDeal(names, item.deal);
    }
  }
  for (const row of [...hold.picked, ...hold.onSale, ...hold.similar]) rememberDeal(names, row);
  return [...names.values()]
    .sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
    .join(', ');
}

function DealFootnote({ stores }: { stores: string }) {
  if (!stores) return null;
  return (
    <p style={{
      margin: '16px 0 0',
      padding: 0,
      fontSize: '11px',
      fontWeight: 400,
      color: '#6b756f',
      lineHeight: 1.45,
      textAlign: 'left',
    }}
    >
      {`Deal$ from the stores we check: ${stores}. Prices and stock can change, so confirm at checkout.`}
    </p>
  );
}

function gradePill(usable: boolean) {
  return (
    <span style={{
      fontSize: '11.5px',
      fontWeight: 700,
      lineHeight: 1.2,
      borderRadius: 999,
      padding: '2px 8px',
      background: usable ? '#f3ead8' : '#eef5ef',
      border: usable ? '1px solid #e0d0b4' : '1px solid rgba(45, 74, 62, 0.28)',
      color: usable ? OAK_INK : GREEN,
    }}
    >
      {usable ? 'Usable' : 'Clean'}
    </span>
  );
}

function BrandDealRow({
  row,
  onOpen,
  lit,
}: {
  row: RankedDeal;
  onOpen?: (id: string) => void;
  lit: boolean;
}) {
  const usedFor = dealUseLabel(row.product.category, row.product.actives, row.product.productName);
  const usable = row.product.verdict === 'caution';
  const checked = updatedAgo(row.offer.lastCheckedAt) ?? updatedAgo(row.offer.createdAt);
  return (
    <article
      id={`deal-card-${row.product.id}`}
      data-deal-products={row.product.id}
      onClick={() => onOpen?.(row.product.id)}
      style={{
        background: '#fff',
        border: '1px solid rgba(45, 74, 62, 0.08)',
        borderRadius: 16,
        padding: '0.75rem',
        boxShadow: lit ? '0 0 0 2px #2d4a3e' : 'none',
        cursor: onOpen ? 'pointer' : 'default',
      }}
    >
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <DealProductImage
            id={row.product.id}
            brand={row.product.brand}
            productName={row.product.productName}
            imageUrl={row.product.imageUrl}
            brandMark={row.product.imageIsBrandMark === true}
            size={52}
          />
          {gradePill(usable)}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
            <div style={{ flex: 1, minWidth: 0, fontSize: '0.95rem', fontWeight: 750, lineHeight: 1.25, color: '#111111' }}>
              {row.product.productName}
            </div>
            {onOpen ? <DealChevron /> : null}
          </div>
          <DealAgePill product={row.product} />
          {usedFor ? (
            <div style={usePillStyle}>{usedFor}</div>
          ) : null}
          {row.offer.offerType === 'percent' ? (
            <div style={{ marginTop: 6, display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
              {row.offer.salePrice != null ? (
                <span style={{ fontSize: '1.05rem', fontWeight: 750, color: '#111111' }}>{money(row.offer.salePrice)}</span>
              ) : null}
              {row.offer.regularPrice != null && row.offer.salePrice != null && row.offer.regularPrice > row.offer.salePrice ? (
                <span style={{ fontSize: '0.82rem', color: MUTED, textDecoration: 'line-through' }}>{money(row.offer.regularPrice)}</span>
              ) : null}
              {row.offer.pctOff >= 1 ? (
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: BLUE }}>{Math.round(row.offer.pctOff)}% off</span>
              ) : null}
            </div>
          ) : (
            <div style={{ marginTop: 6 }}>
              {row.offer.regularPrice != null ? (
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '1.05rem', fontWeight: 750, color: '#111111' }}>{money(row.offer.regularPrice)}</span>
                  <span style={{ fontSize: '0.75rem', color: MUTED }}>Regular price</span>
                </div>
              ) : null}
              <div style={{ marginTop: 4 }}>
                <span style={offerPillStyle}>{offerLabel(row.offer.offerType, row.offer.offerText)}</span>
              </div>
            </div>
          )}
          <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: GREEN }}>{row.offer.storeName}</div>
              {checked ? <div style={{ fontSize: '0.72rem', color: MUTED }}>{`Updated ${checked}`}</div> : null}
            </div>
            <a
              href={row.offer.productUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => {
                event.stopPropagation();
                noteTrend({
                  kind: 'deal_click',
                  productId: row.product.id,
                  brand: row.product.brand,
                  category: row.product.category,
                  activeName: row.product.actives[0] ?? '',
                });
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                minHeight: 34,
                padding: '0 12px',
                borderRadius: 10,
                background: BLUE,
                color: '#fff',
                fontWeight: 700,
                fontSize: '0.78rem',
                textDecoration: 'none',
              }}
            >
              View deal$
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}

function BrandDealCard({
  item,
  onOpen,
  highlightId = null,
  dog = false,
}: {
  item: Extract<FeedItem, { kind: 'brand' }>;
  onOpen?: (id: string) => void;
  highlightId?: string | null;
  dog?: boolean;
}) {
  const childGuard = useChildAgeGuard();
  const products = sortAgeMismatchesLast(item.products, (row) => row.product, childGuard);
  const count = products.length;
  const targetIndex = highlightId ? products.findIndex((row) => row.product.id === highlightId) : -1;
  const [open, setOpen] = useState(targetIndex >= 0);
  const cardRef = useRef<HTMLElement>(null);
  const restorePlace = useRef(false);
  const allClean = products.every((row) => row.product.verdict === 'clean');
  const stores = brandStoreLine(brandStores(products));
  const best = Math.round(bestEffectivePct(products));
  const photo = products[0];
  useEffect(() => {
    if (open || !restorePlace.current) return;
    restorePlace.current = false;
    const node = cardRef.current;
    if (!node) return;
    let scroller: HTMLElement | null = node.parentElement;
    while (scroller) {
      const overflowY = getComputedStyle(scroller).overflowY;
      if (/(auto|scroll)/.test(overflowY)) break;
      scroller = scroller.parentElement;
    }
    const visibleTop = scroller ? scroller.getBoundingClientRect().top : 0;
    if (node.getBoundingClientRect().top < visibleTop) {
      node.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [open]);
  return (
    <article
      ref={cardRef}
      data-deal-products={products.map((row) => row.product.id).join(' ')}
      style={{
        background: '#fff',
        border: '1px solid rgba(45, 74, 62, 0.08)',
        borderRadius: 18,
        padding: '0.9rem',
        boxShadow: '0 8px 22px rgba(45, 74, 62, 0.05)',
        scrollMarginTop: 8,
      }}
    >
      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <div style={{ background: '#fff', borderRadius: 14, border: '1px solid rgba(45, 74, 62, 0.08)', padding: 4 }}>
            <DealProductImage
              id={photo.product.id}
              brand={photo.product.brand}
              productName={photo.product.productName}
              imageUrl={photo.product.imageUrl}
              brandMark={photo.product.imageIsBrandMark === true}
              size={56}
            />
          </div>
          {allClean ? gradePill(false) : null}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: '1.15rem', fontWeight: 800, lineHeight: 1.2, color: '#111111' }}>{item.brand}</div>
          <div style={{ marginTop: 3, fontSize: '0.95rem', fontWeight: 800, color: BLUE }}>{`Up to ${best}% off`}</div>
          {stores ? <div style={{ marginTop: 3, fontSize: '0.78rem', color: MUTED }}>{stores}</div> : null}
        </div>
        {!open ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'baseline',
                justifyContent: 'flex-end',
                gap: 4,
                lineHeight: 1,
                color: dog ? DOG_BLUE : '#15803D',
              }}
            >
              <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>{`${count} deal$`}</span>
              <span aria-hidden="true" style={{ fontSize: '1.45rem', fontWeight: 800, lineHeight: 1, letterSpacing: '-0.02em' }}>{count}</span>
              <span aria-hidden="true" style={{ fontSize: '0.95rem', fontWeight: 800, lineHeight: 1 }}>deal$</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(true)}
              style={{
                minHeight: 36,
                padding: '0 10px',
                borderRadius: 12,
                border: '1.5px solid #2d4a3e',
                background: '#fff',
                color: GREEN,
                fontWeight: 700,
                fontFamily: 'inherit',
                fontSize: '0.78rem',
                WebkitAppearance: 'none',
              }}
            >
              See deal$ ▾
            </button>
          </div>
        ) : null}
      </div>
      {open ? (
        <>
          <button
            type="button"
            onClick={() => setOpen(false)}
            style={{
              marginTop: 12,
              width: '100%',
              height: 42,
              boxSizing: 'border-box',
              borderRadius: 12,
              border: '1.5px solid #2d4a3e',
              background: '#fff',
              color: GREEN,
              fontWeight: 700,
              fontFamily: 'inherit',
              WebkitAppearance: 'none',
            }}
          >
            Hide deal$ ▲
          </button>
          <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
            {products.map((row) => (
              <BrandDealRow key={row.product.id} row={row} onOpen={onOpen} lit={highlightId === row.product.id} />
            ))}
            <div style={{ fontSize: '0.75rem', color: MUTED }}>{`${count} of ${count} ${allClean ? 'Clean ' : ''}deal$`}</div>
            <button
              type="button"
              onClick={() => {
                restorePlace.current = true;
                setOpen(false);
              }}
              style={{
                width: '100%',
                height: 42,
                boxSizing: 'border-box',
                borderRadius: 12,
                border: '1.5px solid #2d4a3e',
                background: '#fff',
                color: GREEN,
                fontWeight: 700,
                fontFamily: 'inherit',
                WebkitAppearance: 'none',
              }}
            >
              Collapse brand ▲
            </button>
          </div>
        </>
      ) : null}
    </article>
  );
}

export default function DealsLiveScreen({
  visible,
  cabinetIds,
  scanned,
  searchQuery,
  seed,
  highlightId = null,
  onOpenProduct,
  dog = false,
  dogWeight = null,
  switchKey = null,
  loadCabinetIds,
  onSubtabChange,
}: {
  visible: boolean;
  cabinetIds: string[];
  loadCabinetIds?: string[];
  scanned: { id: string; verdict: string | null }[];
  searchQuery: string;
  seed?: Hold;
  highlightId?: string | null;
  onOpenProduct?: (id: string) => void;
  dog?: boolean;
  dogWeight?: number | null;
  switchKey?: string | null;
  onSubtabChange?: (subtab: Subtab) => void;
}) {
  const accent = dog ? DOG_BLUE : GREEN;
  const [subtab, setSubtab] = useState<Subtab>('clean');
  const [chip, setChip] = useState<Chip>('top');
  const [category, setCategory] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuBox, setMenuBox] = useState<{ top: number; left: number } | null>(null);
  const categoryButtonRef = useRef<HTMLButtonElement>(null);
  const categoryMenuRef = useRef<HTMLDivElement>(null);
  const [toast, setToast] = useState(false);
  const [loading, setLoading] = useState(seed == null);
  const [ready, setReady] = useState(seed != null);
  const [hold, setHold] = useState<Hold | null>(seed ?? null);
  const [lit, setLit] = useState<string | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const loadedRef = useRef<{
    rows: DealProduct[];
    offers: DealOffer[];
    promos: DealPromo[];
    popularity: Map<string, number>;
    dog: boolean;
    dogWeight: number | null;
  } | null>(null);
  const cabinetKey = cabinetIds.join('|');
  const scannedKey = scanned.map((item) => `${item.id}:${item.verdict ?? ''}`).join('|');

  useEffect(() => {
    if (!visible || !highlightId) return undefined;
    const timer = window.setTimeout(() => {
      setSubtab('clean');
      setChip('top');
      setCategory(null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [visible, highlightId]);

  useEffect(() => {
    if (!visible || !highlightId || !ready || subtab !== 'clean' || chip !== 'top' || category) return undefined;
    const timer = window.setTimeout(() => {
      const node = document.getElementById(`deal-card-${highlightId}`)
        ?? document.querySelector(`[data-deal-products~="${CSS.escape(highlightId)}"]`);
      if (!node) return;
      node.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setLit(highlightId);
    }, 60);
    const clear = window.setTimeout(() => setLit(null), 1700);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clear);
    };
  }, [visible, highlightId, ready, subtab, chip, category, hold]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const button = categoryButtonRef.current;
    const move = () => {
      if (!button) return;
      setMenuBox(categoryMenuPlace(button));
    };
    const frame = window.requestAnimationFrame(move);
    const scrollers: HTMLElement[] = [];
    let node: HTMLElement | null = button?.parentElement ?? null;
    while (node) {
      const style = getComputedStyle(node);
      if (/(auto|scroll)/.test(style.overflowY) || /(auto|scroll)/.test(style.overflowX)) {
        node.addEventListener('scroll', move, { passive: true });
        scrollers.push(node);
      }
      node = node.parentElement;
    }
    window.addEventListener('resize', move);
    const onPointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (categoryButtonRef.current?.contains(target)) return;
      if (categoryMenuRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => {
      window.cancelAnimationFrame(frame);
      for (const scroller of scrollers) scroller.removeEventListener('scroll', move);
      window.removeEventListener('resize', move);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [menuOpen]);

  useEffect(() => {
    onSubtabChange?.(subtab);
  }, [subtab, onSubtabChange]);

  useEffect(() => {
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
  }, [switchKey, subtab]);

  useEffect(() => {
    if (!visible || seed) return undefined;
    if (!dog && loadedRef.current && loadedRef.current.dog === false) return undefined;
    let cancel = false;
    const dogSwitch = dog || loadedRef.current?.dog === true;
    if (dogSwitch) {
      setReady(false);
      setLoading(true);
      setHold(null);
      loadedRef.current = null;
    }
    const load = dog ? loadActiveDogDeals() : loadActiveDeals();
    void load.then(async (loaded) => {
      const ids = new Set(loaded.offers.map((offer) => offer.productId));
      for (const id of loadCabinetIds ?? cabinetIds) ids.add(parseCabinetKey(id).rawKey);
      for (const item of scanned) ids.add(item.id);
      const [rows, popular] = await Promise.all([
        dog ? loadDogDealCatalog(dogWeight, [...ids]) : loadDealProducts([...ids]),
        dog ? Promise.resolve({ counts: {} }) : fetch('/api/trends').then((response) => response.json()).catch(() => ({ counts: {} })),
      ]);
      if (cancel) return;
      const counts = popular && typeof popular === 'object' && popular.counts && typeof popular.counts === 'object'
        ? popular.counts as Record<string, number>
        : {};
      const popularity = new Map(Object.entries(counts));
      loadedRef.current = { rows, offers: loaded.offers, promos: loaded.promos, popularity, dog, dogWeight };
      setHold(rankSnapshot(rows, loaded.offers, loaded.promos, cabinetIds, scanned, searchQuery, popularity));
      setReady(true);
      setLoading(false);
    }).catch(() => {
      if (cancel) return;
      setHold({ top: [], picked: [], onSale: [], similar: [] });
      setReady(true);
      setLoading(false);
    });
    return () => {
      cancel = true;
    };
    // Human Cabinet switches re-rank from the cached snapshot below. Dog switches reload Dog Deal$.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, dog, dogWeight, switchKey]);

  useEffect(() => {
    const cached = loadedRef.current;
    if (!visible || seed || !cached || cached.dog || dog) return;
    setHold(rankSnapshot(cached.rows, cached.offers, cached.promos, cabinetIds, scanned, searchQuery, cached.popularity));
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
  }, [visible, seed, dog, cabinetKey, scannedKey, searchQuery, cabinetIds, scanned]);

  const snapshot = hold;
  const pickedRows = snapshot?.picked ?? [];
  const topItems = snapshot?.top ?? [];
  const categories = categoryCounts(chip === 'picked' ? pickedRows : feedProducts(topItems));
  const childGuard = useChildAgeGuard();
  const shownPicked = sortAgeMismatchesLast(category ? pickedRows.filter((row) => row.product.category === category) : pickedRows, (row) => row.product, dog ? null : childGuard);
  const topFeed = category ? topItems.flatMap((item) => filterFeed(item, category)) : topItems;
  const shownTop = [
    ...topFeed.filter((item) => item.kind === 'brand'),
    ...sortAgeMismatchesLast(
      topFeed.filter((item): item is Extract<FeedItem, { kind: 'product' }> => item.kind === 'product'),
      (item) => item.deal.product,
      dog ? null : childGuard,
    ),
  ];
  const affiliate = feedProducts(topItems).some((row) => row.offer.isAffiliate)
    || (snapshot?.onSale ?? []).some((row) => row.offer.isAffiliate)
    || (snapshot?.similar ?? []).some((row) => row.offer.isAffiliate);
  const stores = snapshot ? checkedStores(snapshot) : '';
  const cabinetHasDeals = (snapshot?.onSale.length ?? 0) + (snapshot?.similar.length ?? 0) > 0;

  function showCopied() {
    setToast(true);
    window.setTimeout(() => setToast(false), 1400);
  }

  return (
    <div ref={scrollerRef} style={{ height: '100%', overflow: 'auto', background: CANVAS, WebkitOverflowScrolling: 'touch' }}>
      <div style={{ padding: '16px 16px 28px', maxWidth: 560, margin: '0 auto' }}>
        {dog ? (
          <h1 style={{ margin: '0 0 12px', fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: '1.7rem', color: accent }}>Dog Deal$</h1>
        ) : null}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          width: '100%',
          height: 44,
          boxSizing: 'border-box',
          background: '#faf7f2',
          border: '1px solid #dad2c3',
          borderRadius: 999,
          overflow: 'hidden',
        }}
        >
          {([
            ['clean', 'Clean Deal$'],
            ['cabinet', 'Cabinet Deal$'],
          ] as const).map(([key, label]) => {
            const selected = subtab === key;
            return (
              <button
                key={key}
                type="button"
                  onClick={() => {
                    setSubtab(key);
                    onSubtabChange?.(key);
                    setMenuOpen(false);
                  }}
                style={{
                  height: '100%',
                  border: 'none',
                  background: selected ? accent : 'transparent',
                  color: selected ? '#fff' : accent,
                  fontWeight: selected ? 700 : 600,
                  fontSize: '0.92rem',
                  fontFamily: 'inherit',
                  padding: 0,
                  WebkitAppearance: 'none',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        {loading && !ready ? (
          <div aria-busy="true" aria-label="Loading deal$" style={{ display: 'grid', gap: 12, marginTop: 16 }}>
            {[0, 1, 2].map((slot) => (
              <div key={slot} style={{ height: 148, borderRadius: 16, background: 'linear-gradient(90deg, #e7e0d4, #f4efe6, #e7e0d4)', backgroundSize: '200% 100%' }} />
            ))}
          </div>
        ) : null}

        {ready && subtab === 'clean' ? (
          <>
            <style>{`
              .kyr-deals-filters::-webkit-scrollbar { display: none; }
            `}</style>
            <div
              style={{
                display: 'flex',
                flexWrap: 'nowrap',
                alignItems: 'center',
                gap: 'clamp(5px, calc(5px + (100vw - 360px) * 0.0577), 8px)',
                marginTop: 14,
                minWidth: 0,
              }}
            >
              <span style={{ position: 'relative', zIndex: 1, flexShrink: 0, background: CANVAS }}>
                <FilterLabel />
              </span>
              <div
                className="kyr-deals-filters"
                style={{
                  display: 'flex',
                  flexWrap: 'nowrap',
                  alignItems: 'center',
                  gap: 'clamp(5px, calc(5px + (100vw - 360px) * 0.0577), 8px)',
                  flex: '1 1 auto',
                  minWidth: 0,
                  overflowX: 'auto',
                  scrollbarWidth: 'none',
                }}
              >
              {([
                ['top', 'Top Deal$'],
                ['picked', 'Picked for You'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setChip(key);
                    setCategory(null);
                    setMenuOpen(false);
                  }}
                  style={chipStyle(chip === key && !category)}
                >
                  {label}
                </button>
              ))}
              <button
                ref={categoryButtonRef}
                type="button"
                aria-expanded={menuOpen}
                onClick={() => {
                  const button = categoryButtonRef.current;
                  if (menuOpen) {
                    setMenuOpen(false);
                    return;
                  }
                  if (button) setMenuBox(categoryMenuPlace(button));
                  setMenuOpen(true);
                }}
                style={{ ...chipStyle(Boolean(category)), flexShrink: 0 }}
              >
                {category ?? 'Categories ▾'}
              </button>
              </div>
            </div>
            {(chip === 'picked' ? shownPicked.length : shownTop.length) === 0 ? (
              <Empty text="No deal$ yet. Check back soon." />
            ) : (
              <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
                {chip === 'picked'
                  ? shownPicked.map((row) => <DealCard key={row.product.id} row={row} showGrade onCopied={showCopied} onOpen={onOpenProduct} lit={lit === row.product.id} />)
                  : shownTop.map((item) => item.kind === 'brand'
                    ? <BrandDealCard key={item.brand} item={item} onOpen={onOpenProduct} highlightId={lit ?? highlightId} dog={dog} />
                    : <DealCard key={item.deal.product.id} row={item.deal} showGrade onCopied={showCopied} onOpen={onOpenProduct} lit={lit === item.deal.product.id} />)}
              </div>
            )}
            {(chip === 'picked' ? shownPicked.length : shownTop.length) > 0 ? <DealFootnote stores={stores} /> : null}
          </>
        ) : null}

        {ready && subtab === 'cabinet' ? (
          <div style={{ marginTop: 16 }}>
            <h2 style={{ margin: '0 0 10px', fontSize: '1.05rem', color: GREEN }}>On sale from your Cabinet</h2>
            {(snapshot?.onSale.length ?? 0) === 0 ? (
              <Empty text="Nothing in your Cabinet is on sale right now." />
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {snapshot?.onSale.map((row) => <DealCard key={row.product.id} row={row} showGrade onCopied={showCopied} onOpen={onOpenProduct} lit={lit === row.product.id} />)}
              </div>
            )}
            {(snapshot?.similar.length ?? 0) > 0 ? (
              <>
                <h2 style={{ margin: '22px 0 10px', fontSize: '1.05rem', color: GREEN }}>Similar to what&apos;s in your cabinet</h2>
                <div style={{ display: 'grid', gap: 12 }}>
                  {snapshot?.similar.map((row) => <DealCard key={row.product.id} row={row} showGrade onCopied={showCopied} onOpen={onOpenProduct} lit={lit === row.product.id} />)}
                </div>
              </>
            ) : null}
            {cabinetHasDeals ? <DealFootnote stores={stores} /> : null}
          </div>
        ) : null}

        {ready && affiliate ? (
          <p style={{ marginTop: 22, fontSize: '0.75rem', lineHeight: 1.4, color: MUTED }}>
            Ratings stay 100% independent; we may earn a commission.
          </p>
        ) : null}
      </div>
      {toast ? (
        <div style={{
          position: 'sticky',
          bottom: 12,
          margin: '0 auto',
          width: 'fit-content',
          background: GREEN,
          color: '#eef5ef',
          borderRadius: 999,
          padding: '8px 14px',
          fontSize: '0.82rem',
          fontWeight: 700,
        }}
        >
          Copied
        </div>
      ) : null}
      {menuOpen && menuBox ? createPortal(
        <div
          ref={categoryMenuRef}
          style={{
            position: 'fixed',
            zIndex: 40,
            top: menuBox.top,
            left: menuBox.left,
            width: MENU_WIDTH,
            background: '#fff',
            borderRadius: 12,
            border: '1px solid #dad2c3',
            boxShadow: '0 10px 24px rgba(45, 74, 62, 0.12)',
            padding: 6,
          }}
        >
          {categories.length === 0 ? (
            <div style={{ padding: '8px 10px', fontSize: '0.82rem', color: MUTED }}>No categories yet</div>
          ) : categories.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => {
                setCategory(item.name);
                setMenuOpen(false);
              }}
              style={{
                display: 'flex',
                width: '100%',
                justifyContent: 'space-between',
                gap: 12,
                minHeight: 40,
                padding: '0 10px',
                border: 'none',
                background: 'transparent',
                fontFamily: 'inherit',
                fontSize: '0.86rem',
                color: INK,
              }}
            >
              <span>{item.name}</span>
              <span style={{ color: MUTED }}>{item.count}</span>
            </button>
          ))}
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div style={{
      marginTop: 14,
      background: '#faf7f2',
      border: '1px solid rgba(45, 74, 62, 0.08)',
      borderRadius: 16,
      padding: '22px 16px',
      textAlign: 'center',
      color: MUTED,
      lineHeight: 1.45,
    }}
    >
      {text}
    </div>
  );
}
