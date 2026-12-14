import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';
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

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Deals are unavailable until the server key is set.' }, { status: 503 });
  const listed = await admin
    .from('deals')
    .select('id, product_id, store_name, product_url, sale_price, regular_price, pct_off, coupon_note, last_checked_at, expires_at, in_stock, is_affiliate, created_at')
    .order('created_at', { ascending: false })
    .limit(200);
  if (listed.error) {
    const status = missingTable(listed.error.message) ? 503 : 500;
    return Response.json({ error: 'The deals table is not on the database yet.', rows: [] }, { status });
  }
  return Response.json({ rows: listed.data ?? [] });
}

async function productVerdict(admin: NonNullable<ReturnType<typeof adminClient>>, productId: string): Promise<'clean' | 'caution' | 'avoid' | null> {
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
  if (!storeName) return { error: 'Add the store name.' };
  if (!isProductPageUrl(productUrl)) return { error: 'Use the exact product page. A homepage or a search page is not a deal link.' };
  if (salePrice == null) return { error: 'Add the sale price.' };
  const pct = percentOff(salePrice, regularPrice, null);
  if (!qualifiesDeal(pct, couponNote)) return { error: 'A deal needs about 15% off, or a verified coupon.' };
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
      pct_off: pct > 0 ? pct : null,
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
  const verdict = await productVerdict(admin, productId);
  if (!verdict) return Response.json({ error: 'That product is not in the catalog.' }, { status: 400 });
  if (verdict === 'avoid') return Response.json({ error: 'Not clean products are not listed as deals.' }, { status: 400 });
  const built = dealPatch(body);
  if ('error' in built) return Response.json({ error: built.error }, { status: 400 });
  const inserted = await admin.from('deals').insert({ ...built.row, product_id: productId });
  if (inserted.error) {
    if (duplicateStore(inserted.error)) return Response.json({ error: DUPLICATE_STORE }, { status: 409 });
    return Response.json({ error: missingTable(inserted.error.message) ? 'The deals table is not on the database yet.' : 'Could not save that deal.' }, { status: 503 });
  }
  return Response.json({ ok: true });
}

export async function PATCH(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Deals are unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as DealBody;
  const id = text(body.id);
  if (!id) return Response.json({ error: 'Missing deal.' }, { status: 400 });
  if (body.expire === true) {
    const expired = await admin.from('deals').update({
      expires_at: new Date().toISOString(),
      in_stock: false,
      last_checked_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq('id', id);
    if (expired.error) return Response.json({ error: 'Could not expire that deal.' }, { status: 503 });
    return Response.json({ ok: true });
  }
  const existing = await admin.from('deals').select('product_id').eq('id', id).maybeSingle();
  const productId = text(body.productId) || text(existing.data?.product_id);
  const verdict = productId ? await productVerdict(admin, productId) : null;
  if (!verdict || verdict === 'avoid') return Response.json({ error: 'That product cannot be a deal.' }, { status: 400 });
  const built = dealPatch(body);
  if ('error' in built) return Response.json({ error: built.error }, { status: 400 });
  const updated = await admin.from('deals').update({ ...built.row, product_id: productId }).eq('id', id);
  if (updated.error) {
    if (duplicateStore(updated.error)) return Response.json({ error: DUPLICATE_STORE }, { status: 409 });
    return Response.json({ error: 'Could not update that deal.' }, { status: 503 });
  }
  return Response.json({ ok: true });
}
