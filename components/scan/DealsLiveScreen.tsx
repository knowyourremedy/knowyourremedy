'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import DealProductImage from '@/components/scan/DealProductImage';
import { loadActiveDeals, loadDealProducts } from '@/lib/deals/loadDeals';
import { noteTrend } from '@/lib/deals/noteTrend';
import { offerHelper, offerLabel, offerTypeOf } from '@/lib/deals/offers';
import { ZipBanner, ZipPill, ZipSheet } from '@/components/scan/DealZipChrome';
import { bannerDismissed, clearDealZip, dismissZipBanner, dismissZipSheet, fetchSavedDealZip, readDealZip, sheetDismissed, syncDealZip, writeDealZip } from '@/lib/local/dealZipClient';
import { categoryCounts, keyText, rankCabinetDeals, rankCleanDeals, rankTopDeals, type DealSignals } from '@/lib/deals/rankDeals';
import type { DealOffer, DealProduct, DealPromo, FeedItem, RankedDeal } from '@/lib/deals/types';
const GREEN = '#2d4a3e';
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
  const cabinetProducts = cabinetIds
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
    cabinetIds: new Set(cabinetIds),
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

function chipStyle(selected: boolean): CSSProperties {
  return {
    height: 32,
    padding: '0 12px',
    borderRadius: 999,
    boxSizing: 'border-box',
    border: selected ? '1.5px solid #2d4a3e' : '1px solid #dad2c3',
    background: selected ? '#eef5ef' : '#fff',
    color: GREEN,
    fontWeight: 700,
    fontSize: '0.8rem',
    fontFamily: 'inherit',
    WebkitAppearance: 'none',
  };
}

function money(value: number): string {
  return `$${value.toFixed(2)}`;
}

function sizeLine(name: string, form: string): string {
  const match = name.match(/(\d[\d,.]*\s*(?:ct|count|capsules?|tablets?|softgels?|gummies|caplets?|oz|fl\.?\s*oz|ml))/i);
  return [form.trim(), match?.[1]].filter(Boolean).join(' · ');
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

function DealCard({
  row,
  showGrade,
  onCopied,
}: {
  row: RankedDeal;
  showGrade: boolean;
  onCopied: () => void;
}) {
  const timer = useRef<number | null>(null);
  const size = sizeLine(row.product.productName, row.product.form);
  const usable = row.product.verdict === 'caution';
  const checked = updatedAgo(row.offer.lastCheckedAt) ?? updatedAgo(row.offer.createdAt);
  function clearHold() {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
  }
  return (
    <article
      style={{
        background: row.inCabinet ? OAK : '#fff',
        border: row.inCabinet ? '1px solid #c4a574' : '1px solid rgba(45, 74, 62, 0.08)',
        borderRadius: 16,
        padding: '0.85rem',
        boxShadow: '0 8px 22px rgba(45, 74, 62, 0.05)',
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
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: MUTED }}>
            {row.product.brand}
          </div>
          <h3
            style={{
              margin: '4px 0 0',
              fontSize: '1rem',
              lineHeight: 1.25,
              color: INK,
              userSelect: 'none',
              WebkitUserSelect: 'none',
              WebkitTouchCallout: 'none',
            }}
            onPointerDown={() => {
              clearHold();
              timer.current = window.setTimeout(() => {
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
          {size ? <div style={{ marginTop: 4, fontSize: '0.78rem', color: MUTED }}>{size}</div> : null}
          {row.cleanSwap ? (
            <div style={{ marginTop: 6, fontSize: '0.72rem', fontWeight: 700, color: GREEN }}>Clean swap</div>
          ) : null}
          {row.offer.offerType === 'percent' ? (
            <div style={{ marginTop: 8, display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
              {row.offer.salePrice != null ? (
                <span style={{ fontSize: '1.15rem', fontWeight: 750, color: INK }}>{money(row.offer.salePrice)}</span>
              ) : null}
              {row.local && row.offer.salePrice != null && row.offer.regularPrice != null && row.offer.salePrice < row.offer.regularPrice ? (
                <span style={{ fontSize: '0.75rem', color: MUTED }}>with free store rewards card</span>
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
      {row.local ? (
        <div style={{ marginTop: 10, fontSize: '0.75rem', fontWeight: 700, color: GREEN }}>
          {`In store near you · ${row.local.distanceMiles.toFixed(1)} mi`}
        </div>
      ) : null}
      <div style={{ marginTop: row.local ? 4 : 12, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: '15.5px', fontWeight: 700, color: GREEN }}>{row.offer.storeName}</span>
        {checked ? (
          <span style={{ fontSize: 12, color: MUTED, flexShrink: 0 }}>{`Updated ${checked}`}</span>
        ) : null}
      </div>
      {row.local ? (
        <div style={{ marginTop: 4, marginBottom: 2, fontSize: '0.75rem', color: MUTED }}>Price at this store · may differ at other stores.</div>
      ) : null}
      <a
        href={row.offer.productUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => noteTrend({
          kind: 'deal_click',
          productId: row.product.id,
          brand: row.product.brand,
          category: row.product.category,
          activeName: row.product.actives[0] ?? '',
        })}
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
        View deal
      </a>
    </article>
  );
}

type LocalDealPayload = {
  productId: string;
  chain: string;
  storeId: string;
  storeName: string;
  salePrice: number;
  regularPrice: number;
  pctOff: number;
  offerType: string;
  offerText: string | null;
  productUrl: string;
  distanceMiles: number;
  lastCheckedAt: string | null;
};

function mixLocal(top: FeedItem[], local: RankedDeal[]): FeedItem[] {
  if (local.length === 0) return top;
  const scored = top.map((item) => ({
    item,
    score: item.kind === 'brand'
      ? Math.max(0, ...item.products.map((row) => row.offer.effectivePctOff))
      : item.deal.offer.effectivePctOff,
  }));
  for (const deal of local) scored.push({ item: { kind: 'product', deal }, score: deal.offer.effectivePctOff });
  scored.sort((a, b) => b.score - a.score);
  return scored.map((row) => row.item);
}

function feedProducts(items: FeedItem[]): RankedDeal[] {
  return items.flatMap((item) => (item.kind === 'brand' ? item.products : [item.deal]));
}

function filterFeed(item: FeedItem, category: string): FeedItem[] {
  if (item.kind === 'product') return item.deal.product.category === category ? [item] : [];
  const products = item.products.filter((row) => row.product.category === category);
  return products.length > 0 ? [{ ...item, products }] : [];
}

function BrandPromoCard({ item }: { item: Extract<FeedItem, { kind: 'brand' }> }) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const products = item.products;
  const count = products.length;
  const visible = showAll ? products : products.slice(0, 4);
  const label = offerLabel(item.promo.offerType, item.promo.offerText);
  const helper = offerHelper(item.promo.offerType);
  const checked = updatedAgo(item.promo.lastCheckedAt) ?? updatedAgo(item.promo.createdAt);
  return (
    <article style={{
      background: '#fff',
      border: '1px solid rgba(45, 74, 62, 0.08)',
      borderRadius: 16,
      padding: '0.85rem',
      boxShadow: '0 8px 22px rgba(45, 74, 62, 0.05)',
    }}
    >
      <div style={{ fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.06em', color: MUTED }}>BRAND-WIDE PROMO</div>
      <div style={{ display: 'flex', gap: 12, marginTop: 8, alignItems: 'flex-start' }}>
        <DealProductImage id={item.promo.id} brand={item.promo.brand} productName={item.promo.brand} imageUrl="" />
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3 style={{ margin: 0, fontSize: '1rem', lineHeight: 1.25, color: INK }}>{`${item.promo.brand} · ${label}`}</h3>
          <div style={{ marginTop: 4, fontSize: '0.78rem', color: MUTED }}>{`at ${item.promo.storeName} · ${count} Clean products`}</div>
          {helper ? <div style={{ marginTop: 4, fontSize: '0.75rem', color: MUTED }}>{helper}</div> : null}
        </div>
      </div>
      <div style={{ marginTop: 12, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: '15.5px', fontWeight: 700, color: GREEN }}>{item.promo.storeName}</span>
        {checked ? <span style={{ fontSize: 12, color: MUTED, flexShrink: 0 }}>{`Updated ${checked}`}</span> : null}
      </div>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        style={{
          marginTop: 6,
          width: '100%',
          height: 42,
          boxSizing: 'border-box',
          borderRadius: 12,
          border: '1.5px solid #2d4a3e',
          background: 'transparent',
          color: GREEN,
          fontWeight: 700,
          fontFamily: 'inherit',
          WebkitAppearance: 'none',
        }}
      >
        {open ? 'Hide products ▴' : `See ${count} products ▾`}
      </button>
      {open ? (
        <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
          {visible.map((row) => (
            <div key={row.product.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <DealProductImage
                id={row.product.id}
                brand={row.product.brand}
                productName={row.product.productName}
                imageUrl={row.product.imageUrl}
                size={44}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: '0.86rem', lineHeight: 1.3, color: INK }}>{row.product.productName}</div>
                <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, color: INK }}>
                    {money(row.offer.offerType === 'percent' ? (row.offer.salePrice ?? row.offer.regularPrice ?? 0) : (row.offer.regularPrice ?? 0))}
                  </span>
                  <span style={{
                    fontSize: '11.5px',
                    fontWeight: 700,
                    color: GREEN,
                    background: '#eef5ef',
                    border: '1px solid rgba(45, 74, 62, 0.28)',
                    borderRadius: 999,
                    padding: '1px 6px',
                  }}
                  >
                    Clean
                  </span>
                </div>
                <a
                  href={row.offer.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => noteTrend({
                    kind: 'deal_click',
                    productId: row.product.id,
                    brand: row.product.brand,
                    category: row.product.category,
                    activeName: row.product.actives[0] ?? '',
                  })}
                  style={{
                    marginTop: 6,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: 32,
                    padding: '0 12px',
                    borderRadius: 8,
                    background: BLUE,
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    textDecoration: 'none',
                  }}
                >
                  View deal
                </a>
              </div>
            </div>
          ))}
          {count > 4 && !showAll ? (
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', color: MUTED }}>{`Showing 4 of ${count} Clean products`}</span>
              <button type="button" onClick={() => setShowAll(true)} style={{ border: 'none', background: 'transparent', color: GREEN, fontWeight: 700, fontFamily: 'inherit', minHeight: 32 }}>
                Show all
              </button>
            </div>
          ) : null}
        </div>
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
}: {
  visible: boolean;
  cabinetIds: string[];
  scanned: { id: string; verdict: string | null }[];
  searchQuery: string;
  seed?: Hold;
}) {
  const [subtab, setSubtab] = useState<Subtab>('clean');
  const [chip, setChip] = useState<Chip>('top');
  const [category, setCategory] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState(false);
  const [loading, setLoading] = useState(seed == null);
  const [ready, setReady] = useState(seed != null);
  const [hold, setHold] = useState<Hold | null>(seed ?? null);
  const [zip, setZip] = useState('');
  const [zipReady, setZipReady] = useState(false);
  const [sheetOff, setSheetOff] = useState(true);
  const [bannerOff, setBannerOff] = useState(true);
  const [zipOpen, setZipOpen] = useState(false);
  const [channel, setChannel] = useState<'all' | 'online' | 'store'>('all');
  const [localRows, setLocalRows] = useState<RankedDeal[]>([]);
  const priorityKey = `${cabinetIds.join(',')}|${scanned.map((item) => item.id).join(',')}`;

  useEffect(() => {
    void fetchSavedDealZip().then((remote) => {
      const saved = remote || readDealZip();
      if (saved) {
        writeDealZip(saved);
        setZip(saved);
        setSheetOff(true);
      } else {
        setSheetOff(sheetDismissed());
        setBannerOff(bannerDismissed());
      }
      setZipReady(true);
    });
  }, []);

  useEffect(() => {
    if (!zip) return undefined;
    let cancel = false;
    const priority = priorityKey.split('|').join(',');
    void fetch(`/api/local-deals?zip=${zip}&priority=${encodeURIComponent(priority)}`)
      .then((response) => response.json())
      .then(async (body: { deals?: LocalDealPayload[] }) => {
        const deals = Array.isArray(body.deals) ? body.deals : [];
        const products = await loadDealProducts(deals.map((deal) => deal.productId));
        if (cancel) return;
        const byId = new Map(products.map((product) => [product.id, product]));
        const next: RankedDeal[] = [];
        for (const deal of deals) {
          const product = byId.get(deal.productId);
          if (!product || product.verdict !== 'clean' || !deal.productUrl) continue;
          next.push({
            product,
            offer: {
              id: `local-${deal.chain}-${deal.storeId}-${deal.productId}`,
              productId: deal.productId,
              storeName: deal.storeName,
              productUrl: deal.productUrl,
              salePrice: deal.salePrice,
              regularPrice: deal.regularPrice,
              pctOff: deal.pctOff,
              effectivePctOff: deal.pctOff,
              offerType: offerTypeOf(deal.offerType),
              offerText: deal.offerText,
              promoId: null,
              couponNote: null,
              lastCheckedAt: deal.lastCheckedAt,
              expiresAt: null,
              inStock: true,
              isAffiliate: false,
              createdAt: deal.lastCheckedAt ?? '',
            },
            also: [],
            inCabinet: cabinetIds.includes(deal.productId),
            cleanSwap: false,
            local: { distanceMiles: deal.distanceMiles },
          });
        }
        setLocalRows(next);
      })
      .catch(() => {
        if (!cancel) setLocalRows([]);
      });
    return () => {
      cancel = true;
    };
  }, [zip, priorityKey, cabinetIds]);

  useEffect(() => {
    if (!visible || seed) return undefined;
    let cancel = false;
    void loadActiveDeals().then(async (loaded) => {
      const ids = new Set(loaded.offers.map((offer) => offer.productId));
      for (const id of cabinetIds) ids.add(id);
      for (const item of scanned) ids.add(item.id);
      const [rows, popular] = await Promise.all([
        loadDealProducts([...ids]),
        fetch('/api/trends').then((response) => response.json()).catch(() => ({ counts: {} })),
      ]);
      if (cancel) return;
      const counts = popular && typeof popular === 'object' && popular.counts && typeof popular.counts === 'object'
        ? popular.counts as Record<string, number>
        : {};
      setHold(rankSnapshot(rows, loaded.offers, loaded.promos, cabinetIds, scanned, searchQuery, new Map(Object.entries(counts))));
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
    // Rank once when Deal$ opens. Leaving the tab unmounts this page, so the next open ranks again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const snapshot = hold;
  const pickedRows = snapshot?.picked ?? [];
  const topItems = mixLocal(snapshot?.top ?? [], channel === 'online' ? [] : localRows);
  const storeItems = localRows.map((deal): FeedItem => ({ kind: 'product', deal }));
  const feed = channel === 'store' ? storeItems : topItems;
  const categories = categoryCounts(chip === 'picked' ? pickedRows : feedProducts(feed));
  const shownPicked = category ? pickedRows.filter((row) => row.product.category === category) : pickedRows;
  const shownTop = category ? feed.flatMap((item) => filterFeed(item, category)) : feed;
  const affiliate = feedProducts(topItems).some((row) => row.offer.isAffiliate)
    || (snapshot?.onSale ?? []).some((row) => row.offer.isAffiliate)
    || (snapshot?.similar ?? []).some((row) => row.offer.isAffiliate);

  function showCopied() {
    setToast(true);
    window.setTimeout(() => setToast(false), 1400);
  }

  return (
    <div style={{ height: '100%', overflow: 'auto', background: CANVAS, WebkitOverflowScrolling: 'touch' }}>
      <div style={{ padding: '16px 16px 28px', maxWidth: 560, margin: '0 auto' }}>
        {zipReady && !zip && sheetOff && !bannerOff ? (
          <ZipBanner onAdd={() => setZipOpen(true)} onDismiss={() => { dismissZipBanner(); setBannerOff(true); }} />
        ) : null}
        {zip ? <ZipPill zip={zip} onPress={() => setZipOpen(true)} /> : null}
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
                  setMenuOpen(false);
                }}
                style={{
                  height: '100%',
                  border: 'none',
                  background: selected ? BLUE : 'transparent',
                  color: selected ? '#fff' : GREEN,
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
        {zip ? (
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            {(['all', 'online', 'store'] as const).map((key) => (
              <button key={key} type="button" onClick={() => setChannel(key)} style={chipStyle(channel === key)}>
                {key === 'all' ? 'All' : key === 'online' ? 'Online' : 'In store'}
              </button>
            ))}
          </div>
        ) : null}

        {loading && !ready ? (
          <p style={{ marginTop: 28, color: MUTED, textAlign: 'center' }}>Loading deals…</p>
        ) : null}

        {ready && subtab === 'clean' ? (
          <>
            <div style={{ display: 'flex', gap: 8, marginTop: 14, alignItems: 'center', flexWrap: 'wrap' }}>
              {([
                ['top', 'Top Deals'],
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
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((open) => !open)}
                  style={chipStyle(Boolean(category))}
                >
                  {category ?? 'Categories ▾'}
                </button>
                {menuOpen ? (
                  <div style={{
                    position: 'absolute',
                    zIndex: 5,
                    top: 36,
                    right: 0,
                    minWidth: 210,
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
                  </div>
                ) : null}
              </div>
            </div>
            {channel === 'store' && localRows.length === 0 ? (
              <Empty text="No in-store deals near you right now. Online deals are still in All." />
            ) : (chip === 'picked' ? shownPicked.length : shownTop.length) === 0 ? (
              <Empty text="No deals yet. Check back soon." />
            ) : (
              <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
                {chip === 'picked'
                  ? shownPicked.map((row) => <DealCard key={row.product.id} row={row} showGrade onCopied={showCopied} />)
                  : shownTop.map((item) => item.kind === 'brand'
                    ? <BrandPromoCard key={item.promo.id} item={item} />
                    : <DealCard key={item.deal.product.id} row={item.deal} showGrade onCopied={showCopied} />)}
              </div>
            )}
          </>
        ) : null}

        {ready && subtab === 'cabinet' ? (
          <div style={{ marginTop: 16 }}>
            <h2 style={{ margin: '0 0 10px', fontSize: '1.05rem', color: GREEN }}>On sale from your Cabinet</h2>
            {(snapshot?.onSale.length ?? 0) === 0 ? (
              <Empty text="Nothing in your Cabinet is on sale right now." />
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                {snapshot?.onSale.map((row) => <DealCard key={row.product.id} row={row} showGrade onCopied={showCopied} />)}
              </div>
            )}
            {(snapshot?.similar.length ?? 0) > 0 ? (
              <>
                <h2 style={{ margin: '22px 0 10px', fontSize: '1.05rem', color: GREEN }}>Similar to what&apos;s in your cabinet</h2>
                <div style={{ display: 'grid', gap: 12 }}>
                  {snapshot?.similar.map((row) => <DealCard key={row.product.id} row={row} showGrade onCopied={showCopied} />)}
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        {ready && affiliate ? (
          <p style={{ marginTop: 22, fontSize: '0.75rem', lineHeight: 1.4, color: MUTED }}>
            Ratings stay 100% independent; we may earn a commission.
          </p>
        ) : null}
      </div>
      {zipReady && ((!zip && !sheetOff) || zipOpen) ? (
        <ZipSheet
          initial={zip}
          onClose={() => setZipOpen(false)}
          onSkip={!zip ? () => { dismissZipSheet(); setSheetOff(true); setZipOpen(false); } : undefined}
          onRemove={zip ? () => {
            clearDealZip();
            void syncDealZip(null);
            setZip('');
            setZipOpen(false);
            setLocalRows([]);
            setChannel('all');
            setBannerOff(false);
            setSheetOff(true);
          } : undefined}
          onSave={(next) => {
            writeDealZip(next);
            void syncDealZip(next);
            setZip(next);
            setSheetOff(true);
            setBannerOff(false);
            setZipOpen(false);
            setChannel('all');
          }}
        />
      ) : null}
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
