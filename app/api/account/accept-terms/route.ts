import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';

export async function POST(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Terms could not be recorded yet.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { termsAcceptedAt?: string };
  const at = typeof body.termsAcceptedAt === 'string' ? body.termsAcceptedAt : new Date().toISOString();
  const existing = await admin.from('profiles').select('terms_accepted_at').eq('id', user.id).maybeSingle();
  if (existing.error) return Response.json({ error: 'Terms could not be recorded yet.' }, { status: 503 });
  if (!existing.data) {
    const created = await admin.from('profiles').insert({ id: user.id, email: user.email, terms_accepted_at: at });
    if (created.error) return Response.json({ error: 'Terms could not be recorded yet.' }, { status: 503 });
    return Response.json({ ok: true });
  }
  if (existing.data.terms_accepted_at) return Response.json({ ok: true });
  const updated = await admin.from('profiles').update({ terms_accepted_at: at }).eq('id', user.id);
  if (updated.error) return Response.json({ error: 'Terms could not be recorded yet.' }, { status: 503 });
  return Response.json({ ok: true });
}
