import { adminClient } from '@/lib/supabase/serverAuth';

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get('token')?.trim() ?? '';
  if (!token) return Response.json({ ok: false, status: 'missing' });
  const admin = adminClient();
  if (!admin) return Response.json({ ok: false, status: 'unavailable' }, { status: 503 });
  const { data, error } = await admin
    .from('invite_links')
    .select('used_at, revoked_at, label')
    .eq('token', token)
    .maybeSingle();
  if (error) return Response.json({ ok: false, status: 'unavailable' }, { status: 503 });
  if (!data) return Response.json({ ok: false, status: 'missing' });
  if (data.revoked_at) return Response.json({ ok: false, status: 'revoked' });
  if (data.used_at) return Response.json({ ok: false, status: 'used' });
  return Response.json({ ok: true, status: 'valid', label: data.label });
}
