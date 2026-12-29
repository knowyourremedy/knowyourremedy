import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  keyInCabinetScope,
  parseCabinetKey,
  rawKeysInScope,
  remoteKeysForRaw,
  type CabinetScope,
} from '@/lib/account/familyCabinet';
import { isCatalogFrontUrl } from '@/lib/scan/catalogFrontPhoto';
import { carryOverNamespacedCabinets, type CabinetLinkMap } from '@/lib/account/cabinetLinks';
import {
  loadPreviewCabinetIds,
  loadPreviewViewed,
  loadPreviouslyScanned,
  loadSavedScanIds,
  loadStarredScans,
  PREVIOUSLY_SCANNED_CAP,
  replaceAccountMirror,
  replaceCabinetMirror,
  subscribePreviewCabinet,
  subscribePreviewViewed,
  subscribePreviouslyScanned,
  subscribeSavedScans,
  subscribeStarredScans,
  type PreviouslyScannedItem,
  type ViewedEntry,
} from '@/lib/scan-preview/previewClient';

/** Restore a saved Instant Grade scan, including dog scans with an empty upc. */
export function scannedItemFromRemotePayload(payload: unknown, fallbackId?: string): PreviouslyScannedItem | null {
  if (!payload || typeof payload !== 'object') return null;
  const item = payload as Partial<PreviouslyScannedItem> & { id?: string };
  const id = typeof item.id === 'string' && item.id ? item.id : fallbackId;
  if (!id || typeof item.at !== 'string') return null;
  const upc = typeof item.upc === 'string' ? item.upc : '';
  if (item.verdict !== null && item.verdict !== undefined && item.verdict !== 'clean' && item.verdict !== 'caution' && item.verdict !== 'avoid') {
    return null;
  }
  if (typeof item.front !== 'string' || typeof item.ingredients !== 'string') return null;
  if (item.facts !== null && typeof item.facts !== 'string') return null;
  const next: PreviouslyScannedItem = {
    id,
    upc,
    at: item.at,
    verdict: item.verdict ?? null,
    front: item.front,
    ingredients: item.ingredients,
    facts: item.facts ?? null,
  };
  if (Array.isArray(item.blocked)) next.blocked = item.blocked.filter((line): line is string => typeof line === 'string');
  if (item.identity) next.identity = item.identity;
  if (item.panel) next.panel = item.panel;
  if (typeof item.title === 'string' && item.title.trim()) next.title = item.title.trim();
  if (typeof item.honestNote === 'string' && item.honestNote.trim()) next.honestNote = item.honestNote.trim();
  if (typeof item.doseNote === 'string' && item.doseNote.trim()) next.doseNote = item.doseNote.trim();
  if (typeof item.sizeOrCount === 'string' && item.sizeOrCount.trim()) next.sizeOrCount = item.sizeOrCount.trim();
  if (Array.isArray(item.dogLines)) next.dogLines = item.dogLines.filter((line): line is string => typeof line === 'string');
  if (Array.isArray(item.dogDoseLines)) next.dogDoseLines = item.dogDoseLines.filter((line): line is string => typeof line === 'string');
  if (item.gradeFrozen === true) next.gradeFrozen = true;
  return next;
}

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

const OPEN_SCOPE: CabinetScope = { profileId: null, legacyOwner: true };

/** Drop every stored copy of a removed bottle, including legacy profileId::rawKey rows. */
export function cabinetKeysToDrop(existing: readonly string[], keepRaw: ReadonlySet<string>, scope: CabinetScope = OPEN_SCOPE): string[] {
  return existing.filter((key) => {
    const raw = parseCabinetKey(key).rawKey;
    if (keepRaw.has(raw) || keepRaw.has(key)) return false;
    if (!scope.profileId) return true;
    return keyInCabinetScope(key, scope) || parseCabinetKey(key).profileId === scope.profileId;
  });
}

function cabinetRows(userId: string, scope: CabinetScope) {
  const products = loadPreviewCabinetIds();
  const starred = loadStarredScans();
  const saved = new Set(loadSavedScanIds());
  const stamp = new Date().toISOString();
  const rows: { user_id: string; item_key: string; kind: string; payload: object; updated_at: string }[] = [];
  const keepRaw = new Set<string>();
  const add = (rawKey: string, kind: string, payload: object, updatedAt: string) => {
    keepRaw.add(rawKey);
    const body = scope.profileId ? { ...payload, profileId: scope.profileId } : payload;
    for (const itemKey of remoteKeysForRaw(rawKey, scope)) {
      rows.push({ user_id: userId, item_key: itemKey, kind, payload: body, updated_at: updatedAt });
    }
  };
  for (const id of products) add(id, 'product', { id }, stamp);
  for (const id of saved) {
    const item = starred.find((scan) => scan.id === id);
    if (!item) {
      // Keep the saved id. Do not overwrite a stored scan payload this device could not rebuild.
      keepRaw.add(id);
      continue;
    }
    add(id, 'scan', item, item.at);
  }
  return { rows, keepRaw };
}

async function writeCabinet(
  client: SupabaseClient,
  userId: string,
  scope: CabinetScope,
): Promise<boolean> {
  const cabinet = cabinetRows(userId, scope);
  if (cabinet.rows.length > 0) {
    const cabinetWrite = await client.from('user_cabinet_items').upsert(cabinet.rows, { onConflict: 'user_id,item_key' });
    if (cabinetWrite.error) return false;
  }
  const existing = await client.from('user_cabinet_items').select('item_key').eq('user_id', userId);
  if (existing.error) return false;
  const drop = cabinetKeysToDrop((existing.data ?? []).map((row) => row.item_key), cabinet.keepRaw, scope);
  if (drop.length > 0) await client.from('user_cabinet_items').delete().eq('user_id', userId).in('item_key', drop);
  if (drop.length > 0) {
    const rawDrop = [...new Set(drop.map((key) => parseCabinetKey(key).rawKey))];
    const linkDrop = await client.from('user_cabinet_profile_links').delete().eq('user_id', userId).in('item_key', rawDrop);
    if (linkDrop.error && !missingTable(linkDrop.error)) {
      // The cabinet rows are already gone. A missing link table is fine before the migration.
    }
  }
  return true;
}

export function startAccountSync(
  token: string,
  scope: CabinetScope = OPEN_SCOPE,
  mergeLocal = scope.profileId === null || scope.legacyOwner,
): () => void {
  const client = userClient(token);
  if (!client) return () => {};
  let stopped = false;
  let remoteReady = false;
  let applying = false;
  let timer = 0;
  let cleanup = () => {};

  const push = async (userId: string) => {
    if (!remoteReady || applying || stopped) return;
    const wrote = await writeCabinet(client, userId, scope);
    if (!wrote) return;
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
        payload: {
          kind: 'viewed',
          id: entry.id,
          at: entry.at,
          ...(isCatalogFrontUrl(entry.front) ? { front: entry.front } : {}),
        },
      })),
    ];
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
    const scopedKeys = scope.profileId
      ? rawKeysInScope(remoteCabinet.map((row) => row.item_key), scope)
      : remoteCabinet.map((row) => parseCabinetKey(row.item_key).rawKey);
    const productIds = new Set(mergeLocal ? loadPreviewCabinetIds() : []);
    const savedIds = new Set(mergeLocal ? loadSavedScanIds() : []);
    const starred = new Map((mergeLocal ? loadStarredScans() : []).map((item) => [item.id, item]));
    const allowed = new Set(scopedKeys);
    const namespaced: CabinetLinkMap = {};
    for (const row of remoteCabinet) {
      const parsed = parseCabinetKey(row.item_key);
      const rawKey = scope.profileId ? rawKeysInScope([row.item_key], scope)[0] : parsed.rawKey;
      if (!rawKey || !allowed.has(rawKey)) continue;
      if (parsed.profileId) {
        const current = new Set(namespaced[rawKey] ?? []);
        current.add(parsed.profileId);
        namespaced[rawKey] = [...current];
      }
      if (row.kind === 'product') productIds.add(rawKey);
      if (row.kind === 'scan') {
        savedIds.add(rawKey);
        const restored = scannedItemFromRemotePayload(row.payload, rawKey);
        if (restored) starred.set(rawKey, restored);
      }
    }
    const scanned = new Map(loadPreviouslyScanned().map((item) => [item.id, item]));
    const viewed = new Map(loadPreviewViewed().map((entry) => [entry.id, entry]));
    for (const row of remoteHistory) {
      if (row.payload?.kind === 'viewed' && row.payload.id) {
        const previous = viewed.get(row.payload.id);
        const front = isCatalogFrontUrl(row.payload.front) ? row.payload.front : previous?.front;
        viewed.set(row.payload.id, {
          id: row.payload.id,
          at: row.payload.at ?? previous?.at,
          ...(front ? { front } : {}),
        });
        continue;
      }
      const restoredHistory = scannedItemFromRemotePayload(row.payload, row.scan_id);
      if (restoredHistory) {
        const previous = scanned.get(restoredHistory.id);
        const front = isCatalogFrontUrl(restoredHistory.front)
          ? restoredHistory.front
          : isCatalogFrontUrl(previous?.front)
            ? previous.front
            : restoredHistory.front;
        scanned.set(restoredHistory.id, { ...restoredHistory, front });
      }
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
    await carryOverNamespacedCabinets(userId, namespaced);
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

export function cabinetFromRows(rows: CabinetRow[], scope: CabinetScope) {
  const productIds = new Set<string>();
  const savedIds = new Set<string>();
  const starred = new Map<string, PreviouslyScannedItem>();
  for (const row of rows) {
    const rawKey = scope.profileId ? rawKeysInScope([row.item_key], scope)[0] : parseCabinetKey(row.item_key).rawKey;
    if (!rawKey) continue;
    if (row.kind === 'product') productIds.add(rawKey);
    if (row.kind === 'scan') {
      savedIds.add(rawKey);
      const restored = scannedItemFromRemotePayload(row.payload, rawKey);
      if (restored) starred.set(rawKey, restored);
    }
  }
  return {
    cabinetIds: [...productIds],
    savedScanIds: [...savedIds],
    starred: [...starred.values()],
  };
}

/** Save the cabinet on screen under `from`, then load `to` into this browser. */
export async function swapCabinetScope(token: string, from: CabinetScope, to: CabinetScope): Promise<void> {
  const client = userClient(token);
  if (!client) return;
  const { data } = await client.auth.getUser(token);
  const userId = data.user?.id;
  if (!userId) return;
  await writeCabinet(client, userId, from);
  const cabinetRes = await client.from('user_cabinet_items').select('item_key, kind, payload').eq('user_id', userId);
  if (cabinetRes.error) return;
  replaceCabinetMirror(cabinetFromRows((cabinetRes.data ?? []) as CabinetRow[], to));
}

export async function deleteProfileCabinet(token: string, profileId: string): Promise<void> {
  const client = userClient(token);
  if (!client) return;
  const { data: userData } = await client.auth.getUser(token);
  const userId = userData.user?.id;
  if (!userId) return;
  const existing = await client.from('user_cabinet_items').select('item_key').eq('user_id', userId);
  const drop = (existing.data ?? [])
    .map((row) => row.item_key)
    .filter((key) => parseCabinetKey(key).profileId === profileId);
  if (drop.length > 0) await client.from('user_cabinet_items').delete().eq('user_id', userId).in('item_key', drop);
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
