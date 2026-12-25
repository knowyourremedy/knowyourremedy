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

export function defaultCabinetId(profiles: readonly { id: string; relationship?: string | null; created_at: string }[]): string | null {
  if (profiles.length === 0) return null;
  const self = profiles.find((profile) => profile.relationship === 'self');
  if (self) return self.id;
  return [...profiles].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))[0]?.id ?? null;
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
    if (!cabinetId || !defaultId) return true;
    return cabinetId === defaultId;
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
  const links = { ...cabinetLinksSnapshot(userId), [itemKey]: unique };
  writeLocal(userId, links);
  if (unique.length === 0) return;
  const rows = unique.map((family_profile_id) => ({ user_id: userId, item_key: itemKey, family_profile_id }));
  const { error } = await supabase.from('user_cabinet_profile_links').upsert(rows, { onConflict: 'user_id,item_key,family_profile_id' });
  if (error && !missingRelation(error)) {
    // Local assignment still stands until the table is available.
  }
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
  return nextIds;
}

export function noteNamespacedSave(userId: string, itemKey: string, profileId: string) {
  const links = cabinetLinksSnapshot(userId);
  const current = new Set(links[itemKey] ?? []);
  if (current.has(profileId)) return;
  current.add(profileId);
  writeLocal(userId, { ...links, [itemKey]: [...current] });
}
