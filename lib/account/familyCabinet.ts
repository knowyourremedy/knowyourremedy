export type FamilyProfileRow = {
  id: string;
  name: string;
  created_at: string;
  date_of_birth?: string | null;
  relationship?: string | null;
  is_pregnant?: boolean | null;
  birth_year?: number | null;
  birth_month?: number | null;
  parent_consent_at?: string | null;
  weight_lbs?: number | null;
  dog_notice_ack_at?: string | null;
  is_growing?: boolean | null;
  weight_updated_at?: string | null;
};

export type CabinetScope = {
  profileId: string | null;
  legacyOwner: boolean;
};

const SEPARATOR = '::';

export function namespaceCabinetKey(profileId: string | null, rawKey: string): string {
  if (!profileId) return rawKey;
  return `${profileId}${SEPARATOR}${rawKey}`;
}

export function parseCabinetKey(itemKey: string): { profileId: string | null; rawKey: string } {
  const index = itemKey.indexOf(SEPARATOR);
  if (index <= 0) return { profileId: null, rawKey: itemKey };
  return { profileId: itemKey.slice(0, index), rawKey: itemKey.slice(index + SEPARATOR.length) };
}

export function legacyOwnerId(profiles: readonly { id: string; created_at: string }[]): string | null {
  if (profiles.length === 0) return null;
  return [...profiles].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))[0].id;
}

export function cabinetScopeFor(
  profiles: readonly { id: string; created_at: string }[],
  activeId: string | null,
): CabinetScope {
  if (profiles.length === 0 || !activeId) return { profileId: null, legacyOwner: true };
  return { profileId: activeId, legacyOwner: activeId === legacyOwnerId(profiles) };
}

export function sameCabinetScope(a: CabinetScope, b: CabinetScope): boolean {
  return a.profileId === b.profileId && a.legacyOwner === b.legacyOwner;
}

export function remoteKeysForRaw(rawKey: string, scope: CabinetScope): string[] {
  if (!scope.profileId) return [rawKey];
  const namespaced = namespaceCabinetKey(scope.profileId, rawKey);
  return scope.legacyOwner ? [rawKey, namespaced] : [namespaced];
}

export function keyInCabinetScope(itemKey: string, scope: CabinetScope): boolean {
  const parsed = parseCabinetKey(itemKey);
  if (!scope.profileId) return parsed.profileId === null;
  if (parsed.profileId === scope.profileId) return true;
  return parsed.profileId === null && scope.legacyOwner;
}

export function rawKeysInScope(itemKeys: readonly string[], scope: CabinetScope): string[] {
  const raw = new Set<string>();
  for (const itemKey of itemKeys) {
    if (!keyInCabinetScope(itemKey, scope)) continue;
    raw.add(parseCabinetKey(itemKey).rawKey);
  }
  return [...raw];
}

/** 0 profiles: no picker. 1 profile: auto-select. 2+ with no choice yet: picker. */
export function pickerNeeded(profileCount: number, activeId: string | null): boolean {
  return profileCount >= 2 && !activeId;
}

export function resolveActiveProfileId(
  profiles: readonly { id: string; relationship?: string | null }[],
  storedId: string | null,
): string | null {
  if (profiles.length === 0) return null;
  if (storedId && profiles.some((profile) => profile.id === storedId)) return storedId;
  const self = profiles.find((profile) => profile.relationship === 'self');
  return self?.id ?? profiles[0].id;
}

export function nextProfileId(ids: readonly string[], activeId: string, direction: 1 | -1): string {
  if (ids.length === 0) return activeId;
  const index = ids.indexOf(activeId);
  const start = index < 0 ? 0 : index;
  return ids[(start + direction + ids.length) % ids.length];
}

export function profileSubtitle(
  profile: Pick<FamilyProfileRow, 'relationship' | 'date_of_birth' | 'is_pregnant'>,
  now = new Date(),
): string {
  const parts: string[] = [];
  const relationship = profile.relationship?.trim();
  if (relationship) parts.push(relationship);
  if (profile.date_of_birth) {
    const born = new Date(profile.date_of_birth);
    if (!Number.isNaN(born.getTime())) {
      let age = now.getFullYear() - born.getFullYear();
      const month = now.getMonth() - born.getMonth();
      if (month < 0 || (month === 0 && now.getDate() < born.getDate())) age -= 1;
      if (age >= 0) parts.push(age === 1 ? '1 year' : `${age} years`);
    }
  }
  if (profile.is_pregnant) parts.push('Pregnant');
  return parts.join(' · ');
}

export function activeProfileStorageKey(userId: string): string {
  return `kyr_active_family_profile:${userId}`;
}
