import { normalizeProfileName } from '@/lib/account/profileName';
import { OWNER_PLACEHOLDER_NAME } from '@/lib/account/cabinetLinks';
import { supabase } from '@/lib/supabase';
import {
  activeProfileStorageKey,
  cabinetScopeFor,
  resolveActiveProfileId,
  type CabinetScope,
  type FamilyProfileRow,
} from '@/lib/account/familyCabinet';

export type FamilyProfile = FamilyProfileRow & {
  user_id?: string;
  weight_lbs?: number | null;
  notes?: string | null;
};

type Snapshot = {
  ready: boolean;
  userId: string | null;
  profiles: FamilyProfile[];
  activeId: string | null;
};

const EMPTY: Snapshot = { ready: false, userId: null, profiles: [], activeId: null };
let snapshot: Snapshot = EMPTY;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function readStored(userId: string): string | null {
  try {
    return window.sessionStorage.getItem(activeProfileStorageKey(userId));
  } catch {
    return null;
  }
}

function writeStored(userId: string, profileId: string | null) {
  try {
    const key = activeProfileStorageKey(userId);
    if (profileId) window.sessionStorage.setItem(key, profileId);
    else window.sessionStorage.removeItem(key);
  } catch {
    // Private mode can block session storage. The picker can ask again.
  }
}

function cabinetScopeStorageKey(userId: string): string {
  return `kyr_cabinet_scope:${userId}`;
}

export function readCabinetScope(userId: string | null): CabinetScope | null {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(cabinetScopeStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CabinetScope;
    if (typeof parsed?.legacyOwner !== 'boolean') return null;
    return { profileId: parsed.profileId ?? null, legacyOwner: parsed.legacyOwner };
  } catch {
    return null;
  }
}

export function writeCabinetScope(userId: string | null, scope: CabinetScope) {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(cabinetScopeStorageKey(userId), JSON.stringify(scope));
  } catch {
    // Ignore storage failures.
  }
}

export function clearFamilySession(userId?: string | null) {
  try {
    const dropKey = (key: string) => window.sessionStorage.removeItem(key);
    if (userId) {
      dropKey(activeProfileStorageKey(userId));
      dropKey(cabinetScopeStorageKey(userId));
    } else {
      const drop: string[] = [];
      for (let index = 0; index < window.sessionStorage.length; index += 1) {
        const key = window.sessionStorage.key(index);
        if (key?.startsWith('kyr_active_family_profile:') || key?.startsWith('kyr_cabinet_scope:')) drop.push(key);
      }
      drop.forEach(dropKey);
    }
  } catch {
    // Ignore storage failures.
  }
  snapshot = { ...EMPTY, ready: true };
  emit();
}

function applyProfiles(userId: string, profiles: FamilyProfile[]) {
  const stored = readStored(userId);
  const activeId = resolveActiveProfileId(profiles, stored);
  writeStored(userId, activeId);
  snapshot = { ready: true, userId, profiles, activeId };
  emit();
}

export function getFamilySnapshot(): Snapshot {
  return snapshot;
}

export function subscribeFamily(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function familyScope(state: Snapshot = snapshot): CabinetScope {
  return cabinetScopeFor(state.profiles, state.activeId);
}

function withTimeout<T>(promise: PromiseLike<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

let refreshInflight: Promise<void> | null = null;
let refreshUser: string | null = null;

function keepLastGoodFamily(userId: string) {
  if (snapshot.userId === userId && snapshot.profiles.length > 0) {
    snapshot = { ...snapshot, ready: true };
    emit();
    return;
  }
  snapshot = { ready: true, userId, profiles: [], activeId: null };
  emit();
}

export async function refreshFamily(userId: string | null): Promise<void> {
  if (refreshInflight && refreshUser === userId) return refreshInflight;
  refreshUser = userId;
  refreshInflight = refreshFamilyNow(userId).finally(() => {
    if (refreshUser === userId) {
      refreshInflight = null;
      refreshUser = null;
    }
  });
  return refreshInflight;
}

async function refreshFamilyNow(userId: string | null): Promise<void> {
  if (!userId) {
    clearFamilySession(snapshot.userId);
    return;
  }
  try {
    const selects = [
      'id, name, created_at, date_of_birth, relationship, is_pregnant, birth_year, parent_consent_at, weight_lbs, dog_notice_ack_at',
      'id, name, created_at, date_of_birth, relationship, is_pregnant, birth_year, parent_consent_at, weight_lbs',
      'id, name, created_at, date_of_birth, relationship, is_pregnant, birth_year, parent_consent_at',
      'id, name, created_at, date_of_birth, relationship, is_pregnant',
    ];
    let data: FamilyProfile[] | null = null;
    let error: { message?: string } | null = null;
    for (const columns of selects) {
      const result = await withTimeout(
        supabase
          .from('family_profiles')
          .select(columns)
          .eq('user_id', userId)
          .order('created_at', { ascending: true }),
        8000,
      );
      data = (result.data ?? null) as FamilyProfile[] | null;
      error = result.error;
      if (!error) break;
    }
    if (error) {
      keepLastGoodFamily(userId);
      return;
    }
    const profiles = (data ?? []) as FamilyProfile[];
    if (profiles.length > 0 && !profiles.some((profile) => profile.relationship === 'self')) {
      const created = await ensureOwnerCabinet(userId);
      if (created) {
        await refreshFamilyNow(userId);
        return;
      }
    }
    applyProfiles(userId, profiles);
  } catch {
    keepLastGoodFamily(userId);
  }
}

export async function ensureOwnerCabinet(userId: string): Promise<string | null> {
  const existing = await supabase
    .from('family_profiles')
    .select('id, relationship')
    .eq('user_id', userId);
  if (existing.error) return null;
  const self = (existing.data ?? []).find((row) => row.relationship === 'self');
  if (self?.id) return self.id;
  const inserted = await supabase
    .from('family_profiles')
    .insert({ user_id: userId, name: OWNER_PLACEHOLDER_NAME, relationship: 'self' })
    .select('id')
    .single();
  if (inserted.error || !inserted.data?.id) return null;
  return inserted.data.id;
}

export async function saveSelfProfileName(userId: string, rawName: string): Promise<string | null> {
  const name = normalizeProfileName(rawName);
  if (!name) return null;
  const existing = await supabase
    .from('family_profiles')
    .select('id, created_at')
    .eq('user_id', userId)
    .eq('relationship', 'self')
    .order('created_at', { ascending: true });
  const selfId = existing.data?.[0]?.id;
  if (selfId) {
    const renamed = await renameFamilyProfile(userId, selfId, name);
    return renamed ? selfId : null;
  }
  const { data, error } = await supabase
    .from('family_profiles')
    .insert({ user_id: userId, name, relationship: 'self' })
    .select('id')
    .single();
  if (error || !data?.id) return null;
  await refreshFamily(userId);
  chooseFamilyProfile(data.id);
  return data.id;
}

export async function renameFamilyProfile(userId: string, profileId: string, rawName: string): Promise<string | null> {
  const name = normalizeProfileName(rawName);
  if (!name) return null;
  const { error } = await supabase
    .from('family_profiles')
    .update({ name })
    .eq('id', profileId)
    .eq('user_id', userId);
  if (error) return null;
  await refreshFamily(userId);
  return name;
}

export function chooseFamilyProfile(profileId: string) {
  if (!snapshot.userId) return;
  if (!snapshot.profiles.some((profile) => profile.id === profileId)) return;
  writeStored(snapshot.userId, profileId);
  snapshot = { ...snapshot, activeId: profileId };
  emit();
}

export async function acknowledgeDogNotice(userId: string, profileId: string): Promise<boolean> {
  const { error } = await supabase
    .from('family_profiles')
    .update({ dog_notice_ack_at: new Date().toISOString() })
    .eq('id', profileId)
    .eq('user_id', userId);
  if (error) return false;
  await refreshFamily(userId);
  return true;
}

export async function updateDogProfile(userId: string, profileId: string, name: string, weightLbs: number): Promise<boolean> {
  const trimmed = normalizeProfileName(name);
  if (!trimmed || !Number.isFinite(weightLbs) || weightLbs <= 0) return false;
  const { error } = await supabase
    .from('family_profiles')
    .update({ name: trimmed, weight_lbs: weightLbs })
    .eq('id', profileId)
    .eq('user_id', userId)
    .eq('relationship', 'dog');
  if (error) return false;
  await refreshFamily(userId);
  return true;
}

export function noteFamilyProfileDeleted(profileId: string) {
  const profiles = snapshot.profiles.filter((profile) => profile.id !== profileId);
  const activeId = snapshot.activeId === profileId
    ? resolveActiveProfileId(profiles, null)
    : snapshot.activeId;
  if (snapshot.userId) writeStored(snapshot.userId, activeId);
  snapshot = { ...snapshot, profiles, activeId };
  emit();
}
