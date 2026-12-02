import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';

export async function POST(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Invites are unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { token?: string; termsAcceptedAt?: string };
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  if (!token) return Response.json({ error: 'Missing invite.' }, { status: 400 });
  const terms = typeof body.termsAcceptedAt === 'string' ? body.termsAcceptedAt : new Date().toISOString();
  const { data, error } = await admin.rpc('redeem_founding_invite', {
    p_token: token,
    p_user: user.id,
    p_email: user.email,
    p_terms: terms,
  });
  if (error) return Response.json({ error: 'Could not redeem that invite. Apply the accounts migration first.' }, { status: 503 });
  const result = data as { ok?: boolean } | null;
  if (!result?.ok) return Response.json({ error: 'That invite is already used or revoked.' }, { status: 409 });
  return Response.json({ ok: true, planStatus: 'founding_free' });
}
