import { childBirthUnder18 } from '@/lib/account/childAge';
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
  is_growing?: boolean | null;
  weight_updated_at?: string | null;
};

let growingColumnsReady = false;
let proofFamilyHold = false;

/** Local UI proof only. The app never calls this. */
export function seedFamilyForProof(userId: string, profiles: FamilyProfile[], activeId: string) {
  proofFamilyHold = true;
  snapshot = { ready: true, userId, profiles, activeId, loadFailed: false, retriesExhausted: false };
  emit();
}

export function dogGrowingColumnsReady(): boolean {
  return growingColumnsReady;
}

type Snapshot = {
  ready: boolean;
  userId: string | null;
  profiles: FamilyProfile[];
  activeId: string | null;
  loadFailed: boolean;
  retriesExhausted: boolean;
};

const EMPTY: Snapshot = { ready: false, userId: null, profiles: [], activeId: null, loadFailed: false, retriesExhausted: false };
let snapshot: Snapshot = EMPTY;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function readStored(userId: string): string | null {
  try {
    const key = activeProfileStorageKey(userId);
    const local = window.localStorage.getItem(key);
    if (local) return local;
    const session = window.sessionStorage.getItem(key);
    if (session) {
      window.localStorage.setItem(key, session);
      return session;
    }
    return null;
  } catch {
    return null;
  }
}

function dogFlagStorageKey(userId: string): string {
  return `kyr_active_family_is_dog:${userId}`;
}

function writeStored(userId: string, profileId: string | null, relationship?: string | null) {
  try {
    const key = activeProfileStorageKey(userId);
    if (profileId) {
      window.localStorage.setItem(key, profileId);
      window.sessionStorage.setItem(key, profileId);
    } else {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    }
    if (profileId && relationship === 'dog') {
      window.localStorage.setItem(dogFlagStorageKey(userId), '1');
      window.localStorage.setItem('kyr_dog_profile_id', profileId);
      window.sessionStorage.setItem(dogFlagStorageKey(userId), '1');
      window.sessionStorage.setItem('kyr_dog_profile_id', profileId);
    } else {
      window.localStorage.removeItem(dogFlagStorageKey(userId));
      window.sessionStorage.removeItem(dogFlagStorageKey(userId));
      if (!profileId || relationship !== 'dog') {
        window.localStorage.removeItem('kyr_dog_profile_id');
        window.sessionStorage.removeItem('kyr_dog_profile_id');
      }
    }
  } catch {
    // Private mode can block storage. The owner Cabinet opens until a choice can be saved.
  }
}

export function storedDogProfileId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem('kyr_dog_profile_id') || window.sessionStorage.getItem('kyr_dog_profile_id');
  } catch {
    return null;
  }
}

export function storedActiveProfileIsDog(userId: string | null): boolean {
  if (!userId) return false;
  try {
    if (window.localStorage.getItem(dogFlagStorageKey(userId)) === '1') return true;
    if (window.sessionStorage.getItem(dogFlagStorageKey(userId)) === '1') return true;
    const storedDog = storedDogProfileId();
    const stored = readStored(userId);
    return Boolean(storedDog && stored && storedDog === stored);
  } catch {
    return false;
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
    const dropKey = (key: string) => {
      window.sessionStorage.removeItem(key);
      window.localStorage.removeItem(key);
    };
    if (userId) {
      dropKey(activeProfileStorageKey(userId));
      dropKey(cabinetScopeStorageKey(userId));
      dropKey(dogFlagStorageKey(userId));
      dropKey('kyr_dog_profile_id');
    } else {
      const drop = new Set<string>();
      for (const store of [window.sessionStorage, window.localStorage]) {
        for (let index = 0; index < store.length; index += 1) {
          const key = store.key(index);
          if (key?.startsWith('kyr_active_family_profile:') || key?.startsWith('kyr_cabinet_scope:') || key?.startsWith('kyr_active_family_is_dog:') || key === 'kyr_dog_profile_id') drop.add(key);
        }
      }
      drop.forEach(dropKey);
    }
  } catch {
    // Ignore storage failures.
  }
  snapshot = { ...EMPTY, ready: true };
  loadGeneration += 1;
  refreshInflight = null;
  refreshUser = null;
  emit();
}

function applyProfiles(userId: string, profiles: FamilyProfile[]) {
  const stored = readStored(userId);
  const activeId = resolveActiveProfileId(profiles, stored);
  const active = profiles.find((profile) => profile.id === activeId);
  writeStored(userId, activeId, active?.relationship);
  snapshot = { ready: true, userId, profiles, activeId, loadFailed: false, retriesExhausted: false };
  emit();
}

export function getFamilyServerSnapshot(): Snapshot {
  return EMPTY;
}

export function storedActiveProfileId(userId: string | null): string | null {
  if (!userId) return null;
  return readStored(userId);
}

export function familyScanBlocked(state: Snapshot = snapshot): boolean {
  if (!state.userId) return false;
  if (state.profiles.length > 0 && state.ready && !state.loadFailed) return false;
  if (!storedActiveProfileIsDog(state.userId)) return false;
  return !state.ready || state.loadFailed;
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
let loadGeneration = 0;
const RETRY_DELAYS_MS = [400, 1200, 2800];

function keepLastGoodFamily(userId: string, generation: number, exhausted: boolean) {
  if (generation !== loadGeneration) return;
  if (snapshot.userId === userId && snapshot.profiles.length > 0) {
    snapshot = { ...snapshot, ready: true, loadFailed: false, retriesExhausted: false };
    emit();
    return;
  }
  snapshot = {
    ready: !storedActiveProfileIsDog(userId),
    userId,
    profiles: [],
    activeId: null,
    loadFailed: true,
    retriesExhausted: exhausted,
  };
  emit();
}

function applyLoadedProfiles(userId: string, profiles: FamilyProfile[], generation: number) {
  if (generation !== loadGeneration) return;
  if (profiles.length > 0 && !profiles.some((profile) => profile.relationship === 'self')) {
    void ensureOwnerCabinet(userId).then((created) => {
      if (generation !== loadGeneration) return;
      if (created) void refreshFamilyNow(userId, generation);
      else applyProfiles(userId, profiles);
    });
    return;
  }
  applyProfiles(userId, profiles);
}

export function familyHasProfile(profileId: string): boolean {
  return snapshot.profiles.some((profile) => profile.id === profileId);
}

export async function refreshFamilyUntilPresent(userId: string, profileId: string): Promise<boolean> {
  if (refreshInflight) await refreshInflight;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (refreshInflight) await refreshInflight;
    await refreshFamily(userId);
    if (familyHasProfile(profileId)) return true;
    await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
  }
  return familyHasProfile(profileId);
}

export async function refreshFamily(userId: string | null): Promise<void> {
  if (refreshInflight && refreshUser === userId) return refreshInflight;
  const generation = ++loadGeneration;
  refreshUser = userId;
  refreshInflight = refreshFamilyNow(userId, generation).finally(() => {
    if (refreshUser === userId) {
      refreshInflight = null;
      refreshUser = null;
    }
  });
  return refreshInflight;
}

async function fetchFamilyProfiles(userId: string): Promise<{ profiles: FamilyProfile[] | null; error: { message?: string } | null }> {
  const selects = [
    'id, name, created_at, date_of_birth, relationship, is_pregnant, birth_year, birth_month, parent_consent_at, weight_lbs, dog_notice_ack_at, is_growing, weight_updated_at',
    'id, name, created_at, date_of_birth, relationship, is_pregnant, birth_year, parent_consent_at, weight_lbs, dog_notice_ack_at, is_growing, weight_updated_at',
    'id, name, created_at, date_of_birth, relationship, is_pregnant, birth_year, parent_consent_at, weight_lbs, dog_notice_ack_at',
    'id, name, created_at, date_of_birth, relationship, is_pregnant, birth_year, parent_consent_at, weight_lbs',
    'id, name, created_at, date_of_birth, relationship, is_pregnant, birth_year, parent_consent_at',
    'id, name, created_at, date_of_birth, relationship, is_pregnant',
  ];
  let data: FamilyProfile[] | null = null;
  let error: { message?: string } | null = null;
  for (const columns of selects) {
    const result = await supabase
      .from('family_profiles')
      .select(columns)
      .eq('user_id', userId)
      .order('created_at', { ascending: true });
    data = (result.data ?? null) as FamilyProfile[] | null;
    error = result.error;
    if (!error) {
      growingColumnsReady = columns.includes('is_growing');
      break;
    }
  }
  if (error) growingColumnsReady = false;
  return { profiles: data, error };
}

async function refreshFamilyNow(userId: string | null, generation: number, attempt = 0): Promise<void> {
  if (proofFamilyHold) return;
  if (!userId) {
    // A brief empty auth read must not forget the Cabinet. Real sign-out calls clearFamilySession.
    return;
  }
  const pending = fetchFamilyProfiles(userId);
  try {
    const result = await withTimeout(pending, 8000);
    if (generation !== loadGeneration) return;
    if (result.error) throw new Error(result.error.message ?? 'family load failed');
    applyLoadedProfiles(userId, (result.profiles ?? []) as FamilyProfile[], generation);
  } catch {
    if (generation !== loadGeneration) return;
    void pending.then((late) => {
      if (generation !== loadGeneration || late.error) return;
      applyLoadedProfiles(userId, (late.profiles ?? []) as FamilyProfile[], generation);
    }).catch(() => {});
    if (snapshot.userId === userId && snapshot.profiles.length > 0) {
      keepLastGoodFamily(userId, generation, false);
      return;
    }
    if (attempt < RETRY_DELAYS_MS.length) {
      keepLastGoodFamily(userId, generation, false);
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
      if (generation !== loadGeneration) return;
      await refreshFamilyNow(userId, generation, attempt + 1);
      return;
    }
    keepLastGoodFamily(userId, generation, true);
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

export async function updateChildBirthYear(userId: string, profileId: string, birthYear: number, birthMonth: number | null = null): Promise<boolean> {
  if (!childBirthUnder18(birthYear, birthMonth)) return false;
  const patch: { birth_year: number; birth_month: number | null } = { birth_year: birthYear, birth_month: birthMonth };
  let { error } = await supabase
    .from('family_profiles')
    .update(patch)
    .eq('id', profileId)
    .eq('user_id', userId)
    .eq('relationship', 'child');
  if (error && /birth_month/.test(error.message)) {
    ({ error } = await supabase
      .from('family_profiles')
      .update({ birth_year: birthYear })
      .eq('id', profileId)
      .eq('user_id', userId)
      .eq('relationship', 'child'));
  }
  if (error) return false;
  await refreshFamily(userId);
  return true;
}

export async function updateChildBirth(userId: string, profileId: string, birthYear: number, birthMonth: number | null): Promise<boolean> {
  return updateChildBirthYear(userId, profileId, birthYear, birthMonth);
}

export async function renameOwnerCabinet(userId: string, profileId: string, rawName: string): Promise<string | null> {
  const trimmed = rawName.trim();
  const name = trimmed ? normalizeProfileName(trimmed) : OWNER_PLACEHOLDER_NAME;
  if (!name) return null;
  const { error } = await supabase
    .from('family_profiles')
    .update({ name })
    .eq('id', profileId)
    .eq('user_id', userId)
    .eq('relationship', 'self');
  if (error) return null;
  await refreshFamily(userId);
  return name;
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
  const chosen = snapshot.profiles.find((profile) => profile.id === profileId);
  writeStored(snapshot.userId, profileId, chosen?.relationship);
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

export async function updateDogProfile(
  userId: string,
  profileId: string,
  name: string,
  weightLbs: number,
  isGrowing?: boolean,
): Promise<boolean> {
  const trimmed = normalizeProfileName(name);
  if (!trimmed || !Number.isFinite(weightLbs) || weightLbs <= 0) return false;
  const current = snapshot.profiles.find((profile) => profile.id === profileId);
  const weightChanged = current?.weight_lbs !== weightLbs;
  const patch: Record<string, string | number | boolean> = { name: trimmed, weight_lbs: weightLbs };
  if (growingColumnsReady) {
    if (weightChanged || !current?.weight_updated_at) patch.weight_updated_at = new Date().toISOString();
    if (typeof isGrowing === 'boolean') patch.is_growing = isGrowing;
  }
  const { error } = await supabase
    .from('family_profiles')
    .update(patch)
    .eq('id', profileId)
    .eq('user_id', userId)
    .eq('relationship', 'dog');
  if (error) return false;
  await refreshFamily(userId);
  return true;
}

export async function confirmDogWeight(userId: string, profileId: string): Promise<boolean> {
  if (!growingColumnsReady) return false;
  const { error } = await supabase
    .from('family_profiles')
    .update({ weight_updated_at: new Date().toISOString() })
    .eq('id', profileId)
    .eq('user_id', userId)
    .eq('relationship', 'dog');
  if (error) return false;
  await refreshFamily(userId);
  return true;
}

export async function createDogProfile(userId: string, name: string, weightLbs: number, isGrowing: boolean): Promise<{ id: string | null; error: string | null }> {
  const row: Record<string, string | number | boolean> = {
    user_id: userId,
    name,
    relationship: 'dog',
    weight_lbs: weightLbs,
  };
  if (growingColumnsReady) {
    row.is_growing = isGrowing;
    row.weight_updated_at = new Date().toISOString();
  }
  const inserted = await supabase.from('family_profiles').insert(row).select('id').single();
  if (!inserted.error && inserted.data?.id) return { id: inserted.data.id, error: null };
  if (growingColumnsReady && inserted.error?.message && /is_growing|weight_updated_at/.test(inserted.error.message)) {
    growingColumnsReady = false;
    const retry = await supabase
      .from('family_profiles')
      .insert({ user_id: userId, name, relationship: 'dog', weight_lbs: weightLbs })
      .select('id')
      .single();
    if (!retry.error && retry.data?.id) return { id: retry.data.id, error: null };
    return { id: null, error: retry.error?.message ?? 'Dog Cabinet could not be created.' };
  }
  return { id: null, error: inserted.error?.message ?? 'Dog Cabinet could not be created.' };
}

export function noteFamilyProfileDeleted(profileId: string) {
  const profiles = snapshot.profiles.filter((profile) => profile.id !== profileId);
  const activeId = snapshot.activeId === profileId
    ? resolveActiveProfileId(profiles, null)
    : snapshot.activeId;
  if (snapshot.userId) {
    const active = profiles.find((profile) => profile.id === activeId);
    writeStored(snapshot.userId, activeId, active?.relationship);
  }
  snapshot = { ...snapshot, profiles, activeId };
  emit();
}
