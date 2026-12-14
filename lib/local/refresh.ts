import type { SupabaseClient } from '@supabase/supabase-js';
import { krogerAdapter } from '@/lib/local/adapters/kroger';
import type { LocalChainAdapter, LocalPrice } from '@/lib/local/adapters/types';
import { barcodeDigits, percentOffRounded, qualifiesLocalPrice } from '@/lib/local/upc';
import { isZip, milesBetween, zipCentroid } from '@/lib/local/zip';

const FRESH_MS = 12 * 60 * 60 * 1000;
const RADIUS = 15;
const adapters: Record<string, LocalChainAdapter> = { kroger: krogerAdapter };

export type LocalDealView = {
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

type ProductTarget = { id: string; upc: string };
function missing(message: string): boolean {
  return /does not exist|schema cache|PGRST205|42P01|relation|deal_zip/i.test(message);
}

export async function loadLocalDeals(
  admin: SupabaseClient,
  zip: string,
  priorityIds: string[],
): Promise<{ deals: LocalDealView[]; missing: boolean }> {
  if (!isZip(zip)) return { deals: [], missing: false };
  const origin = zipCentroid(zip);
  if (!origin) return { deals: [], missing: false };
  const status = await admin.from('local_chain_status').select('chain, enabled');
  if (status.error) return { deals: [], missing: missing(status.error.message) };
  const enabled = (status.data ?? []).filter((row) => row.enabled === true).map((row) => String(row.chain));
  const deals: LocalDealView[] = [];
  for (const chain of enabled) {
    const adapter = adapters[chain];
    if (!adapter?.enabled()) continue;
    const stores = await adapter.findStores(zip, RADIUS);
    if (!stores) continue;
    const near = stores
      .map((store) => ({ ...store, miles: milesBetween(origin, store) }))
      .filter((store) => store.miles <= RADIUS)
      .sort((a, b) => a.miles - b.miles)
      .slice(0, 8);
    for (const store of near) {
      await admin.from('local_stores').upsert({
        chain: store.chain,
        store_id: store.storeId,
        name: store.name,
        address: store.address,
        lat: store.lat,
        lng: store.lng,
        zip: store.zip,
        state: store.state,
        banner: store.banner,
        last_seen_at: new Date().toISOString(),
      });
    }
    const targets = await targetProducts(admin, priorityIds);
    let ok = 0;
    let tried = 0;
    for (const store of near) {
      const refreshed = await refreshStore(admin, adapter, store, targets);
      tried += refreshed.tried;
      ok += refreshed.ok;
      deals.push(...refreshed.deals.map((deal) => ({ ...deal, distanceMiles: Number(store.miles.toFixed(1)) })));
    }
    if (tried > 0) {
      await admin.from('local_chain_status').update({
        last_success_rate: Math.round((ok / tried) * 10000) / 100,
        last_test_at: new Date().toISOString(),
      }).eq('chain', chain);
    }
  }
  return { deals, missing: false };
}

async function targetProducts(admin: SupabaseClient, priorityIds: string[]): Promise<ProductTarget[]> {
  const ids = [...new Set(priorityIds.filter(Boolean))].slice(0, 30);
  const targets: ProductTarget[] = [];
  const seen = new Set<string>();
  const addRows = (rows: { id?: string; barcode?: string | null; verdict?: string }[] | null) => {
    for (const row of rows ?? []) {
      if (row.verdict !== 'clean' || !row.id || seen.has(row.id)) continue;
      const upc = barcodeDigits(row.barcode)[0];
      if (!upc) continue;
      seen.add(row.id);
      targets.push({ id: row.id, upc });
    }
  };
  if (ids.length > 0) {
    const priority = await admin.from('rating_records').select('id, barcode, verdict').in('id', ids);
    addRows(priority.data);
  }
  if (targets.length < 40) {
    const more = await admin.from('rating_records').select('id, barcode, verdict').eq('verdict', 'clean').not('barcode', 'is', null).limit(40);
    addRows(more.data);
  }
  return targets.slice(0, 40);
}

async function bannerFor(
  admin: SupabaseClient,
  store: { chain: string; storeId: string; banner?: string },
): Promise<string> {
  if (store.banner?.trim()) return store.banner.trim();
  const row = await admin.from('local_stores').select('banner').eq('chain', store.chain).eq('store_id', store.storeId).maybeSingle();
  return typeof row.data?.banner === 'string' && row.data.banner.trim() ? row.data.banner.trim() : 'KROGER';
}

async function refreshStore(
  admin: SupabaseClient,
  adapter: LocalChainAdapter,
  store: { chain: string; storeId: string; name: string; miles: number; banner?: string },
  targets: ProductTarget[],
): Promise<{ deals: LocalDealView[]; tried: number; ok: number }> {
  const ids = targets.map((target) => target.id);
  const cached = ids.length === 0
    ? { data: [] }
    : await admin.from('local_deals').select('product_id, sale_price, regular_price, pct_off, offer_type, offer_text, product_url, last_checked_at, in_stock, fail_count').eq('chain', store.chain).eq('store_id', store.storeId).in('product_id', ids);
  const byProduct = new Map((cached.data ?? []).map((row) => [String(row.product_id), row]));
  const stale = targets.filter((target) => {
    const row = byProduct.get(target.id);
    if (!row?.last_checked_at) return true;
    return Date.now() - new Date(String(row.last_checked_at)).getTime() > FRESH_MS;
  });
  let prices: Record<string, LocalPrice | null> | null = {};
  if (stale.length > 0 && adapter.getPrices) {
    const banner = await bannerFor(admin, store);
    prices = await adapter.getPrices(store.storeId, stale.map((target) => target.upc), banner);
  }
  const deals: LocalDealView[] = [];
  let tried = 0;
  let ok = 0;
  for (const target of targets) {
    const row = byProduct.get(target.id);
    const fresh = row?.last_checked_at && Date.now() - new Date(String(row.last_checked_at)).getTime() <= FRESH_MS;
    if (fresh && row?.in_stock && row.sale_price != null && row.regular_price != null && row.product_url) {
      deals.push(viewFrom(target.id, store, row));
      continue;
    }
    if (!stale.some((item) => item.id === target.id)) continue;
    tried += 1;
    const price = prices ? prices[target.upc] : null;
    const saved = await applyPrice(admin, target, store, row, price);
    // A returned price is a successful read, even when it is not a deal.
    // Null means the product was missing or the request failed.
    if (price) ok += 1;
    if (saved) deals.push(saved);
  }
  return { deals, tried, ok };
}

function viewFrom(
  productId: string,
  store: { chain: string; storeId: string; name: string },
  row: { sale_price: number | string; regular_price: number | string; pct_off?: number | string | null; offer_type?: string | null; offer_text?: string | null; product_url: string; last_checked_at?: string | null },
): LocalDealView {
  return {
    productId,
    chain: store.chain,
    storeId: store.storeId,
    storeName: store.name,
    salePrice: Number(row.sale_price),
    regularPrice: Number(row.regular_price),
    pctOff: Number(row.pct_off ?? percentOffRounded(Number(row.regular_price), Number(row.sale_price))),
    offerType: row.offer_type || 'percent',
    offerText: row.offer_text ?? null,
    productUrl: row.product_url,
    distanceMiles: 0,
    lastCheckedAt: row.last_checked_at ?? null,
  };
}

async function applyPrice(
  admin: SupabaseClient,
  target: ProductTarget,
  store: { chain: string; storeId: string; name: string },
  previous: { sale_price?: number | string | null; regular_price?: number | string | null; fail_count?: number | null; in_stock?: boolean | null; product_url?: string | null; offer_type?: string | null; offer_text?: string | null; pct_off?: number | string | null } | undefined,
  price: LocalPrice | null,
): Promise<LocalDealView | null> {
  const now = new Date().toISOString();
  const base = { product_id: target.id, chain: store.chain, store_id: store.storeId, store_name: store.name, last_checked_at: now };
  if (!price) {
    if (!previous) return null;
    const fails = Number(previous.fail_count ?? 0) + 1;
    await admin.from('local_deals').upsert({
      ...base,
      sale_price: previous.sale_price ?? null,
      regular_price: previous.regular_price ?? null,
      pct_off: previous.pct_off ?? null,
      offer_type: previous.offer_type ?? 'percent',
      offer_text: previous.offer_text ?? null,
      product_url: previous.product_url ?? null,
      in_stock: fails >= 2 ? false : Boolean(previous.in_stock),
      fail_count: fails,
      expires_at: fails >= 2 ? now : null,
    }, { onConflict: 'product_id,chain,store_id' });
    return null;
  }
  if (!qualifiesLocalPrice(price.regular, price.sale, price.inStock)) {
    await admin.from('local_deals').upsert({
      ...base,
      sale_price: price.sale,
      regular_price: price.regular,
      pct_off: percentOffRounded(price.regular, price.sale),
      offer_type: price.offerType,
      offer_text: price.offerText,
      product_url: price.productUrl,
      in_stock: false,
      fail_count: 0,
      expires_at: now,
    }, { onConflict: 'product_id,chain,store_id' });
    return null;
  }
  const changed = previous?.sale_price != null && Number(previous.sale_price) !== price.sale
    || previous?.regular_price != null && Number(previous.regular_price) !== price.regular;
  const pct = percentOffRounded(price.regular, price.sale);
  await admin.from('local_deals').upsert({
    ...base,
    sale_price: price.sale,
    regular_price: price.regular,
    pct_off: pct,
    offer_type: price.offerType,
    offer_text: price.offerText,
    product_url: price.productUrl,
    in_stock: !changed,
    fail_count: 0,
    expires_at: changed ? now : null,
  }, { onConflict: 'product_id,chain,store_id' });
  if (changed) return null;
  return {
    productId: target.id,
    chain: store.chain,
    storeId: store.storeId,
    storeName: store.name,
    salePrice: price.sale,
    regularPrice: price.regular,
    pctOff: pct,
    offerType: price.offerType,
    offerText: price.offerText,
    productUrl: price.productUrl,
    distanceMiles: 0,
    lastCheckedAt: now,
  };
}
