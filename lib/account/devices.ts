const DEVICE_KEY = 'kyr_device_id';

export const DEVICE_CAP = 3;

export type ActiveDevice = {
  id: string;
  device_id: string;
  label: string;
  created_at: string;
  last_seen_at: string;
};

export function deviceId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem(DEVICE_KEY);
    if (existing && existing.length >= 8) return existing;
    const next = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `dev-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    window.localStorage.setItem(DEVICE_KEY, next);
    return next;
  } catch {
    return `dev-${Date.now()}`;
  }
}

export function deviceLabel(userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent): string {
  const ua = userAgent || '';
  const device = /iPhone/i.test(ua) ? 'iPhone'
    : /iPad/i.test(ua) ? 'iPad'
      : /Android/i.test(ua) ? 'Android'
        : /Mac OS X|Macintosh/i.test(ua) ? 'Mac'
          : /Windows/i.test(ua) ? 'Windows'
            : /Linux/i.test(ua) ? 'Linux'
              : 'Device';
  const browser = /Edg\//i.test(ua) ? 'Edge'
    : /Chrome\//i.test(ua) && !/Edg\//i.test(ua) ? 'Chrome'
      : /Safari\//i.test(ua) && !/Chrome\//i.test(ua) ? 'Safari'
        : /Firefox\//i.test(ua) ? 'Firefox'
          : 'Browser';
  return `${device} · ${browser}`;
}

export function missingRelation(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false;
  const message = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
  return message.includes('42p01')
    || message.includes('42703')
    || message.includes('does not exist')
    || message.includes('schema cache')
    || message.includes('could not find');
}
