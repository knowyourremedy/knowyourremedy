import { unfinishedSignupReason } from '@/lib/account/signupServer';
import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';
import type { SupabaseClient } from '@supabase/supabase-js';

type RedeemBody = { token?: string; termsAcceptedAt?: string };
type InviteLink = { id: string; used_by: string | null; revoked_at: string | null };
type ProfilePlan = {
  plan_status: string | null;
  founding_invite_id: string | null;
  terms_accepted_at: string | null;
  plan_granted_at: string | null;
};

function inviteError(status: 'missing' | 'revoked' | 'used', http: number) {
  const error = status === 'missing'
    ? 'That invite was not found.'
    : status === 'revoked'
      ? 'That invite was revoked.'
      : 'That invite has already been used.';
  return Response.json({ error, status }, { status: http });
}

async function ensureFoundingProfile(
  admin: SupabaseClient,
  user: { id: string; email: string },
  inviteId: string,
  terms: string,
): Promise<{ error: { message?: string } | null }> {
  const existing = await admin
    .from('profiles')
    .select('plan_status, founding_invite_id, terms_accepted_at, plan_granted_at')
    .eq('id', user.id)
    .maybeSingle();
  if (existing.error) return { error: existing.error };
  const row = existing.data as ProfilePlan | null;
  if (row?.plan_status === 'founding_free' && row.founding_invite_id) return { error: null };
  const now = new Date().toISOString();
  if (!row) {
    const created = await admin.from('profiles').insert({
      id: user.id,
      email: user.email,
      plan_status: 'founding_free',
      founding_invite_id: inviteId,
      plan_granted_at: now,
      terms_accepted_at: terms,
    });
    return { error: created.error };
  }
  const updated = await admin.from('profiles').update({
    plan_status: 'founding_free',
    founding_invite_id: row.founding_invite_id ?? inviteId,
    plan_granted_at: row.plan_granted_at ?? now,
    terms_accepted_at: row.terms_accepted_at ?? terms,
  }).eq('id', user.id);
  return { error: updated.error };
}

export async function POST(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Invites are unavailable until the server key is set.' }, { status: 503 });
  const unfinished = await unfinishedSignupReason(admin, user.id);
  if (unfinished === 'underage') {
    return Response.json({ error: 'You must be 18 or older to create an account. Parents can add a child\'s Cabinet inside their own account.' }, { status: 403 });
  }
  if (unfinished) {
    return Response.json({ error: 'Finish your birthday and agree to the Terms & Conditions and Privacy Policy before this invite can be used.' }, { status: 403 });
  }
  const body = await request.json().catch(() => ({})) as RedeemBody;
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
  if (result?.ok) return Response.json({ ok: true, planStatus: 'founding_free' });

  const link = await admin
    .from('invite_links')
    .select('id, used_by, revoked_at')
    .eq('token', token)
    .maybeSingle();
  if (link.error) return Response.json({ error: 'Could not redeem that invite. Apply the accounts migration first.' }, { status: 503 });
  const row = link.data as InviteLink | null;
  if (!row) return inviteError('missing', 404);
  if (row.used_by === user.id) {
    const saved = await ensureFoundingProfile(admin, user, row.id, terms);
    if (saved.error) return Response.json({ error: 'Could not redeem that invite. Apply the accounts migration first.' }, { status: 503 });
    return Response.json({ ok: true, planStatus: 'founding_free' });
  }
  if (row.revoked_at) return inviteError('revoked', 409);
  if (row.used_by) return inviteError('used', 409);
  return Response.json({ error: 'That invite is already used or revoked.', status: 'rejected' }, { status: 409 });
}
