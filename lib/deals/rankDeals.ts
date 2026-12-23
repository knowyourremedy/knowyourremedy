import { baseForm } from '@/lib/scan/catalogMatch';
import { isKidsAudience } from '@/lib/scan/brandNames';
import type { DealOffer, DealProduct, DealPromo, FeedItem, RankedDeal } from '@/lib/deals/types';

export type DealSignals = {
  cabinetIds: ReadonlySet<string>;
  brands: ReadonlySet<string>;
  categories: ReadonlySet<string>;
  queries: readonly string[];
  popularity: ReadonlyMap<string, number>;
};

const NEAR_TIE_CENTS = 5;

export function keyText(value: string): string {
  return value.trim().toLowerCase();
}

export function activeKey(name: string): string {
  return name.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
}

function formKey(form: string): string {
  return baseForm(form) || keyText(form);
}

/** Collapse category labels that name the same shelf, such as Allergies and Allergy. */
export function categoryKey(value: string): string {
  let text = value.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  text = text.replace(/ support$/, '');
  if (text.endsWith('ies')) text = `${text.slice(0, -3)}y`;
  else if (text.endsWith('s') && !text.endsWith('ss')) text = text.slice(0, -1);
  return text;
}

function kids(audience: string): boolean {
  return isKidsAudience(audience);
}

function freshness(iso: string | null): number {
  if (!iso) return 0;
  const age = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(age) || age < 0) return 8;
  const days = age / 86_400_000;
  if (days <= 2) return 18;
  if (days <= 7) return 12;
  if (days <= 21) return 6;
  return 0;
}

function personal(product: DealProduct, signals: DealSignals): number {
  let score = 0;
  if (signals.cabinetIds.has(product.id)) score += 24;
  if (signals.brands.has(keyText(product.brand))) score += 12;
  if (signals.categories.has(keyText(product.category))) score += 8;
  const hay = `${product.brand} ${product.productName} ${product.category}`.toLowerCase();
  if (signals.queries.some((query) => query.length >= 2 && hay.includes(query))) score += 10;
  return score;
}

function globalScore(offer: DealOffer, product: DealProduct, signals: DealSignals): number {
  const pop = Math.min(16, signals.popularity.get(product.id) ?? 0);
  return offer.effectivePctOff + freshness(offer.lastCheckedAt) + pop + personal(product, signals) * 0.35;
}

function betterOffer(left: DealOffer, right: DealOffer): DealOffer {
  if (left.salePrice != null && right.salePrice != null) {
    const gap = Math.round((left.salePrice - right.salePrice) * 100);
    if (Math.abs(gap) > NEAR_TIE_CENTS) return gap < 0 ? left : right;
    if (left.isAffiliate !== right.isAffiliate) return left.isAffiliate ? left : right;
    return gap <= 0 ? left : right;
  }
  if (left.effectivePctOff !== right.effectivePctOff) {
    return left.effectivePctOff > right.effectivePctOff ? left : right;
  }
  if (left.isAffiliate !== right.isAffiliate) return left.isAffiliate ? left : right;
  return left;
}

export function pickBestOffer(offers: readonly DealOffer[]): DealOffer | null {
  if (offers.length === 0) return null;
  return offers.reduce((best, row) => betterOffer(best, row));
}

export function groupOffers(offers: DealOffer[]): Map<string, { offer: DealOffer; also: DealOffer[] }> {
  const grouped = new Map<string, DealOffer[]>();
  for (const offer of offers) {
    const list = grouped.get(offer.productId) ?? [];
    list.push(offer);
    grouped.set(offer.productId, list);
  }
  const out = new Map<string, { offer: DealOffer; also: DealOffer[] }>();
  for (const [productId, list] of grouped) {
    const best = pickBestOffer(list);
    if (!best) continue;
    out.set(productId, { offer: best, also: list.filter((row) => row.id !== best.id) });
  }
  return out;
}

function diversify(rows: RankedDeal[], windowSize = 6, cap = 1): RankedDeal[] {
  const kept: RankedDeal[] = [];
  const deferred: RankedDeal[] = [];
  const counts = new Map<string, number>();
  for (const row of rows) {
    const brand = keyText(row.product.brand);
    const used = counts.get(brand) ?? 0;
    if (kept.length < windowSize && used >= cap) deferred.push(row);
    else {
      kept.push(row);
      counts.set(brand, used + 1);
    }
  }
  return [...kept, ...deferred];
}

function card(product: DealProduct, grouped: { offer: DealOffer; also: DealOffer[] }, signals: DealSignals, cleanSwap: boolean): RankedDeal {
  return {
    product,
    offer: grouped.offer,
    also: grouped.also.flatMap((row) => (
      row.salePrice == null ? [] : [{ storeName: row.storeName, salePrice: row.salePrice }]
    )),
    inCabinet: signals.cabinetIds.has(product.id),
    cleanSwap,
  };
}

function swapIds(products: DealProduct[], scannedNotClean: readonly DealProduct[]): Set<string> {
  const ids = new Set<string>();
  for (const product of products) {
    if (product.verdict !== 'clean') continue;
    const actives = new Set(product.actives.map(activeKey).filter(Boolean));
    const form = formKey(product.form);
    const hit = scannedNotClean.some((scanned) => {
      if (scanned.id === product.id) return false;
      if (keyText(scanned.category) !== keyText(product.category)) return false;
      const scannedActives = scanned.actives.map(activeKey).filter(Boolean);
      const shared = scannedActives.some((name) => actives.has(name));
      const sameForm = form && formKey(scanned.form) === form;
      return shared || sameForm;
    });
    if (hit) ids.add(product.id);
  }
  return ids;
}

export function rankCleanDeals(
  products: DealProduct[],
  offers: DealOffer[],
  signals: DealSignals,
  mode: 'top' | 'picked',
  scannedNotClean: readonly DealProduct[] = [],
): RankedDeal[] {
  const grouped = groupOffers(offers);
  const swaps = swapIds(products, scannedNotClean);
  const rows: { row: RankedDeal; score: number; personalScore: number }[] = [];
  for (const product of products) {
    if (product.verdict !== 'clean') continue;
    const pack = grouped.get(product.id);
    if (!pack) continue;
    rows.push({
      row: card(product, pack, signals, swaps.has(product.id)),
      score: globalScore(pack.offer, product, signals),
      personalScore: personal(product, signals),
    });
  }
  rows.sort((a, b) => (mode === 'picked' ? b.personalScore - a.personalScore : b.score - a.score) || b.row.offer.effectivePctOff - a.row.offer.effectivePctOff);
  const ordered = diversify(rows.map((item) => item.row));
  const early = ordered.findIndex((row) => row.cleanSwap);
  if (early > 3) {
    const [swap] = ordered.splice(early, 1);
    ordered.splice(2, 0, swap);
  }
  return ordered;
}

function salePriceOf(row: RankedDeal): number {
  return row.offer.salePrice ?? row.offer.regularPrice ?? 0;
}

/** Bigger effective discounts first. Ties use the higher sale price, then the product name. */
export function compareDealDiscount(left: RankedDeal, right: RankedDeal): number {
  return right.offer.effectivePctOff - left.offer.effectivePctOff
    || salePriceOf(right) - salePriceOf(left)
    || left.product.productName.localeCompare(right.product.productName);
}

export function brandStores(products: readonly RankedDeal[]): string[] {
  const names = new Map<string, string>();
  for (const row of products) {
    const remember = (storeName: string) => {
      const trimmed = storeName.trim();
      if (!trimmed) return;
      const key = trimmed.toLocaleLowerCase('en');
      if (!names.has(key)) names.set(key, trimmed);
    };
    remember(row.offer.storeName);
    for (const extra of row.also) remember(extra.storeName);
  }
  return [...names.values()];
}

/** 1 store keeps the name. 2 stores list both. 3 or more show only the count. */
export function brandStoreLine(stores: readonly string[]): string {
  if (stores.length <= 1) return stores[0] ?? '';
  if (stores.length === 2) return `${stores[0]} · ${stores[1]}`;
  return `${stores.length} stores`;
}

export function bestEffectivePct(products: readonly RankedDeal[]): number {
  return products.reduce((best, row) => Math.max(best, row.offer.effectivePctOff), 0);
}

function feedBestPct(item: FeedItem): number {
  return item.kind === 'brand' ? bestEffectivePct(item.products) : item.deal.offer.effectivePctOff;
}

function feedName(item: FeedItem): string {
  return item.kind === 'brand' ? item.brand : item.deal.product.productName;
}

/** The collapsed brand card that holds a deep-linked product, if that product is grouped. */
export function collapsedBrandForProduct(items: readonly FeedItem[], productId: string): Extract<FeedItem, { kind: 'brand' }> | null {
  for (const item of items) {
    if (item.kind === 'brand' && item.products.some((row) => row.product.id === productId)) return item;
  }
  return null;
}

/** Top Deal$ folds every brand with 2 or more live deals into one card, then sorts by best effective % off. */
export function rankTopDeals(
  products: DealProduct[],
  offers: DealOffer[],
  signals: DealSignals,
  promos: readonly DealPromo[] = [],
  scannedNotClean: readonly DealProduct[] = [],
): FeedItem[] {
  const grouped = groupOffers(offers);
  const swaps = swapIds(products, scannedNotClean);
  const rows: RankedDeal[] = [];
  for (const product of products) {
    if (product.verdict !== 'clean') continue;
    const pack = grouped.get(product.id);
    if (!pack) continue;
    rows.push(card(product, pack, signals, swaps.has(product.id)));
  }
  rows.sort(compareDealDiscount);
  const byBrand = new Map<string, RankedDeal[]>();
  for (const row of rows) {
    const key = keyText(row.product.brand);
    const list = byBrand.get(key) ?? [];
    list.push(row);
    byBrand.set(key, list);
  }
  const promoByBrand = new Map<string, DealPromo>();
  for (const promo of promos) {
    const key = keyText(promo.brand);
    if (!promoByBrand.has(key)) promoByBrand.set(key, promo);
  }
  const items: FeedItem[] = [];
  for (const members of byBrand.values()) {
    members.sort(compareDealDiscount);
    if (members.length >= 2) {
      const brand = members[0].product.brand;
      items.push({
        kind: 'brand',
        brand,
        promo: promoByBrand.get(keyText(brand)) ?? null,
        products: members,
      });
      continue;
    }
    items.push({ kind: 'product', deal: members[0] });
  }
  items.sort((left, right) => feedBestPct(right) - feedBestPct(left) || feedName(left).localeCompare(feedName(right)));
  return items;
}

function audienceMatches(left: string, right: string): boolean {
  return kids(left) === kids(right);
}

export function rankCabinetDeals(
  products: DealProduct[],
  offers: DealOffer[],
  cabinetProducts: readonly DealProduct[],
  signals: DealSignals,
): { onSale: RankedDeal[]; similar: RankedDeal[] } {
  const grouped = groupOffers(offers);
  const byId = new Map(products.map((product) => [product.id, product]));
  const onSale: RankedDeal[] = [];
  for (const cabinet of cabinetProducts) {
    if (cabinet.verdict !== 'clean' && cabinet.verdict !== 'caution') continue;
    const pack = grouped.get(cabinet.id);
    const product = byId.get(cabinet.id) ?? cabinet;
    if (!pack) continue;
    onSale.push(card(product, pack, signals, false));
  }
  onSale.sort((a, b) => b.offer.effectivePctOff - a.offer.effectivePctOff);
  const used = new Set(onSale.map((row) => row.product.id));
  const similarPicks: { row: RankedDeal; active: boolean; form: boolean }[] = [];
  for (const product of products) {
    if (product.verdict !== 'clean' || used.has(product.id)) continue;
    const pack = grouped.get(product.id);
    if (!pack) continue;
    const shelf = categoryKey(product.category);
    if (!shelf) continue;
    const drivers = cabinetProducts.filter((cabinet) => (
      categoryKey(cabinet.category) === shelf && audienceMatches(cabinet.audience, product.audience)
    ));
    if (drivers.length === 0) continue;
    const names = new Set(product.actives.map(activeKey).filter(Boolean));
    const active = drivers.some((cabinet) => (
      cabinet.actives.map(activeKey).some((name) => name.length > 0 && names.has(name))
    ));
    const form = formKey(product.form);
    const sameForm = form.length > 0 && drivers.some((cabinet) => formKey(cabinet.form) === form);
    similarPicks.push({ row: card(product, pack, signals, false), active, form: sameForm });
    used.add(product.id);
  }
  similarPicks.sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1;
    if (a.form !== b.form) return a.form ? -1 : 1;
    return b.row.offer.effectivePctOff - a.row.offer.effectivePctOff;
  });
  const similar = similarPicks.slice(0, Math.max(0, 10 - onSale.length)).map((item) => item.row);
  return { onSale, similar };
}

export function categoryCounts(rows: RankedDeal[]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const name = row.product.category.trim();
    if (!name) continue;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}
