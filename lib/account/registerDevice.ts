import { deviceId, deviceLabel } from '@/lib/account/devices';

export type DeviceCheck = {
  ready: boolean;
  blocked: boolean;
  oldestLabel: string;
  exempt: boolean;
  signedOut: boolean;
};

export async function registerThisDevice(token: string, replaceOldest = false): Promise<DeviceCheck> {
  try {
    const response = await fetch('/api/account/devices', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: deviceId(), label: deviceLabel(), replaceOldest }),
    });
    const body = await response.json().catch(() => ({})) as {
      ready?: boolean;
      blocked?: boolean;
      oldestLabel?: string;
      exempt?: boolean;
      signedOut?: boolean;
    };
    if (!response.ok || body.ready === false) {
      return { ready: false, blocked: false, oldestLabel: '', exempt: false, signedOut: false };
    }
    return {
      ready: true,
      blocked: Boolean(body.blocked),
      oldestLabel: body.oldestLabel || 'an earlier device',
      exempt: Boolean(body.exempt),
      signedOut: Boolean(body.signedOut),
    };
  } catch {
    return { ready: false, blocked: false, oldestLabel: '', exempt: false, signedOut: false };
  }
}

export async function releaseThisDevice(token: string): Promise<void> {
  try {
    await fetch('/api/account/devices', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId: deviceId() }),
    });
  } catch {
    // Signing out locally still matters if the device row cannot be cleared.
  }
}

export async function signOutThisDevice(): Promise<void> {
  const { supabase } = await import('@/lib/supabase');
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (token) await releaseThisDevice(token);
  await supabase.auth.signOut({ scope: 'local' });
}
