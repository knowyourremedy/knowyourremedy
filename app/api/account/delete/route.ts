import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';

function missingTable(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const message = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
  return message.includes('42p01') || message.includes('does not exist') || message.includes('schema cache');
}

export async function POST(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Account deletion is unavailable right now.' }, { status: 503 });

  const steps = [
    admin.from('invite_links').update({ created_by: null }).eq('created_by', user.id),
    admin.from('invite_links').update({ used_by: null }).eq('used_by', user.id),
    admin.from('user_feedback').update({ user_id: null }).eq('user_id', user.id),
    admin.from('user_cabinet_items').delete().eq('user_id', user.id),
    admin.from('user_cabinet_profile_links').delete().eq('user_id', user.id),
    admin.from('active_devices').delete().eq('user_id', user.id),
    admin.from('user_scan_history').delete().eq('user_id', user.id),
    admin.from('family_profiles').delete().eq('user_id', user.id),
    admin.from('profiles').delete().eq('id', user.id),
  ];
  for (const step of steps) {
    const { error } = await step;
    if (error && !missingTable(error)) {
      return Response.json({ error: 'Account could not be deleted.' }, { status: 503 });
    }
  }

  const deleted = await admin.auth.admin.deleteUser(user.id);
  if (deleted.error) return Response.json({ error: 'Account could not be deleted.' }, { status: 503 });
  return Response.json({ ok: true });
}
