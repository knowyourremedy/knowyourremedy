import { ownerCabinetName } from '@/lib/account/cabinetLinks';
import { childAgeGuard, formatChildAge } from '@/lib/account/childAge';
import type { FamilyProfileRow } from '@/lib/account/familyCabinet';

export type SwitcherNaming = 'name' | 'cabinet';

export const PROFILE_SWITCHER_EVENT = 'kyr-open-profile-switcher';

export const CABINET_PILL_ROW_PX = 44;

export function cabinetDisplayName(profile: Pick<FamilyProfileRow, 'name' | 'relationship'>): string {
  if (profile.relationship === 'self' && !ownerCabinetName(profile.name)) return 'My Cabinet';
  const name = profile.name.trim() || 'You';
  return `${name}'s Cabinet`;
}

export function scannerDisplayName(profile: Pick<FamilyProfileRow, 'name' | 'relationship' | 'birth_year' | 'birth_month'>): string {
  const raw = profile.name.trim();
  const name = profile.relationship === 'self' && !ownerCabinetName(raw) ? 'You' : (raw || 'You');
  if (profile.relationship !== 'child') return name;
  const age = formatChildAge(childAgeGuard(profile));
  return age ? `${name} · ${age}` : name;
}

export function switcherRowLabel(
  profile: Pick<FamilyProfileRow, 'name' | 'relationship' | 'birth_year' | 'birth_month'>,
  naming: SwitcherNaming,
): string {
  return naming === 'name' ? scannerDisplayName(profile) : cabinetDisplayName(profile);
}

export function openProfileSwitcher(naming: SwitcherNaming = 'cabinet') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(PROFILE_SWITCHER_EVENT, { detail: { naming } }));
}
