import { supabase } from '@/lib/supabase';
import { missingRelation } from '@/lib/account/devices';

export type CabinetLinkMap = Record<string, string[]>;

const listeners = new Set<() => void>();
let memory: CabinetLinkMap = {};
let memoryUser: string | null = null;
const pendingWrites = new Map<string, CabinetLinkMap>();

function storageKey(userId: string): string {
  return `kyr_cabinet_links:${userId}`;
}

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribeCabinetLinks(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readLocal(userId: string): CabinetLinkMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CabinetLinkMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocal(userId: string, links: CabinetLinkMap) {
  memory = links;
  memoryUser = userId;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(storageKey(userId), JSON.stringify(links));
    } catch {
      // Private mode can block storage. The in-memory copy still filters this session.
    }
  }
  emit();
}

export function cabinetLinksSnapshot(userId: string | null): CabinetLinkMap {
  if (!userId) return {};
  if (memoryUser === userId) return memory;
  return readLocal(userId);
}

export const OWNER_PLACEHOLDER_NAME = 'You';

export function defaultCabinetId(profiles: readonly { id: string; relationship?: string | null; created_at: string }[]): string | null {
  const self = profiles.find((profile) => profile.relationship === 'self');
  return self?.id ?? null;
}

export function ownerCabinetName(name: string | null | undefined): string | null {
  const trimmed = name?.trim() ?? '';
  if (!trimmed || trimmed === OWNER_PLACEHOLDER_NAME) return null;
  return trimmed;
}

function dogItemKey(itemKey: string): boolean {
  return itemKey.startsWith('dog:');
}

function unlinkedCabinetId(itemKey: string, defaultId: string | null, dogCabinetIds: readonly string[]): string | null {
  if (!dogItemKey(itemKey)) return defaultId;
  return dogCabinetIds.length === 1 ? dogCabinetIds[0] : null;
}

/** Unlinked saved bottles stay on the account holder's default Cabinet. Unlinked dog scans stay off human Cabinets. */
export function itemInCabinet(
  itemKey: string,
  cabinetId: string | null,
  defaultId: string | null,
  links: CabinetLinkMap,
  dogCabinetIds: readonly string[] = [],
): boolean {
  const assigned = links[itemKey];
  if (!assigned || assigned.length === 0) {
    const home = unlinkedCabinetId(itemKey, defaultId, dogCabinetIds);
    if (!cabinetId) return home == null || home === defaultId;
    return Boolean(home) && cabinetId === home;
  }
  if (!cabinetId) return assigned.includes(defaultId ?? '');
  return assigned.includes(cabinetId);
}

export async function refreshCabinetLinks(userId: string | null): Promise<void> {
  if (!userId) {
    memory = {};
    memoryUser = null;
    emit();
    return;
  }
  const local = readLocal(userId);
  writeLocal(userId, local);
  const { data, error } = await supabase
    .from('user_cabinet_profile_links')
    .select('item_key, family_profile_id')
    .eq('user_id', userId);
  if (error) {
    if (!missingRelation(error)) return;
    return;
  }
  const remote: CabinetLinkMap = {};
  for (const row of data ?? []) {
    const key = typeof row.item_key === 'string' ? row.item_key : '';
    const profileId = typeof row.family_profile_id === 'string' ? row.family_profile_id : '';
    if (!key || !profileId) continue;
    const current = new Set(remote[key] ?? []);
    current.add(profileId);
    remote[key] = [...current];
  }
  writeLocal(userId, mergeRemoteCabinetLinks(remote, pendingWrites.get(userId) ?? {}));
}

/** After a successful database load, remote links win except for writes this device has not finished. */
export function mergeRemoteCabinetLinks(remote: CabinetLinkMap, pending: CabinetLinkMap): CabinetLinkMap {
  const next: CabinetLinkMap = {};
  for (const [key, ids] of Object.entries(remote)) {
    if (ids.length > 0) next[key] = [...ids];
  }
  for (const [key, ids] of Object.entries(pending)) {
    if (ids.length === 0) delete next[key];
    else next[key] = [...ids];
  }
  return next;
}

function markPending(userId: string, itemKey: string, profileIds: string[]) {
  const current = { ...(pendingWrites.get(userId) ?? {}) };
  current[itemKey] = [...profileIds];
  pendingWrites.set(userId, current);
}

function clearPending(userId: string, itemKey: string) {
  const current = { ...(pendingWrites.get(userId) ?? {}) };
  delete current[itemKey];
  pendingWrites.set(userId, current);
}

export async function assignCabinetLinks(userId: string, itemKey: string, profileIds: string[]): Promise<void> {
  const unique = [...new Set(profileIds.filter(Boolean))];
  const links = { ...cabinetLinksSnapshot(userId) };
  if (unique.length === 0) delete links[itemKey];
  else links[itemKey] = unique;
  writeLocal(userId, links);
  markPending(userId, itemKey, unique);
  const existing = await supabase
    .from('user_cabinet_profile_links')
    .select('family_profile_id')
    .eq('user_id', userId)
    .eq('item_key', itemKey);
  if (!existing.error) {
    const keep = new Set(unique);
    const drop = (existing.data ?? [])
      .map((row) => row.family_profile_id)
      .filter((id): id is string => typeof id === 'string' && !keep.has(id));
    if (drop.length > 0) {
      await supabase
        .from('user_cabinet_profile_links')
        .delete()
        .eq('user_id', userId)
        .eq('item_key', itemKey)
        .in('family_profile_id', drop);
      for (const profileId of drop) await dropNamespacedCabinetCopy(userId, itemKey, profileId);
    }
  }
  if (unique.length === 0) {
    if (!existing.error || missingRelation(existing.error)) clearPending(userId, itemKey);
    return;
  }
  const rows = unique.map((family_profile_id) => ({ user_id: userId, item_key: itemKey, family_profile_id }));
  const { error } = await supabase.from('user_cabinet_profile_links').upsert(rows, { onConflict: 'user_id,item_key,family_profile_id' });
  if (!error || missingRelation(error)) clearPending(userId, itemKey);
  if (error && !missingRelation(error)) {
    // Local assignment still stands until the table is available.
  }
}

export async function carryOverNamespacedCabinets(userId: string, namespaced: CabinetLinkMap): Promise<void> {
  const links = cabinetLinksSnapshot(userId);
  for (const [itemKey, profileIds] of Object.entries(namespaced)) {
    const carried = legacyCarryOver(links, itemKey, profileIds);
    if (!carried) continue;
    await assignCabinetLinks(userId, itemKey, carried);
    for (const profileId of carried) await dropNamespacedCabinetCopy(userId, itemKey, profileId);
  }
}

/** Carry every legacy namespaced Cabinet once. Existing links mean carryover already happened. */
export function legacyCarryOver(links: CabinetLinkMap, itemKey: string, profileIds: readonly string[]): string[] | null {
  if ((links[itemKey] ?? []).length > 0) return null;
  const unique = [...new Set(profileIds.filter(Boolean))];
  return unique.length > 0 ? unique : null;
}

export function cabinetsForSavedItem(
  itemKey: string,
  defaultId: string | null,
  links: CabinetLinkMap,
  dogCabinetIds: readonly string[] = [],
): string[] {
  const assigned = links[itemKey];
  if (assigned && assigned.length > 0) return assigned;
  const home = unlinkedCabinetId(itemKey, defaultId, dogCabinetIds);
  return home ? [home] : [];
}

export async function retargetCabinetItemKey(fromId: string, toId: string): Promise<void> {
  const userId = memoryUser;
  if (!userId || !fromId || !toId || fromId === toId) return;
  const links = cabinetLinksSnapshot(userId);
  const assigned = links[fromId] ?? [];
  if (assigned.length === 0) return;
  const merged = [...new Set([...(links[toId] ?? []), ...assigned])];
  await assignCabinetLinks(userId, toId, merged);
  await assignCabinetLinks(userId, fromId, []);
}

export async function removeCabinetLink(userId: string, itemKey: string, profileId: string): Promise<string[]> {
  const current = cabinetLinksSnapshot(userId)[itemKey] ?? [];
  const nextIds = current.filter((id) => id !== profileId);
  const links = { ...cabinetLinksSnapshot(userId) };
  if (nextIds.length === 0) delete links[itemKey];
  else links[itemKey] = nextIds;
  writeLocal(userId, links);
  markPending(userId, itemKey, nextIds);
  const { error } = await supabase
    .from('user_cabinet_profile_links')
    .delete()
    .eq('user_id', userId)
    .eq('item_key', itemKey)
    .eq('family_profile_id', profileId);
  if (error && !missingRelation(error)) {
    // Keep the local removal.
  }
  await dropNamespacedCabinetCopy(userId, itemKey, profileId);
  if (!error || missingRelation(error)) clearPending(userId, itemKey);
  return nextIds;
}

/** A legacy namespaced row can seed a Cabinet only when the bottle has no explicit links yet. */
export function shouldSeedNamespacedCabinet(links: CabinetLinkMap, itemKey: string, profileId: string): boolean {
  return legacyCarryOver(links, itemKey, [profileId]) !== null;
}

export function noteNamespacedSave(userId: string, itemKey: string, profileId: string) {
  const links = cabinetLinksSnapshot(userId);
  if ((links[itemKey] ?? []).includes(profileId)) return;
  if ((links[itemKey] ?? []).length > 0) return;
  const current = new Set(links[itemKey] ?? []);
  current.add(profileId);
  writeLocal(userId, { ...links, [itemKey]: [...current] });
}

export async function dropNamespacedCabinetCopy(userId: string, itemKey: string, profileId: string): Promise<void> {
  const namespaced = `${profileId}::${itemKey}`;
  const { error } = await supabase
    .from('user_cabinet_items')
    .delete()
    .eq('user_id', userId)
    .eq('item_key', namespaced);
  if (error && !missingRelation(error)) {
    // The link removal still stands if the legacy row cannot be deleted yet.
  }
}
