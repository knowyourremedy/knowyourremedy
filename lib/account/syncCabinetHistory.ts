import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  loadPreviewCabinetIds,
  loadPreviewViewed,
  loadPreviouslyScanned,
  loadSavedScanIds,
  loadStarredScans,
  PREVIOUSLY_SCANNED_CAP,
  replaceAccountMirror,
  subscribePreviewCabinet,
  subscribePreviewViewed,
  subscribePreviouslyScanned,
  subscribeSavedScans,
  subscribeStarredScans,
  type PreviouslyScannedItem,
  type ViewedEntry,
} from '@/lib/scan-preview/previewClient';

function missingTable(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const message = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
  return message.includes('42p01') || message.includes('does not exist') || message.includes('schema cache');
}

function userClient(token: string): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon || typeof window === 'undefined') return null;
  return createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

type CabinetRow = { item_key: string; kind: string; payload: PreviouslyScannedItem | { id?: string } | null };
type HistoryRow = { scan_id: string; upc: string; scanned_at: string; payload: PreviouslyScannedItem & { kind?: string; id?: string; at?: string } };

export function startAccountSync(token: string): () => void {
  const client = userClient(token);
  if (!client) return () => {};
  let stopped = false;
  let remoteReady = false;
  let applying = false;
  let timer = 0;
  let cleanup = () => {};

  const push = async (userId: string) => {
    if (!remoteReady || applying || stopped) return;
    const products = loadPreviewCabinetIds();
    const starred = loadStarredScans();
    const saved = new Set(loadSavedScanIds());
    const cabinet = [
      ...products.map((id) => ({
        user_id: userId,
        item_key: id,
        kind: 'product',
        payload: { id },
        updated_at: new Date().toISOString(),
      })),
      ...[...saved].map((id) => {
        const item = starred.find((scan) => scan.id === id);
        return {
          user_id: userId,
          item_key: id,
          kind: 'scan',
          payload: item ?? { id },
          updated_at: item?.at ?? new Date().toISOString(),
        };
      }),
    ];
    const history = [
      ...loadPreviouslyScanned().map((item) => ({
        user_id: userId,
        scan_id: item.id,
        upc: item.upc,
        scanned_at: item.at,
        payload: item,
      })),
      ...loadPreviewViewed().map((entry) => ({
        user_id: userId,
        scan_id: `viewed:${entry.id}`,
        upc: '',
        scanned_at: entry.at ?? new Date().toISOString(),
        payload: { kind: 'viewed', id: entry.id, at: entry.at },
      })),
    ];
    if (cabinet.length === 0) {
      await client.from('user_cabinet_items').delete().eq('user_id', userId);
    } else {
      const cabinetWrite = await client.from('user_cabinet_items').upsert(cabinet, { onConflict: 'user_id,item_key' });
      if (cabinetWrite.error) return;
      const existing = await client.from('user_cabinet_items').select('item_key').eq('user_id', userId);
      const keep = new Set(cabinet.map((row) => row.item_key));
      const drop = (existing.data ?? []).map((row) => row.item_key).filter((key) => !keep.has(key));
      if (drop.length > 0) await client.from('user_cabinet_items').delete().eq('user_id', userId).in('item_key', drop);
    }
    if (history.length === 0) {
      await client.from('user_scan_history').delete().eq('user_id', userId);
    } else {
      const historyWrite = await client.from('user_scan_history').upsert(history, { onConflict: 'user_id,scan_id' });
      if (!historyWrite.error) {
        const existing = await client.from('user_scan_history').select('scan_id').eq('user_id', userId);
        const keep = new Set(history.map((row) => row.scan_id));
        const drop = (existing.data ?? []).map((row) => row.scan_id).filter((id) => !keep.has(id));
        if (drop.length > 0) await client.from('user_scan_history').delete().eq('user_id', userId).in('scan_id', drop);
      }
    }
  };

  const schedule = (userId: string) => {
    if (!remoteReady || applying) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { void push(userId); }, 400);
  };

  void (async () => {
    const { data } = await client.auth.getUser(token);
    const userId = data.user?.id;
    if (!userId || stopped) return;
    const [cabinetRes, historyRes] = await Promise.all([
      client.from('user_cabinet_items').select('item_key, kind, payload').eq('user_id', userId),
      client.from('user_scan_history').select('scan_id, upc, scanned_at, payload').eq('user_id', userId),
    ]);
    if (stopped) return;
    if (missingTable(cabinetRes.error) || missingTable(historyRes.error)) return;
    if (cabinetRes.error || historyRes.error) return;

    const remoteCabinet = (cabinetRes.data ?? []) as CabinetRow[];
    const remoteHistory = (historyRes.data ?? []) as HistoryRow[];
    const productIds = new Set(loadPreviewCabinetIds());
    const savedIds = new Set(loadSavedScanIds());
    const starred = new Map(loadStarredScans().map((item) => [item.id, item]));
    for (const row of remoteCabinet) {
      if (row.kind === 'product') productIds.add(row.item_key);
      if (row.kind === 'scan') {
        savedIds.add(row.item_key);
        const payload = row.payload;
        if (payload && typeof payload === 'object' && 'upc' in payload && payload.upc) {
          starred.set(row.item_key, payload as PreviouslyScannedItem);
        }
      }
    }
    const scanned = new Map(loadPreviouslyScanned().map((item) => [item.id, item]));
    const viewed = new Map(loadPreviewViewed().map((entry) => [entry.id, entry]));
    for (const row of remoteHistory) {
      if (row.payload?.kind === 'viewed' && row.payload.id) {
        viewed.set(row.payload.id, { id: row.payload.id, at: row.payload.at });
        continue;
      }
      if (row.payload && row.payload.id && row.payload.upc) scanned.set(row.payload.id, row.payload);
    }
    applying = true;
    replaceAccountMirror({
      cabinetIds: [...productIds],
      viewed: [...viewed.values()],
      scanned: [...scanned.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, PREVIOUSLY_SCANNED_CAP),
      savedScanIds: [...savedIds],
      starred: [...starred.values()],
    });
    applying = false;
    remoteReady = true;
    await push(userId);
    if (stopped) return;
    const listen = () => schedule(userId);
    const stops = [
      subscribePreviewCabinet(listen),
      subscribePreviewViewed(listen),
      subscribePreviouslyScanned(listen),
      subscribeSavedScans(listen),
      subscribeStarredScans(listen),
    ];
    if (stopped) stops.forEach((stop) => stop());
    else cleanup = () => stops.forEach((stop) => stop());
  })();

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    cleanup();
  };
}

/** Removes this user's scan-history rows. Cabinet rows are left alone. */
export async function deleteRemoteScanHistory(token: string, scanIds: readonly string[] | 'all'): Promise<void> {
  if (scanIds !== 'all' && scanIds.length === 0) return;
  const client = userClient(token);
  if (!client) return;
  const { data } = await client.auth.getUser(token);
  const userId = data.user?.id;
  if (!userId) return;
  if (scanIds === 'all') {
    await client.from('user_scan_history').delete().eq('user_id', userId);
    return;
  }
  await client.from('user_scan_history').delete().eq('user_id', userId).in('scan_id', [...scanIds]);
}
