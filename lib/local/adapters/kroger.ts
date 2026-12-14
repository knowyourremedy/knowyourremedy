import { takeLocalBudget } from '@/lib/local/budget';
import { krogerProductId } from '@/lib/local/upc';
import type { LocalChainAdapter, LocalPrice, LocalPriceRead, LocalStore } from '@/lib/local/adapters/types';

const TOKEN_URL = 'https://api.kroger.com/v1/connect/oauth2/token';
const LOCATIONS_URL = 'https://api.kroger.com/v1/locations';
const PRODUCTS_URL = 'https://api.kroger.com/v1/products';
const BATCH = 50;

let token: { value: string; expiresAt: number } | null = null;

function credentials(): string | null {
  const id = process.env.KROGER_CLIENT_ID?.trim();
  const secret = process.env.KROGER_CLIENT_SECRET?.trim();
  if (!id || !secret) return null;
  return Buffer.from(`${id}:${secret}`).toString('base64');
}

async function accessToken(): Promise<string | null> {
  if (token && token.expiresAt > Date.now() + 30_000) return token.value;
  const basic = credentials();
  if (!basic) return null;
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials&scope=product.compact',
  }).catch(() => null);
  if (!response?.ok) return null;
  const body = await response.json().catch(() => null) as { access_token?: string; expires_in?: number } | null;
  if (!body?.access_token) return null;
  const seconds = typeof body.expires_in === 'number' ? body.expires_in : 1800;
  token = { value: body.access_token, expiresAt: Date.now() + seconds * 1000 };
  return token.value;
}

function numberAt(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value && typeof value === 'object' && typeof (value as { price?: unknown }).price === 'number') {
    return (value as { price: number }).price;
  }
  return null;
}

const BANNER_DOMAIN: Record<string, string> = {
  KROGER: 'kroger.com',
  FRED: 'fredmeyer.com',
  RALPHS: 'ralphs.com',
  KINGSOOPERS: 'kingsoopers.com',
  QFC: 'qfc.com',
  SMITHS: 'smithsfoodanddrug.com',
  FRYS: 'frysfood.com',
  HARRISTEETER: 'harristeeter.com',
  DILLONS: 'dillons.com',
  CITYMARKET: 'citymarket.com',
  MARIANOS: 'marianos.com',
  GERBES: 'gerbes.com',
  JAYC: 'jaycfoods.com',
  PAYLESS: 'pay-less.com',
  BAKERS: 'bakersplus.com',
  FOOD4LESS: 'food4less.com',
  FOODSCO: 'foodsco.net',
  METROMARKET: 'metromarket.net',
};

export function krogerBannerDomain(banner: string): string {
  return BANNER_DOMAIN[banner.trim().toUpperCase()] ?? 'kroger.com';
}

export function krogerProductPage(banner: string, description: string, productId: string): string {
  const slug = description
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
  return `https://www.${krogerBannerDomain(banner)}/p/${slug}/${productId}`;
}

function inStock(item: Record<string, unknown>): boolean {
  const inventory = item.inventory as { stockLevel?: unknown } | undefined;
  const fulfillment = item.fulfillment as { inStore?: unknown } | undefined;
  if (fulfillment?.inStore === true) return true;
  const level = String(inventory?.stockLevel ?? '').toUpperCase();
  return level === 'HIGH' || level === 'LOW';
}

function priceFromItem(item: Record<string, unknown>, productId: string, description: string, banner: string): LocalPrice | null {
  const price = item.price;
  if (!price || typeof price !== 'object') return null;
  const regular = numberAt((price as { regular?: unknown }).regular);
  if (regular == null || regular <= 0) return null;
  const promo = numberAt((price as { promo?: unknown }).promo);
  // A missing, zero, or equal promo is a successful read with no sale.
  // Dec 14, 2026: a free store loyalty-card price counts. The card says "with free store rewards card".
  // Prime-only and other paid memberships stay out.
  const sale = promo == null || promo <= 0 ? regular : promo;
  return {
    regular,
    sale,
    inStock: inStock(item),
    offerType: 'percent',
    offerText: null,
    productUrl: krogerProductPage(banner, description, productId),
  };
}

async function krogerGet(url: string): Promise<unknown | null> {
  const access = await accessToken();
  if (!access) return null;
  const response = await fetch(url, { headers: { Authorization: `Bearer ${access}`, Accept: 'application/json' } }).catch(() => null);
  if (!response?.ok) return null;
  return response.json().catch(() => null);
}

export const krogerAdapter: LocalChainAdapter = {
  chain: 'kroger',
  enabled() {
    return Boolean(credentials());
  },
  async findStores(zip, radiusMiles) {
    if (!takeLocalBudget('locations')) return null;
    const url = `${LOCATIONS_URL}?filter.zipCode.near=${encodeURIComponent(zip)}&filter.radiusInMiles=${radiusMiles}&filter.limit=50`;
    const body = await krogerGet(url) as { data?: unknown[] } | null;
    if (!body || !Array.isArray(body.data)) return null;
    const stores: LocalStore[] = [];
    for (const row of body.data) {
      if (!row || typeof row !== 'object') continue;
      const store = row as {
        locationId?: string;
        chain?: string;
        name?: string;
        address?: { addressLine1?: string; city?: string; state?: string; zipCode?: string };
        geolocation?: { latitude?: number; longitude?: number };
      };
      if (!store.locationId || typeof store.geolocation?.latitude !== 'number' || typeof store.geolocation.longitude !== 'number') continue;
      const banner = store.chain?.trim().toUpperCase() || 'KROGER';
      const address = [store.address?.addressLine1, store.address?.city, store.address?.state].filter(Boolean).join(', ');
      stores.push({
        chain: 'kroger',
        storeId: store.locationId,
        name: store.name?.trim() || 'Kroger',
        address,
        lat: store.geolocation.latitude,
        lng: store.geolocation.longitude,
        zip: store.address?.zipCode?.slice(0, 5) || zip,
        state: store.address?.state || '',
        banner,
      });
    }
    return stores;
  },
  async getPrice(storeId, upc, banner = 'KROGER') {
    const batch = await this.getPrices?.(storeId, [upc], banner);
    const read = batch?.[upc];
    return read?.outcome === 'priced' ? read.price : null;
  },
  async getPrices(storeId, upcs, banner = 'KROGER') {
    const out: Record<string, LocalPriceRead> = {};
    const ids: { upc: string; id: string }[] = [];
    for (const upc of upcs) {
      const id = krogerProductId(upc);
      if (!id) out[upc] = { outcome: 'absent' };
      else ids.push({ upc, id });
    }
    for (let index = 0; index < ids.length; index += BATCH) {
      const slice = ids.slice(index, index + BATCH);
      const rest = ids.slice(index);
      if (!takeLocalBudget('products', slice.length)) {
        for (const row of rest) out[row.upc] = { outcome: 'failed' };
        return out;
      }
      const productIds = slice.map((row) => row.id).join(',');
      const url = `${PRODUCTS_URL}?filter.productId=${encodeURIComponent(productIds)}&filter.locationId=${encodeURIComponent(storeId)}&filter.limit=${BATCH}`;
      const body = await krogerGet(url) as { data?: unknown[] } | null;
      if (!body || !Array.isArray(body.data)) {
        for (const row of slice) out[row.upc] = { outcome: 'failed' };
        continue;
      }
      for (const row of slice) out[row.upc] = { outcome: 'absent' };
      for (const row of body.data) {
        if (!row || typeof row !== 'object') continue;
        const product = row as { productId?: string; description?: string; items?: Record<string, unknown>[] };
        const match = slice.find((item) => item.id === product.productId);
        const first = product.items?.[0];
        if (!match || !first) continue;
        const description = typeof product.description === 'string'
          ? product.description
          : typeof first.description === 'string' ? first.description : '';
        const price = priceFromItem(first, product.productId || match.id, description, banner);
        if (price) out[match.upc] = { outcome: 'priced', price };
      }
    }
    return out;
  },
};
