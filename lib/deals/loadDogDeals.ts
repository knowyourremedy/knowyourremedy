import { supabase } from '@/lib/supabase';
import { effectivePercent, offerTypeOf } from '@/lib/deals/offers';
import { isProductPageUrl, percentOff, qualifiesDeal } from '@/lib/deals/productUrl';
import type { DealOffer, DealProduct, DealPromo } from '@/lib/deals/types';
import { dogCatalogReady, dogProductById, dogProducts, loadDogCatalog, type DogProduct } from '@/lib/scan/dog/dogCatalog';
import { gradeDogProduct } from '@/lib/scan/dog/dogGrade';
import { dogGradeToVerdict, dogProductIdFromRecord, dogRecordId } from '@/lib/scan/dog/dogRecord';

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

const DEAL_COLUMNS = 'id, product_id, store_name, product_url, sale_price, regular_price, pct_off, coupon_note, last_checked_at, expires_at, in_stock, is_affiliate, created_at, offer_type, offer_text, effective_pct_off, promo_id';

function money(value: number | string | null): number | null {
  if (value == null || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function missingTable(message: string): boolean {
  return /does not exist|schema cache|PGRST205|42P01|relation/i.test(message);
}

function dogDealProductId(productId: string): string {
  return dogRecordId(dogProductIdFromRecord(productId));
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
    productId: dogDealProductId(row.product_id),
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

export function dogDealProduct(product: DogProduct, weightLbs: number | null): DealProduct | null {
  const grade = gradeDogProduct(product, weightLbs);
  if (grade === 'Not rated yet') return null;
  return {
    id: dogRecordId(product.id),
    productName: product.name,
    brand: product.brand,
    category: product.category ?? 'Dog',
    verdict: dogGradeToVerdict(grade),
    form: product.form ?? '',
    audience: '',
    imageUrl: product.imageUrl ?? '',
    imageIsBrandMark: product.isBrandMark === true,
    actives: product.ingredients.map((item) => item.canonicalName).filter(Boolean),
  };
}

export function dogDealProducts(weightLbs: number | null, ids?: string[]): DealProduct[] {
  const wanted = ids ? new Set(ids.map((id) => dogProductIdFromRecord(id))) : null;
  return dogProducts().flatMap((product) => {
    if (wanted && !wanted.has(product.id)) return [];
    const row = dogDealProduct(product, weightLbs);
    return row ? [row] : [];
  });
}

export async function loadActiveDogDeals(): Promise<{ offers: DealOffer[]; promos: DealPromo[]; missing: boolean }> {
  const deals = await supabase.from('dog_deals').select(DEAL_COLUMNS);
  if (deals.error) return { offers: [], promos: [], missing: missingTable(deals.error.message) };
  const offers = ((deals.data ?? []) as DealTableRow[]).map(offerFromRow).filter((row): row is DealOffer => row != null);
  const promoRead = await supabase
    .from('dog_deal_promos')
    .select('id, brand, store_name, offer_type, offer_text, promo_url, last_checked_at, expires_at, created_at');
  const promos = promoRead.error
    ? []
    : ((promoRead.data ?? []) as Record<string, unknown>[]).flatMap((row) => {
      const promo = promoFromRow(row);
      return promo ? [promo] : [];
    });
  return { offers, promos, missing: false };
}

export async function loadDogDealCatalog(weightLbs: number | null, ids: string[]): Promise<DealProduct[]> {
  if (!dogCatalogReady()) await loadDogCatalog();
  const rows = dogDealProducts(weightLbs, ids);
  const found = new Set(rows.map((row) => row.id));
  for (const id of ids) {
    if (found.has(dogDealProductId(id))) continue;
    const product = dogProductById(dogProductIdFromRecord(id));
    if (!product) continue;
    const row = dogDealProduct(product, weightLbs);
    if (row) rows.push(row);
  }
  return rows;
}
