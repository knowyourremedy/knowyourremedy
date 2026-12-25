import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';
import { isMaster } from '@/lib/auth/master';
import { DEVICE_CAP, missingRelation } from '@/lib/account/devices';

type DeviceBody = {
  deviceId?: string;
  label?: string;
  replaceOldest?: boolean;
  signOutId?: string;
};

function unavailable() {
  return Response.json({ ready: false, exempt: false, devices: [], blocked: false });
}

export async function GET(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return unavailable();
  const listed = await admin
    .from('active_devices')
    .select('id, device_id, label, created_at, last_seen_at')
    .eq('user_id', user.id)
    .order('last_seen_at', { ascending: false });
  if (listed.error) {
    if (missingRelation(listed.error)) return unavailable();
    return Response.json({ error: 'Devices could not be loaded.' }, { status: 503 });
  }
  return Response.json({
    ready: true,
    exempt: isMaster(user.email),
    devices: listed.data ?? [],
    blocked: false,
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

  const listed = await admin
    .from('active_devices')
    .select('id, device_id, label, created_at, last_seen_at')
    .eq('user_id', user.id)
    .order('last_seen_at', { ascending: true });
  if (listed.error) {
    if (missingRelation(listed.error)) return unavailable();
    return Response.json({ error: 'Devices could not be checked.' }, { status: 503 });
  }

  const devices = listed.data ?? [];
  const existing = devices.find((row) => row.device_id === deviceId);
  const exempt = isMaster(user.email);
  const now = new Date().toISOString();

  if (!existing && !exempt && devices.length >= DEVICE_CAP) {
    if (!body.replaceOldest) {
      const oldest = devices[0];
      return Response.json({
        ready: true,
        exempt: false,
        blocked: true,
        oldestLabel: oldest?.label ?? 'an earlier device',
        devices,
      });
    }
    const oldest = devices[0];
    if (oldest) {
      await admin.from('active_devices').delete().eq('id', oldest.id).eq('user_id', user.id);
    }
  }

  const written = await admin.from('active_devices').upsert({
    user_id: user.id,
    device_id: deviceId,
    label,
    last_seen_at: now,
  }, { onConflict: 'user_id,device_id' });
  if (written.error) {
    if (missingRelation(written.error)) return unavailable();
    return Response.json({ error: 'This device could not be recorded.' }, { status: 503 });
  }

  const refreshed = await admin
    .from('active_devices')
    .select('id, device_id, label, created_at, last_seen_at')
    .eq('user_id', user.id)
    .order('last_seen_at', { ascending: false });
  return Response.json({
    ready: true,
    exempt,
    blocked: false,
    devices: refreshed.data ?? [],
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
  let query = admin.from('active_devices').delete().eq('user_id', user.id);
  if (signOutId) query = query.eq('id', signOutId);
  else if (deviceId) query = query.eq('device_id', deviceId);
  else return Response.json({ error: 'Missing device.' }, { status: 400 });
  const removed = await query;
  if (removed.error && !missingRelation(removed.error)) {
    return Response.json({ error: 'That device could not be signed out.' }, { status: 503 });
  }
  return Response.json({ ok: true, ready: !removed.error });
}
