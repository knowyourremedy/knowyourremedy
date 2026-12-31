import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

const STATUSES = new Set(['new', 'read', 'archived']);

function shownStatus(status: string): 'new' | 'read' | 'archived' {
  if (status === 'archived') return 'archived';
  if (status === 'read' || status === 'resolved') return 'read';
  return 'new';
}

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Feedback is unavailable until the server key is set.' }, { status: 503 });
  const params = new URL(request.url).searchParams;
  const species = params.get('species') === 'dog' ? 'dog' : 'human';
  const { data, error } = await admin
    .from('user_feedback')
    .select('id, user_id, display_name, category, message, status, created_at, species, product_name, product_id, photo_path')
    .eq('species', species)
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) return Response.json({ error: 'Feedback is not ready yet. Apply the feedback inbox migration first.' }, { status: 503 });
  const rows = [];
  for (const row of data ?? []) {
    let photoUrl: string | null = null;
    if (row.photo_path) {
      const signed = await admin.storage.from('feedback-photos').createSignedUrl(row.photo_path, 60 * 30);
      photoUrl = signed.data?.signedUrl ?? null;
    }
    const shortId = String(row.user_id ?? '').replace(/-/g, '').slice(0, 4).toUpperCase();
    rows.push({
      id: row.id,
      displayName: row.display_name || (shortId ? `Member ${shortId}` : 'Member'),
      category: row.category,
      message: row.message,
      status: shownStatus(row.status),
      createdAt: row.created_at,
      productName: row.product_name,
      productId: row.product_id,
      photoUrl,
    });
  }
  const counts = {
    new: rows.filter((row) => row.status === 'new').length,
    read: rows.filter((row) => row.status === 'read').length,
    archived: rows.filter((row) => row.status === 'archived').length,
  };
  return Response.json({ rows, counts });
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
