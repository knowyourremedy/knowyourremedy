import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

export async function POST(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Invites are unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { id?: string };
  if (!body.id) return Response.json({ error: 'Missing invite.' }, { status: 400 });
  const { data, error } = await admin
    .from('invite_links')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', body.id)
    .is('used_at', null)
    .is('revoked_at', null)
    .select('id')
    .maybeSingle();
  if (error) return Response.json({ error: 'Could not revoke the invite.' }, { status: 503 });
  if (!data) return Response.json({ error: 'That invite is already used or revoked.' }, { status: 409 });
  return Response.json({ ok: true });
}
