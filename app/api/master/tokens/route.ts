import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

const STATUSES = new Set(['open', 'locked', 'ignored']);

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'The token queue is unavailable until the server key is set.' }, { status: 503 });
  const status = new URL(request.url).searchParams.get('status')?.trim() ?? '';
  let query = admin.from('unlocked_token_queue').select('id, raw_token, hit_count, sample_products, status, last_seen_at').order('hit_count', { ascending: false }).limit(500);
  if (status && STATUSES.has(status)) query = query.eq('status', status);
  const { data, error } = await query;
  if (error) return Response.json({ error: 'The token queue is not ready yet. Apply the accounts queue migration first.' }, { status: 503 });
  return Response.json({ rows: data ?? [] });
}

export async function POST(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'The token queue is unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { id?: string; status?: string };
  if (!body.id || !body.status || !STATUSES.has(body.status)) {
    return Response.json({ error: 'Missing token update.' }, { status: 400 });
  }
  const { error } = await admin.from('unlocked_token_queue').update({ status: body.status }).eq('id', body.id);
  if (error) return Response.json({ error: 'Could not update that row.' }, { status: 503 });
  return Response.json({ ok: true });
}
