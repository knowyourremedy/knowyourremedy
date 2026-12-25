import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Barcode links are unavailable until the server key is set.' }, { status: 503 });
  const url = new URL(request.url);
  const query = (url.searchParams.get('q') ?? '').trim();
  const emptyOnly = url.searchParams.get('empty') === '1';
  if (query.length < 2) return Response.json({ rows: [] });
  const safe = query.replace(/[%_,]/g, ' ').trim();
  if (safe.length < 2) return Response.json({ rows: [] });
  const found = await admin
    .from('rating_records')
    .select('id, "productName", brand, form, barcode, verdict')
    .or(`productName.ilike.%${safe}%,brand.ilike.%${safe}%`)
    .order('id', { ascending: true })
    .limit(80);
  if (found.error) return Response.json({ error: 'Catalog search is not ready yet.' }, { status: 503 });
  const rows = (found.data ?? []).filter((row) => {
    if (!emptyOnly) return true;
    return typeof row.barcode !== 'string' || row.barcode.trim() === '';
  });
  return Response.json({
    rows: rows.map((row) => ({
      id: row.id,
      productName: row.productName,
      brand: row.brand,
      form: row.form ?? '',
      barcode: typeof row.barcode === 'string' ? row.barcode : '',
      verdict: row.verdict ?? '',
    })),
  });
}
