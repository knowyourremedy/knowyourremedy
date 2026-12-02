import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';
import { normalizeBarcode, normalizeOutOfScopeCategory } from '@/lib/scan/outOfScope';

function missingTable(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const message = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
  return message.includes('42p01') || message.includes('does not exist') || message.includes('schema cache');
}

export async function GET(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ outOfScope: false });
  const barcode = normalizeBarcode(new URL(request.url).searchParams.get('barcode') ?? '');
  if (barcode.length < 8) return Response.json({ outOfScope: false });
  const admin = adminClient();
  if (!admin) return Response.json({ outOfScope: false });
  const { data, error } = await admin
    .from('out_of_scope_barcodes')
    .select('category, product_name, brand_name')
    .eq('barcode', barcode)
    .maybeSingle();
  if (error || !data) return Response.json({ outOfScope: false });
  return Response.json({
    outOfScope: true,
    category: data.category,
    productName: data.product_name ?? '',
    brandName: data.brand_name ?? '',
  });
}

export async function POST(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Out-of-scope memory is unavailable.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as {
    barcode?: string;
    category?: string;
    productName?: string;
    brandName?: string;
  };
  const barcode = normalizeBarcode(typeof body.barcode === 'string' ? body.barcode : '');
  const category = normalizeOutOfScopeCategory(body.category);
  if (barcode.length < 8 || !category) return Response.json({ error: 'Missing barcode or category.' }, { status: 400 });
  const productName = typeof body.productName === 'string' ? body.productName.trim().slice(0, 160) : '';
  const brandName = typeof body.brandName === 'string' ? body.brandName.trim().slice(0, 120) : '';
  const now = new Date().toISOString();
  const existing = await admin.from('out_of_scope_barcodes').select('hit_count, product_name, brand_name').eq('barcode', barcode).maybeSingle();
  if (existing.error) {
    if (missingTable(existing.error)) return Response.json({ error: 'Out-of-scope memory is not ready yet.' }, { status: 503 });
    return Response.json({ error: 'Could not save that barcode.' }, { status: 503 });
  }
  if (existing.data) {
    const updated = await admin.from('out_of_scope_barcodes').update({
      category,
      hit_count: (existing.data.hit_count ?? 1) + 1,
      last_seen_at: now,
      product_name: productName || existing.data.product_name,
      brand_name: brandName || existing.data.brand_name,
    }).eq('barcode', barcode);
    if (updated.error) return Response.json({ error: 'Could not save that barcode.' }, { status: 503 });
    return Response.json({ ok: true });
  }
  const created = await admin.from('out_of_scope_barcodes').insert({
    barcode,
    category,
    product_name: productName || null,
    brand_name: brandName || null,
    hit_count: 1,
    first_seen_at: now,
    last_seen_at: now,
  });
  if (created.error) {
    if (missingTable(created.error)) return Response.json({ error: 'Out-of-scope memory is not ready yet.' }, { status: 503 });
    return Response.json({ error: 'Could not save that barcode.' }, { status: 503 });
  }
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Out-of-scope memory is unavailable.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { barcode?: string };
  const barcode = normalizeBarcode(typeof body.barcode === 'string' ? body.barcode : '');
  if (barcode.length < 8) return Response.json({ error: 'Missing barcode.' }, { status: 400 });
  const removed = await admin.from('out_of_scope_barcodes').delete().eq('barcode', barcode);
  if (removed.error) {
    if (missingTable(removed.error)) return Response.json({ ok: true });
    return Response.json({ error: 'Could not clear that barcode.' }, { status: 503 });
  }
  return Response.json({ ok: true });
}
