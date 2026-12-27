import { supabase } from '@/lib/supabase';
import { missingRelation } from '@/lib/account/devices';

export type CabinetLinkMap = Record<string, string[]>;

const listeners = new Set<() => void>();
let memory: CabinetLinkMap = {};
let memoryUser: string | null = null;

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

/** Unlinked saved bottles stay on the account holder's default Cabinet. */
export function itemInCabinet(
  itemKey: string,
  cabinetId: string | null,
  defaultId: string | null,
  links: CabinetLinkMap,
): boolean {
  const assigned = links[itemKey];
  if (!assigned || assigned.length === 0) {
    if (!cabinetId) return true;
    return Boolean(defaultId) && cabinetId === defaultId;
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
  const next: CabinetLinkMap = { ...local };
  for (const row of data ?? []) {
    const key = typeof row.item_key === 'string' ? row.item_key : '';
    const profileId = typeof row.family_profile_id === 'string' ? row.family_profile_id : '';
    if (!key || !profileId) continue;
    const current = new Set(next[key] ?? []);
    current.add(profileId);
    next[key] = [...current];
  }
  writeLocal(userId, next);
}

export async function assignCabinetLinks(userId: string, itemKey: string, profileIds: string[]): Promise<void> {
  const unique = [...new Set(profileIds.filter(Boolean))];
  const links = { ...cabinetLinksSnapshot(userId) };
  if (unique.length === 0) delete links[itemKey];
  else links[itemKey] = unique;
  writeLocal(userId, links);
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
  if (unique.length === 0) return;
  const rows = unique.map((family_profile_id) => ({ user_id: userId, item_key: itemKey, family_profile_id }));
  const { error } = await supabase.from('user_cabinet_profile_links').upsert(rows, { onConflict: 'user_id,item_key,family_profile_id' });
  if (error && !missingRelation(error)) {
    // Local assignment still stands until the table is available.
  }
}

export function cabinetsForSavedItem(itemKey: string, defaultId: string | null, links: CabinetLinkMap): string[] {
  const assigned = links[itemKey];
  if (assigned && assigned.length > 0) return assigned;
  return defaultId ? [defaultId] : [];
}

export async function removeCabinetLink(userId: string, itemKey: string, profileId: string): Promise<string[]> {
  const current = cabinetLinksSnapshot(userId)[itemKey] ?? [];
  const nextIds = current.filter((id) => id !== profileId);
  const links = { ...cabinetLinksSnapshot(userId) };
  if (nextIds.length === 0) delete links[itemKey];
  else links[itemKey] = nextIds;
  writeLocal(userId, links);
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
  return nextIds;
}

/** A legacy namespaced row can seed a Cabinet only when the bottle has no explicit links yet. */
export function shouldSeedNamespacedCabinet(links: CabinetLinkMap, itemKey: string, profileId: string): boolean {
  const assigned = links[itemKey];
  if (assigned && assigned.length > 0) return false;
  return Boolean(profileId);
}

export function noteNamespacedSave(userId: string, itemKey: string, profileId: string) {
  const links = cabinetLinksSnapshot(userId);
  if (!shouldSeedNamespacedCabinet(links, itemKey, profileId)) return;
  writeLocal(userId, { ...links, [itemKey]: [profileId] });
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
