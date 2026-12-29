import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

const STATUSES = new Set(['new', 'added', 'ignored']);

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'The tally is unavailable until the server key is set.' }, { status: 503 });
  const params = new URL(request.url).searchParams;
  const status = params.get('status')?.trim() ?? '';
  if (params.get('species') === 'dog') {
    let dogQuery = admin.from('dog_instant_grade_tally').select('id, product_name, brand_name, barcode, pack_count, form, category, inactive_lines, front_photo_path, ingredients_photo_path, facts_photo_path, latest_payload, last_verdict, scan_count, status, last_seen_at').order('scan_count', { ascending: false }).limit(500);
    if (status && STATUSES.has(status)) dogQuery = dogQuery.eq('status', status);
    const dog = await dogQuery;
    if (dog.error && /barcode|pack_count|latest_payload|column/i.test(dog.error.message)) {
      let fallback = admin.from('dog_instant_grade_tally').select('id, product_name, brand_name, last_verdict, scan_count, status, last_seen_at').order('scan_count', { ascending: false }).limit(500);
      if (status && STATUSES.has(status)) fallback = fallback.eq('status', status);
      const plain = await fallback;
      if (plain.error) return Response.json({ error: 'The dog tally is not ready yet.' }, { status: 503 });
      return Response.json({ rows: (plain.data ?? []).map((row) => ({ ...row, barcode: null, latest_payload: null })) });
    }
    if (dog.error) return Response.json({ error: 'The dog tally is not ready yet.' }, { status: 503 });
    const rows = [];
    for (const row of dog.data ?? []) {
      let frontUrl: string | null = null;
      if (row.front_photo_path) {
        const signed = await admin.storage.from('review-inbox').createSignedUrl(row.front_photo_path, 600);
        frontUrl = signed.data?.signedUrl ?? null;
      }
      rows.push({ ...row, front_photo_url: frontUrl });
    }
    return Response.json({ rows });
  }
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
  if (new URL(request.url).searchParams.get('species') === 'dog') {
    const dogUpdated = await admin.from('dog_instant_grade_tally').update({ status: body.status }).eq('id', body.id);
    if (dogUpdated.error) return Response.json({ error: 'Could not update that row.' }, { status: 503 });
    return Response.json({ ok: true });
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
