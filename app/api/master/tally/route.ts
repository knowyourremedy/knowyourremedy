import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

const STATUSES = new Set(['new', 'added', 'ignored']);

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'The tally is unavailable until the server key is set.' }, { status: 503 });
  const status = new URL(request.url).searchParams.get('status')?.trim() ?? '';
  const columns = 'id, barcode, product_name, brand_name, last_verdict, scan_count, status, last_seen_at';
  let query = admin.from('instant_grade_tally').select(`${columns}, latest_payload`).order('scan_count', { ascending: false }).limit(500);
  if (status && STATUSES.has(status)) query = query.eq('status', status);
  const first = await query;
  if (!first.error) return Response.json({ rows: first.data ?? [] });
  if (!/latest_payload/i.test(first.error.message)) {
    return Response.json({ error: 'The tally is not ready yet. Apply the accounts queue migration first.' }, { status: 503 });
  }
  let fallback = admin.from('instant_grade_tally').select(columns).order('scan_count', { ascending: false }).limit(500);
  if (status && STATUSES.has(status)) fallback = fallback.eq('status', status);
  const plain = await fallback;
  if (plain.error) return Response.json({ error: 'The tally is not ready yet. Apply the accounts queue migration first.' }, { status: 503 });
  return Response.json({ rows: (plain.data ?? []).map((row) => ({ ...row, latest_payload: null })) });
}

export async function POST(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'The tally is unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { id?: string; status?: string; latest_payload?: unknown };
  if (!body.id || !body.status || !STATUSES.has(body.status)) {
    return Response.json({ error: 'Missing tally update.' }, { status: 400 });
  }
  const patch: Record<string, unknown> = { status: body.status };
  if (body.latest_payload && typeof body.latest_payload === 'object') patch.latest_payload = body.latest_payload;
  const updated = await admin.from('instant_grade_tally').update(patch).eq('id', body.id);
  if (updated.error && /latest_payload/i.test(updated.error.message)) {
    const retry = await admin.from('instant_grade_tally').update({ status: body.status }).eq('id', body.id);
    if (retry.error) return Response.json({ error: 'Could not update that row.' }, { status: 503 });
    return Response.json({ ok: true });
  }
  if (updated.error) return Response.json({ error: 'Could not update that row.' }, { status: 503 });
  return Response.json({ ok: true });
}
