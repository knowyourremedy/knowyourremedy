import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

const STATUSES = new Set(['new', 'added', 'ignored']);

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'The tally is unavailable until the server key is set.' }, { status: 503 });
  const status = new URL(request.url).searchParams.get('status')?.trim() ?? '';
  let query = admin.from('instant_grade_tally').select('id, barcode, product_name, brand_name, last_verdict, scan_count, status, last_seen_at').order('scan_count', { ascending: false }).limit(500);
  if (status && STATUSES.has(status)) query = query.eq('status', status);
  const { data, error } = await query;
  if (error) return Response.json({ error: 'The tally is not ready yet. Apply the accounts queue migration first.' }, { status: 503 });
  return Response.json({ rows: data ?? [] });
}

export async function POST(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'The tally is unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { id?: string; status?: string };
  if (!body.id || !body.status || !STATUSES.has(body.status)) {
    return Response.json({ error: 'Missing tally update.' }, { status: 400 });
  }
  const { error } = await admin.from('instant_grade_tally').update({ status: body.status }).eq('id', body.id);
  if (error) return Response.json({ error: 'Could not update that row.' }, { status: 503 });
  return Response.json({ ok: true });
}
