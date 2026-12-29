import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

const STATUSES = new Set(['new', 'resolved']);

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Feedback is unavailable until the server key is set.' }, { status: 503 });
  const params = new URL(request.url).searchParams;
  const status = params.get('status')?.trim() ?? '';
  const species = params.get('species') === 'dog' ? 'dog' : 'human';
  let query = admin.from('user_feedback').select('id, user_email, category, message, status, created_at, species').order('created_at', { ascending: false }).limit(500);
  if (status && STATUSES.has(status)) query = query.eq('status', status);
  query = query.eq('species', species);
  let { data, error } = await query;
  if (error && /species|column/i.test(error.message)) {
    if (species === 'dog') return Response.json({ rows: [] });
    let fallback = admin.from('user_feedback').select('id, user_email, category, message, status, created_at').order('created_at', { ascending: false }).limit(500);
    if (status && STATUSES.has(status)) fallback = fallback.eq('status', status);
    const plain = await fallback;
    data = (plain.data ?? []).map((row) => ({ ...row, species: 'human' }));
    error = plain.error;
  }
  if (error) return Response.json({ error: 'Feedback is not ready yet. Apply the accounts queue migration first.' }, { status: 503 });
  return Response.json({ rows: data ?? [] });
}

export async function POST(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Feedback is unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { id?: string; status?: string };
  if (!body.id || !body.status || !STATUSES.has(body.status)) {
    return Response.json({ error: 'Missing feedback update.' }, { status: 400 });
  }
  const { error } = await admin.from('user_feedback').update({ status: body.status }).eq('id', body.id);
  if (error) return Response.json({ error: 'Could not update that note.' }, { status: 503 });
  return Response.json({ ok: true });
}
