import { deviceId, deviceLabel } from '@/lib/account/devices';

export type DeviceCheck = {
  ready: boolean;
  blocked: boolean;
  oldestLabel: string;
  exempt: boolean;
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
    };
    if (!response.ok || body.ready === false) {
      return { ready: false, blocked: false, oldestLabel: '', exempt: false };
    }
    return {
      ready: true,
      blocked: Boolean(body.blocked),
      oldestLabel: body.oldestLabel || 'an earlier device',
      exempt: Boolean(body.exempt),
    };
  } catch {
    return { ready: false, blocked: false, oldestLabel: '', exempt: false };
  }
}
