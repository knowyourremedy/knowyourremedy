import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';
import { isMaster } from '@/lib/auth/master';
import { DEVICE_CAP, missingRelation } from '@/lib/account/devices';
import { jwtTimes, revokedSessionState } from '@/lib/account/deviceSession';

type DeviceBody = {
  deviceId?: string;
  label?: string;
  replaceOldest?: boolean;
  signOutId?: string;
};

type DeviceRow = {
  id: string;
  device_id: string;
  label: string;
  created_at: string;
  last_seen_at: string;
  session_id?: string | null;
  revoked_at?: string | null;
};

function unavailable() {
  return Response.json({ ready: false, exempt: false, devices: [], blocked: false, signedOut: false });
}

function bearerToken(request: Request): string {
  const header = request.headers.get('authorization') ?? '';
  return header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
}

function sessionIdFromJwt(token: string): string | null {
  return jwtTimes(token).sessionId;
}

function activeRows(rows: DeviceRow[]): DeviceRow[] {
  return rows.filter((row) => !row.revoked_at);
}

async function listDevices(admin: NonNullable<ReturnType<typeof adminClient>>, userId: string) {
  const full = await admin
    .from('active_devices')
    .select('id, device_id, label, created_at, last_seen_at, session_id, revoked_at')
    .eq('user_id', userId)
    .order('last_seen_at', { ascending: true });
  if (!full.error) return { rows: (full.data ?? []) as DeviceRow[], error: null };
  if (!missingRelation(full.error)) return { rows: [] as DeviceRow[], error: full.error };
  const basic = await admin
    .from('active_devices')
    .select('id, device_id, label, created_at, last_seen_at')
    .eq('user_id', userId)
    .order('last_seen_at', { ascending: true });
  return { rows: (basic.data ?? []) as DeviceRow[], error: basic.error };
}

async function revokeSession(admin: NonNullable<ReturnType<typeof adminClient>>, sessionId: string | null | undefined) {
  if (!sessionId) return false;
  const revoked = await admin.rpc('revoke_auth_session', { target_session: sessionId });
  return !revoked.error && revoked.data === true;
}

async function revokeDevice(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  userId: string,
  row: DeviceRow,
) {
  await revokeSession(admin, row.session_id);
  const marked = await admin
    .from('active_devices')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', row.id)
    .eq('user_id', userId);
  if (marked.error && missingRelation(marked.error)) {
    await admin.from('active_devices').delete().eq('id', row.id).eq('user_id', userId);
  }
}

export async function GET(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return unavailable();
  const listed = await listDevices(admin, user.id);
  if (listed.error) {
    if (missingRelation(listed.error)) return unavailable();
    return Response.json({ error: 'Devices could not be loaded.' }, { status: 503 });
  }
  const deviceId = new URL(request.url).searchParams.get('deviceId') ?? '';
  const mine = listed.rows.find((row) => row.device_id === deviceId);
  return Response.json({
    ready: true,
    exempt: isMaster(user.email),
    devices: activeRows(listed.rows).sort((a, b) => b.last_seen_at.localeCompare(a.last_seen_at)),
    blocked: false,
    signedOut: Boolean(mine?.revoked_at),
  });
}

export async function POST(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return unavailable();
  const body = await request.json().catch(() => ({})) as DeviceBody;
  const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
  const label = typeof body.label === 'string' && body.label.trim() ? body.label.trim().slice(0, 80) : 'Device';
  if (!deviceId) return Response.json({ error: 'Missing device.' }, { status: 400 });

  const listed = await listDevices(admin, user.id);
  if (listed.error) {
    if (missingRelation(listed.error)) return unavailable();
    return Response.json({ error: 'Devices could not be checked.' }, { status: 503 });
  }

  const existing = listed.rows.find((row) => row.device_id === deviceId);
  const tokenTimes = jwtTimes(bearerToken(request));
  if (revokedSessionState(existing, tokenTimes.sessionId, tokenTimes.issuedAtMs) === 'stale') {
    return Response.json({ ready: true, exempt: false, blocked: false, signedOut: true, devices: activeRows(listed.rows) });
  }

  const devices = activeRows(listed.rows).filter((row) => row.device_id !== deviceId);
  const exempt = isMaster(user.email);
  const now = new Date().toISOString();
  const sessionId = tokenTimes.sessionId;
  const freshAfterRevoke = Boolean(existing?.revoked_at);

  if ((!existing || freshAfterRevoke) && !exempt && devices.length >= DEVICE_CAP) {
    if (!body.replaceOldest) {
      const oldest = devices[0];
      return Response.json({
        ready: true,
        exempt: false,
        blocked: true,
        signedOut: false,
        oldestLabel: oldest?.label ?? 'an earlier device',
        devices,
      });
    }
    const oldest = devices[0];
    if (oldest) await revokeDevice(admin, user.id, oldest);
  }

  const payload: Record<string, string | null> = {
    user_id: user.id,
    device_id: deviceId,
    label,
    last_seen_at: now,
    revoked_at: null,
  };
  if (sessionId) payload.session_id = sessionId;
  let written = await admin.from('active_devices').upsert(payload, { onConflict: 'user_id,device_id' });
  if (written.error && missingRelation(written.error)) {
    written = await admin.from('active_devices').upsert({
      user_id: user.id,
      device_id: deviceId,
      label,
      last_seen_at: now,
    }, { onConflict: 'user_id,device_id' });
  }
  if (written.error) {
    if (missingRelation(written.error)) return unavailable();
    return Response.json({ error: 'This device could not be recorded.' }, { status: 503 });
  }

  const refreshed = await listDevices(admin, user.id);
  return Response.json({
    ready: true,
    exempt,
    blocked: false,
    signedOut: false,
    devices: activeRows(refreshed.rows).sort((a, b) => b.last_seen_at.localeCompare(a.last_seen_at)),
  });
}

export async function DELETE(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return unavailable();
  const body = await request.json().catch(() => ({})) as DeviceBody;
  const signOutId = typeof body.signOutId === 'string' ? body.signOutId : '';
  const deviceId = typeof body.deviceId === 'string' ? body.deviceId : '';
  const callerDeviceId = typeof (body as { callerDeviceId?: string }).callerDeviceId === 'string'
    ? (body as { callerDeviceId?: string }).callerDeviceId!.trim()
    : '';
  if (!signOutId && !deviceId) return Response.json({ error: 'Missing device.' }, { status: 400 });

  const listed = await listDevices(admin, user.id);
  if (listed.error) {
    if (missingRelation(listed.error)) return unavailable();
    return Response.json({ error: 'That device could not be signed out.' }, { status: 503 });
  }
  const row = listed.rows.find((item) => (signOutId ? item.id === signOutId : item.device_id === deviceId));
  if (!row) return Response.json({ ok: true, ready: true });

  const currentSession = sessionIdFromJwt(bearerToken(request));
  const signingOutSelf = Boolean(deviceId && row.device_id === deviceId)
    || Boolean(callerDeviceId && row.device_id === callerDeviceId)
    || Boolean(currentSession && row.session_id && row.session_id === currentSession);
  if (signingOutSelf) {
    await admin.from('active_devices').delete().eq('id', row.id).eq('user_id', user.id);
    return Response.json({ ok: true, ready: true, signedOut: true });
  }

  await revokeDevice(admin, user.id, row);
  return Response.json({ ok: true, ready: true, revokedSession: Boolean(row.session_id) });
}
