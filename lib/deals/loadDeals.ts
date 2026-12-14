import type { ActiveIngredient, RatingRecord } from '@/lib/ratingRecord';
import { supabase } from '@/lib/supabase';
import { isProductPageUrl, percentOff, qualifiesDeal } from '@/lib/deals/productUrl';
import type { DealOffer, DealProduct } from '@/lib/deals/types';

type DealTableRow = {
  id: string;
  product_id: string;
  store_name: string;
  product_url: string;
  sale_price: number | string;
  regular_price: number | string | null;
  pct_off: number | string | null;
  coupon_note: string | null;
  last_checked_at: string | null;
  expires_at: string | null;
  in_stock: boolean;
  is_affiliate: boolean;
  created_at: string;
};

function money(value: number | string | null): number | null {
  if (value == null || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function offerFromRow(row: DealTableRow): DealOffer | null {
  const sale = money(row.sale_price);
  if (sale == null || !isProductPageUrl(row.product_url)) return null;
  const regular = money(row.regular_price);
  const stored = money(row.pct_off);
  const pct = percentOff(sale, regular, stored);
  if (!qualifiesDeal(pct, row.coupon_note)) return null;
  if (!row.in_stock) return null;
  if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) return null;
  return {
    id: row.id,
    productId: row.product_id,
    storeName: row.store_name.trim(),
    productUrl: row.product_url.trim(),
    salePrice: sale,
    regularPrice: regular,
    pctOff: pct,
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

export async function loadActiveDeals(): Promise<{ offers: DealOffer[]; missing: boolean }> {
  const { data, error } = await supabase
    .from('deals')
    .select('id, product_id, store_name, product_url, sale_price, regular_price, pct_off, coupon_note, last_checked_at, expires_at, in_stock, is_affiliate, created_at');
  if (error) return { offers: [], missing: missingTable(error.message) };
  const offers = ((data ?? []) as DealTableRow[]).map(offerFromRow).filter((row): row is DealOffer => row != null);
  return { offers, missing: false };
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
    imageUrl: record.productImage?.url ?? '',
    actives: record.activeIngredients.map((item) => item.name).filter(Boolean),
  };
}

export async function loadDealProducts(ids: string[]): Promise<DealProduct[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase
    .from('rating_records')
    .select('id, productName, brand, category, verdict, form, audience, productImage, activeIngredients')
    .in('id', ids);
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).flatMap((row) => {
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
      imageUrl: imageUrl(row.productImage),
      actives: actives(row.activeIngredients),
    }];
  });
}
