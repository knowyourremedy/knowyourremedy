const ZIP_KEY = 'kyr-deal-zip';
const SHEET_KEY = 'kyr-deal-zip-sheet-dismissed';
const BANNER_KEY = 'kyr-deal-zip-banner-dismissed';

export function readDealZip(): string {
  if (typeof window === 'undefined') return '';
  const value = window.localStorage.getItem(ZIP_KEY) ?? '';
  return /^\d{5}$/.test(value) ? value : '';
}

export function sheetDismissed(): boolean {
  return typeof window !== 'undefined' && window.localStorage.getItem(SHEET_KEY) === '1';
}

export function bannerDismissed(): boolean {
  return typeof window !== 'undefined' && window.localStorage.getItem(BANNER_KEY) === '1';
}

export function writeDealZip(zip: string): void {
  window.localStorage.setItem(ZIP_KEY, zip);
  window.localStorage.setItem(SHEET_KEY, '1');
  window.localStorage.removeItem(BANNER_KEY);
}

export function dismissZipSheet(): void {
  window.localStorage.setItem(SHEET_KEY, '1');
}

export function dismissZipBanner(): void {
  window.localStorage.setItem(BANNER_KEY, '1');
}

export function clearDealZip(): void {
  window.localStorage.removeItem(ZIP_KEY);
  window.localStorage.setItem(SHEET_KEY, '1');
  window.localStorage.setItem(BANNER_KEY, '1');
}

export async function syncDealZip(zip: string | null): Promise<void> {
  const { supabase } = await import('@/lib/supabase');
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return;
  await fetch('/api/deal-zip', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ zip: zip ?? '' }),
  }).catch(() => undefined);
}

export async function fetchSavedDealZip(): Promise<string> {
  const { supabase } = await import('@/lib/supabase');
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return '';
  const response = await fetch('/api/deal-zip', { headers: { Authorization: `Bearer ${token}` } }).catch(() => null);
  if (!response?.ok) return '';
  const body = await response.json().catch(() => ({})) as { zip?: string | null };
  return body.zip && /^\d{5}$/.test(body.zip) ? body.zip : '';
}
