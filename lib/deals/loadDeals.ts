import type { ActiveIngredient, RatingRecord } from '@/lib/ratingRecord';
import { supabase } from '@/lib/supabase';
import { pickBestOffer } from '@/lib/deals/rankDeals';
import { effectivePercent, offerTypeOf } from '@/lib/deals/offers';
import { isProductPageUrl, percentOff, qualifiesDeal } from '@/lib/deals/productUrl';
import type { DealOffer, DealProduct, DealPromo } from '@/lib/deals/types';

type DealTableRow = {
  id: string;
  product_id: string;
  store_name: string;
  product_url: string;
  sale_price: number | string | null;
  regular_price: number | string | null;
  pct_off: number | string | null;
  effective_pct_off?: number | string | null;
  offer_type?: string | null;
  offer_text?: string | null;
  promo_id?: string | null;
  coupon_note: string | null;
  last_checked_at: string | null;
  expires_at: string | null;
  in_stock: boolean;
  is_affiliate: boolean;
  created_at: string;
};

const DEAL_COLUMNS = 'id, product_id, store_name, product_url, sale_price, regular_price, pct_off, coupon_note, last_checked_at, expires_at, in_stock, is_affiliate, created_at';
const DEAL_OFFER_COLUMNS = `${DEAL_COLUMNS}, offer_type, offer_text, effective_pct_off, promo_id`;

function money(value: number | string | null): number | null {
  if (value == null || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function offerFromRow(row: DealTableRow): DealOffer | null {
  if (!isProductPageUrl(row.product_url) || !row.in_stock) return null;
  if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) return null;
  const sale = money(row.sale_price);
  const regular = money(row.regular_price);
  const stored = money(row.pct_off);
  const offerType = offerTypeOf(row.offer_type);
  const pct = sale == null ? (stored ?? 0) : percentOff(sale, regular, stored);
  const effective = money(row.effective_pct_off ?? null) ?? effectivePercent(offerType, pct);
  if (offerType === 'percent') {
    if (sale == null || !qualifiesDeal(pct, row.coupon_note)) return null;
  } else if (regular == null) {
    return null;
  }
  return {
    id: row.id,
    productId: row.product_id,
    storeName: row.store_name.trim(),
    productUrl: row.product_url.trim(),
    salePrice: sale,
    regularPrice: regular,
    pctOff: pct,
    effectivePctOff: effective,
    offerType,
    offerText: row.offer_text?.trim() || null,
    promoId: row.promo_id ?? null,
    couponNote: row.coupon_note?.trim() || null,
    lastCheckedAt: row.last_checked_at,
    expiresAt: row.expires_at,
    inStock: row.in_stock,
    isAffiliate: row.is_affiliate,
    createdAt: row.created_at,
  };
}

function missingTable(message: string): boolean {
  return /does not exist|schema cache|PGRST205|42P01|relation/i.test(message);
}

function rowsToOffers(data: unknown): DealOffer[] {
  return ((data ?? []) as DealTableRow[]).map(offerFromRow).filter((row): row is DealOffer => row != null);
}

function promoFromRow(row: Record<string, unknown>): DealPromo | null {
  if (typeof row.id !== 'string' || typeof row.brand !== 'string' || typeof row.store_name !== 'string') return null;
  if (row.expires_at && new Date(String(row.expires_at)).getTime() <= Date.now()) return null;
  return {
    id: row.id,
    brand: row.brand.trim(),
    storeName: String(row.store_name).trim(),
    offerType: offerTypeOf(row.offer_type),
    offerText: typeof row.offer_text === 'string' ? row.offer_text.trim() || null : null,
    promoUrl: typeof row.promo_url === 'string' ? row.promo_url : null,
    lastCheckedAt: typeof row.last_checked_at === 'string' ? row.last_checked_at : null,
    expiresAt: typeof row.expires_at === 'string' ? row.expires_at : null,
    createdAt: typeof row.created_at === 'string' ? row.created_at : '',
  };
}

export async function loadBestDeal(productId: string): Promise<DealOffer | null> {
  if (!productId) return null;
  const extended = await supabase.from('deals').select(DEAL_OFFER_COLUMNS).eq('product_id', productId);
  let offers: DealOffer[] = [];
  if (extended.error && /offer_type|promo_id|effective_pct_off|schema cache|column/i.test(extended.error.message)) {
    const plain = await supabase.from('deals').select(DEAL_COLUMNS).eq('product_id', productId);
    if (plain.error) return null;
    offers = rowsToOffers(plain.data);
  } else if (extended.error) {
    return null;
  } else {
    offers = rowsToOffers(extended.data);
  }
  return pickBestOffer(offers);
}

export async function loadActiveDeals(): Promise<{ offers: DealOffer[]; promos: DealPromo[]; missing: boolean }> {
  const extended = await supabase.from('deals').select(DEAL_OFFER_COLUMNS);
  let offers: DealOffer[] = [];
  if (extended.error && /offer_type|promo_id|effective_pct_off|schema cache|column/i.test(extended.error.message)) {
    const plain = await supabase.from('deals').select(DEAL_COLUMNS);
    if (plain.error) return { offers: [], promos: [], missing: missingTable(plain.error.message) };
    offers = rowsToOffers(plain.data);
  } else if (extended.error) {
    return { offers: [], promos: [], missing: missingTable(extended.error.message) };
  } else {
    offers = rowsToOffers(extended.data);
  }
  const promoRead = await supabase
    .from('deal_promos')
    .select('id, brand, store_name, offer_type, offer_text, promo_url, last_checked_at, expires_at, created_at');
  const promos = promoRead.error
    ? []
    : ((promoRead.data ?? []) as Record<string, unknown>[]).flatMap((row) => {
      const promo = promoFromRow(row);
      return promo ? [promo] : [];
    });
  return { offers, promos, missing: false };
}

function actives(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (item && typeof item === 'object' ? (item as ActiveIngredient).name : ''))
    .filter((name) => name.trim().length > 0);
}

function imageUrl(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const url = (value as { url?: unknown }).url;
  return typeof url === 'string' ? url : '';
}

export function productFromRecord(record: RatingRecord): DealProduct {
  return {
    id: record.id,
    productName: record.productName,
    brand: record.brand,
    category: record.category,
    verdict: record.verdict,
    form: record.form ?? '',
    audience: record.audience === 'kids' || record.audience === 'adult' ? record.audience : '',
    minAge: typeof record.minAge === 'number' ? record.minAge : undefined,
    minAgeMonths: typeof record.minAgeMonths === 'number' ? record.minAgeMonths : undefined,
    maxAgeMonths: typeof record.maxAgeMonths === 'number' ? record.maxAgeMonths : undefined,
    imageUrl: record.productImage?.url ?? '',
    actives: record.activeIngredients.map((item) => item.name).filter(Boolean),
  };
}

export async function loadDealProducts(ids: string[]): Promise<DealProduct[]> {
  if (ids.length === 0) return [];
  const withMonths = await supabase
    .from('rating_records')
    .select('id, productName, brand, category, verdict, form, audience, "minAge", "minAgeMonths", "maxAgeMonths", productImage, activeIngredients')
    .in('id', ids);
  let data: Record<string, unknown>[] | null = (withMonths.data ?? null) as Record<string, unknown>[] | null;
  let error = withMonths.error;
  if (error && /minAgeMonths|maxAgeMonths/.test(error.message)) {
    const fallback = await supabase
      .from('rating_records')
      .select('id, productName, brand, category, verdict, form, audience, "minAge", productImage, activeIngredients')
      .in('id', ids);
    data = (fallback.data ?? null) as Record<string, unknown>[] | null;
    error = fallback.error;
  }
  if (error || !data) return [];
  return data.flatMap((row) => {
    const verdict = row.verdict;
    if (verdict !== 'clean' && verdict !== 'caution' && verdict !== 'avoid') return [];
    if (typeof row.id !== 'string' || typeof row.productName !== 'string') return [];
    return [{
      id: row.id,
      productName: row.productName,
      brand: typeof row.brand === 'string' ? row.brand : '',
      category: typeof row.category === 'string' ? row.category : '',
      verdict,
      form: typeof row.form === 'string' ? row.form : '',
      audience: row.audience === 'kids' || row.audience === 'adult' ? row.audience : '',
      minAge: typeof row.minAge === 'number' ? row.minAge : typeof row.minAge === 'string' && Number.isFinite(Number(row.minAge)) ? Number(row.minAge) : undefined,
      minAgeMonths: typeof row.minAgeMonths === 'number' ? row.minAgeMonths : typeof row.minAgeMonths === 'string' && Number.isFinite(Number(row.minAgeMonths)) ? Number(row.minAgeMonths) : undefined,
      maxAgeMonths: typeof row.maxAgeMonths === 'number' ? row.maxAgeMonths : typeof row.maxAgeMonths === 'string' && Number.isFinite(Number(row.maxAgeMonths)) ? Number(row.maxAgeMonths) : undefined,
      imageUrl: imageUrl(row.productImage),
      actives: actives(row.activeIngredients),
    }];
  });
}
