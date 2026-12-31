import { adminClient } from '@/lib/supabase/serverAuth';

/** Public launch switch for the sign-up screens. Defaults to invite-only if the server key is missing. */
export async function GET() {
  const admin = adminClient();
  if (!admin) return Response.json({ inviteRequired: true });
  const { data, error } = await admin
    .from('app_launch_settings')
    .select('invite_required')
    .eq('id', 1)
    .maybeSingle();
  if (error || !data) return Response.json({ inviteRequired: true });
  return Response.json({ inviteRequired: data.invite_required !== false });
}
