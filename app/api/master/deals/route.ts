import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';
import { offerTypeOf } from '@/lib/deals/offers';
import { isProductPageUrl, percentOff, qualifiesDeal } from '@/lib/deals/productUrl';

type DealBody = {
  id?: unknown;
  productId?: unknown;
  storeName?: unknown;
  productUrl?: unknown;
  salePrice?: unknown;
  regularPrice?: unknown;
  couponNote?: unknown;
  expiresAt?: unknown;
  inStock?: unknown;
  isAffiliate?: unknown;
  expire?: unknown;
  offerType?: unknown;
  offerText?: unknown;
  promoId?: unknown;
  promoBrand?: unknown;
  promoUrl?: unknown;
};

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function money(value: unknown): number | null {
  if (value == null || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number) || number < 0) return null;
  return Math.round(number * 100) / 100;
}

function missingTable(message: string): boolean {
  return /does not exist|schema cache|PGRST205|42P01|relation/i.test(message);
}

const DUPLICATE_STORE = 'This product already has a deal at that store; edit it instead.';

function duplicateStore(error: { code?: string; message?: string } | null): boolean {
  return error?.code === '23505' || /23505|duplicate key/i.test(error?.message ?? '');
}

function dealTables(request: Request) {
  const dog = new URL(request.url).searchParams.get('species') === 'dog';
  return dog
    ? { deals: 'dog_deals', promos: 'dog_deal_promos' }
    : { deals: 'deals', promos: 'deal_promos' };
}

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Deals are unavailable until the server key is set.' }, { status: 503 });
  const tables = dealTables(request);
  const base = 'id, product_id, store_name, product_url, sale_price, regular_price, pct_off, coupon_note, last_checked_at, expires_at, in_stock, is_affiliate, created_at';
  const extended = await admin
    .from(tables.deals)
    .select(`${base}, offer_type, offer_text, effective_pct_off, promo_id`)
    .order('created_at', { ascending: false })
    .limit(200);
  const listed = extended.error && /offer_type|promo_id|effective_pct_off|column/i.test(extended.error.message)
    ? await admin.from(tables.deals).select(base).order('created_at', { ascending: false }).limit(200)
    : extended;
  if (listed.error) {
    const status = missingTable(listed.error.message) ? 503 : 500;
    return Response.json({ error: 'The deals table is not on the database yet.', rows: [], promos: [] }, { status });
  }
  const promos = await admin
    .from(tables.promos)
    .select('id, brand, store_name, offer_type, offer_text, promo_url, expires_at, last_checked_at, created_at')
    .order('created_at', { ascending: false })
    .limit(100);
  return Response.json({ rows: listed.data ?? [], promos: promos.error ? [] : promos.data ?? [] });
}

async function productVerdict(admin: NonNullable<ReturnType<typeof adminClient>>, productId: string, dog = false): Promise<'clean' | 'caution' | 'avoid' | null> {
  if (dog) {
    const { dogCatalogPayload } = await import('@/lib/scan/dog/dogCatalogData');
    const { bindDogCatalog, dogProductById } = await import('@/lib/scan/dog/dogCatalog');
    const { mergeDogCatalogRows } = await import('@/lib/scan/dog/dogCatalogStore');
    type DogCatalogRow = import('@/lib/scan/dog/dogCatalogStore').DogCatalogRow;
    const { dogGradeToVerdict } = await import('@/lib/scan/dog/dogRecord');
    const rows = await admin
      .from('dog_catalog_products')
      .select('id, published, overlay_of, brand, name, form, size_or_count, category, barcode, barcode_counts, barcode_count_numbers, image_url, ingredients_verbatim, ingredients, grade, grade_before_dose_check, why, dose_check')
      .eq('published', true);
    const payload = rows.error ? dogCatalogPayload() : mergeDogCatalogRows(dogCatalogPayload(), (rows.data ?? []) as DogCatalogRow[]);
    bindDogCatalog(payload);
    const product = dogProductById(productId);
    if (!product) return null;
    return dogGradeToVerdict(product.gradeBeforeDoseCheck);
  }
  const found = await admin.from('rating_records').select('id, verdict').eq('id', productId).maybeSingle();
  const verdict = found.data?.verdict;
  if (verdict === 'clean' || verdict === 'caution' || verdict === 'avoid') return verdict;
  return null;
}

function dealPatch(body: DealBody): { error: string } | { row: Record<string, unknown> } {
  const storeName = text(body.storeName);
  const productUrl = text(body.productUrl);
  const salePrice = money(body.salePrice);
  const regularPrice = money(body.regularPrice);
  const couponNote = text(body.couponNote);
  const offerType = offerTypeOf(body.offerType);
  if (!storeName) return { error: 'Add the store name.' };
  if (!isProductPageUrl(productUrl)) return { error: 'Use the exact product page. A homepage or a search page is not a deal link.' };
  if (offerType === 'percent' && salePrice == null) return { error: 'Add the sale price.' };
  if (offerType !== 'percent' && regularPrice == null) return { error: 'Add the regular price.' };
  const pct = salePrice == null ? 0 : percentOff(salePrice, regularPrice, null);
  if (offerType === 'percent' && !qualifiesDeal(pct, couponNote)) return { error: 'A deal needs about 15% off, or a verified coupon.' };
  let expiresAt: string | null = null;
  const expires = text(body.expiresAt);
  if (expires) {
    const parsed = new Date(expires);
    if (Number.isNaN(parsed.getTime())) return { error: 'The end date is not a date.' };
    expiresAt = parsed.toISOString();
  }
  return {
    row: {
      store_name: storeName,
      product_url: productUrl,
      sale_price: salePrice,
      regular_price: regularPrice,
      pct_off: offerType === 'percent' && pct > 0 ? pct : null,
      offer_type: offerType,
      offer_text: text(body.offerText) || null,
      coupon_note: couponNote || null,
      expires_at: expiresAt,
      in_stock: body.inStock !== false,
      is_affiliate: body.isAffiliate === true,
      last_checked_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  };
}

export async function POST(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Deals are unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as DealBody;
  const productId = text(body.productId);
  if (!productId) return Response.json({ error: 'Add the catalog product id.' }, { status: 400 });
  const dog = new URL(request.url).searchParams.get('species') === 'dog';
  const verdict = await productVerdict(admin, productId, dog);
  if (!verdict) return Response.json({ error: 'That product is not in the catalog.' }, { status: 400 });
  if (verdict === 'avoid') return Response.json({ error: 'Not clean products are not listed as deals.' }, { status: 400 });
  const built = dealPatch(body);
  if ('error' in built) return Response.json({ error: built.error }, { status: 400 });
  const promo = await promoIdFor(admin, body, dog);
  if ('error' in promo) return Response.json({ error: promo.error }, { status: 400 });
  const inserted = await insertDeal(admin, { ...built.row, product_id: productId, promo_id: promo.id }, dog);
  if (inserted.error) {
    if (duplicateStore(inserted.error)) return Response.json({ error: DUPLICATE_STORE }, { status: 409 });
    if (missingTable(inserted.error.message)) return Response.json({ error: 'The deals table is not on the database yet.' }, { status: 503 });
    if (/offer_type|promo_id|null value in column "sale_price"/i.test(inserted.error.message)) {
      return Response.json({ error: 'Apply the multi-buy migration before saving this offer.' }, { status: 503 });
    }
    return Response.json({ error: 'Could not save that deal.' }, { status: 503 });
  }
  return Response.json({ ok: true });
}

async function promoIdFor(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  body: DealBody,
  dog = false,
): Promise<{ id: string | null } | { error: string }> {
  const existing = text(body.promoId);
  if (existing) return { id: existing };
  const brand = text(body.promoBrand);
  if (!brand) return { id: null };
  const promoUrl = text(body.promoUrl);
  if (promoUrl && !isProductPageUrl(promoUrl)) return { error: 'The promo link has to be a product or brand page.' };
  const created = await admin.from(dog ? 'dog_deal_promos' : 'deal_promos').insert({
    brand,
    store_name: text(body.storeName),
    offer_type: offerTypeOf(body.offerType),
    offer_text: text(body.offerText) || null,
    promo_url: promoUrl || null,
    last_checked_at: new Date().toISOString(),
  }).select('id').single();
  if (created.error || !created.data?.id) return { error: 'Could not save that brand promo. Apply the multi-buy migration first.' };
  return { id: String(created.data.id) };
}

async function insertDeal(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  row: Record<string, unknown>,
  dog = false,
) {
  const table = dog ? 'dog_deals' : 'deals';
  const inserted = await admin.from(table).insert(row);
  if (
    inserted.error
    && /offer_type|promo_id|column/i.test(inserted.error.message)
    && row.offer_type === 'percent'
    && !row.promo_id
  ) {
    const rest = { ...row };
    delete rest.offer_type;
    delete rest.offer_text;
    delete rest.promo_id;
    return admin.from(table).insert(rest);
  }
  return inserted;
}

export async function PATCH(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Deals are unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as DealBody;
  const id = text(body.id);
  if (!id) return Response.json({ error: 'Missing deal.' }, { status: 400 });
  const dog = new URL(request.url).searchParams.get('species') === 'dog';
  const dealsTable = dog ? 'dog_deals' : 'deals';
  if (body.expire === true) {
    const expired = await admin.from(dealsTable).update({
      expires_at: new Date().toISOString(),
      in_stock: false,
      last_checked_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq('id', id);
    if (expired.error) return Response.json({ error: 'Could not expire that deal.' }, { status: 503 });
    return Response.json({ ok: true });
  }
  const existing = await admin.from(dealsTable).select('product_id').eq('id', id).maybeSingle();
  const productId = text(body.productId) || text(existing.data?.product_id);
  const verdict = productId ? await productVerdict(admin, productId, dog) : null;
  if (!verdict || verdict === 'avoid') return Response.json({ error: 'That product cannot be a deal.' }, { status: 400 });
  const built = dealPatch(body);
  if ('error' in built) return Response.json({ error: built.error }, { status: 400 });
  const promo = await promoIdFor(admin, body, dog);
  if ('error' in promo) return Response.json({ error: promo.error }, { status: 400 });
  const updated = await admin.from(dealsTable).update({ ...built.row, product_id: productId, promo_id: promo.id }).eq('id', id);
  if (updated.error) {
    if (duplicateStore(updated.error)) return Response.json({ error: DUPLICATE_STORE }, { status: 409 });
    if (/offer_type|promo_id|null value in column "sale_price"/i.test(updated.error.message)) {
      return Response.json({ error: 'Apply the multi-buy migration before saving this offer.' }, { status: 503 });
    }
    return Response.json({ error: 'Could not update that deal.' }, { status: 503 });
  }
  return Response.json({ ok: true });
}
