import { randomBytes } from 'crypto';
import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

function originOf(request: Request): string {
  const host = request.headers.get('origin') || request.headers.get('x-forwarded-host');
  if (host && host.startsWith('http')) return host.replace(/\/$/, '');
  const proto = request.headers.get('x-forwarded-proto') || 'https';
  if (host) return `${proto}://${host}`;
  return 'https://www.knowyourremedy.com';
}

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Invites are unavailable until the server key is set.' }, { status: 503 });
  const { data, error } = await admin
    .from('invite_links')
    .select('id, token, label, created_at, used_by, used_by_email, used_at, revoked_at')
    .order('created_at', { ascending: false });
  if (error) return Response.json({ error: 'Invite list is not ready yet.' }, { status: 503 });
  const userIds = [...new Set((data ?? []).map((row) => row.used_by).filter((id): id is string => typeof id === 'string' && id.length > 0))];
  const active = new Map<string, string | null>();
  const acknowledged = new Map<string, string | null>();
  if (userIds.length > 0) {
    const profiles = await admin.from('profiles').select('id, last_active_at').in('id', userIds);
    if (!profiles.error) {
      for (const profile of profiles.data ?? []) {
        active.set(profile.id, typeof profile.last_active_at === 'string' ? profile.last_active_at : null);
      }
    }
    const notices = await admin.from('profiles').select('id, grade_notice_acknowledged_at').in('id', userIds);
    if (!notices.error) {
      for (const profile of notices.data ?? []) {
        const at = profile.grade_notice_acknowledged_at;
        acknowledged.set(profile.id, typeof at === 'string' ? at : null);
      }
    }
  }
  const origin = originOf(request);
  return Response.json({
    invites: (data ?? []).map((row) => {
      const { used_by, ...rest } = row;
      return {
        ...rest,
        last_active_at: used_by ? active.get(used_by) ?? null : null,
        grade_notice_acknowledged_at: used_by && acknowledged.has(used_by) ? acknowledged.get(used_by) ?? null : null,
        link: `${origin}/account?invite=${row.token}`,
        status: row.revoked_at ? 'revoked' : row.used_at ? 'used' : 'unused',
      };
    }),
  });
}

export async function POST(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Invites are unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { label?: string };
  const label = typeof body.label === 'string' ? body.label.trim().slice(0, 80) : '';
  const token = randomBytes(18).toString('base64url');
  const { data, error } = await admin
    .from('invite_links')
    .insert({ token, label: label || null, created_by: master.id, plan_status: 'founding_free' })
    .select('id, token, label')
    .single();
  if (error || !data) return Response.json({ error: 'Could not create the invite. Apply the accounts migration first.' }, { status: 503 });
  return Response.json({
    invite: data,
    link: `${originOf(request)}/account?invite=${data.token}`,
  });
}

export async function DELETE(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Invites are unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { id?: string };
  if (!body.id) return Response.json({ error: 'Missing invite.' }, { status: 400 });
  const existing = await admin.from('invite_links').select('id, revoked_at').eq('id', body.id).maybeSingle();
  if (existing.error) return Response.json({ error: 'Could not delete that invite.' }, { status: 503 });
  if (!existing.data) return Response.json({ error: 'That invite was not found.' }, { status: 404 });
  if (!existing.data.revoked_at) {
    return Response.json({ error: 'Only a revoked invite can be deleted.' }, { status: 400 });
  }
  const removed = await admin.from('invite_links').delete().eq('id', body.id).not('revoked_at', 'is', null);
  if (removed.error) return Response.json({ error: 'Could not delete that invite.' }, { status: 503 });
  return Response.json({ ok: true });
}
