import { takeLocalBudget } from '@/lib/local/budget';
import { krogerProductId } from '@/lib/local/upc';
import type { LocalChainAdapter, LocalPrice, LocalStore } from '@/lib/local/adapters/types';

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

function memberOnly(price: unknown): boolean {
  const text = JSON.stringify(price ?? '').toLowerCase();
  return text.includes('member') || text.includes('loyalty');
}

function stockKnown(item: Record<string, unknown>): boolean | null {
  const inventory = item.inventory as { stockLevel?: unknown } | undefined;
  const fulfillment = item.fulfillment as { stockLevel?: unknown; inStore?: unknown } | undefined;
  const level = inventory?.stockLevel ?? fulfillment?.stockLevel ?? fulfillment?.inStore;
  if (level == null) return null;
  if (level === true) return true;
  if (level === false || level === 0) return false;
  const text = String(level).toUpperCase();
  if (text.includes('OUT')) return false;
  if (text === 'HIGH' || text === 'LOW' || text === 'IN_STOCK') return true;
  return null;
}

function priceFromItem(item: Record<string, unknown>, productId: string): LocalPrice | null {
  const price = item.price;
  if (!price || typeof price !== 'object' || memberOnly(price)) return null;
  const regular = numberAt((price as { regular?: unknown }).regular);
  const sale = numberAt((price as { promo?: unknown }).promo);
  const inStock = stockKnown(item);
  if (regular == null || sale == null || inStock == null) return null;
  return {
    regular,
    sale,
    inStock,
    offerType: 'percent',
    offerText: null,
    productUrl: `https://www.kroger.com/p/${productId}`,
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
        name?: string;
        address?: { addressLine1?: string; city?: string; state?: string; zipCode?: string };
        geolocation?: { latitude?: number; longitude?: number };
      };
      if (!store.locationId || typeof store.geolocation?.latitude !== 'number' || typeof store.geolocation.longitude !== 'number') continue;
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
      });
    }
    return stores;
  },
  async getPrice(storeId, upc) {
    const batch = await this.getPrices?.(storeId, [upc]);
    return batch ? batch[upc] ?? null : null;
  },
  async getPrices(storeId, upcs) {
    const ids = upcs.map((upc) => ({ upc, id: krogerProductId(upc) })).filter((row) => row.id);
    if (ids.length === 0) return {};
    const out: Record<string, LocalPrice | null> = {};
    for (const upc of upcs) out[upc] = null;
    for (let index = 0; index < ids.length; index += BATCH) {
      const slice = ids.slice(index, index + BATCH);
      if (!takeLocalBudget('products', slice.length)) return null;
      const productIds = slice.map((row) => row.id).join(',');
      const url = `${PRODUCTS_URL}?filter.productId=${encodeURIComponent(productIds)}&filter.locationId=${encodeURIComponent(storeId)}&filter.limit=${BATCH}`;
      const body = await krogerGet(url) as { data?: unknown[] } | null;
      if (!body || !Array.isArray(body.data)) return null;
      for (const row of body.data) {
        if (!row || typeof row !== 'object') continue;
        const product = row as { productId?: string; items?: Record<string, unknown>[] };
        const match = slice.find((item) => item.id === product.productId);
        const first = product.items?.[0];
        if (!match || !first) continue;
        out[match.upc] = priceFromItem(first, product.productId || match.id || '');
      }
    }
    return out;
  },
};
