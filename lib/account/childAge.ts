/** Child-age safeguard. Grades never change with age. */

export type ChildAgeProfile = {
  name?: string | null;
  relationship?: string | null;
  birth_year?: number | null;
};

export type ChildAgeGuard = {
  name: string;
  age: number | null;
  birthYearMissing: boolean;
};

export function profileAge(birthYear: number | null | undefined, year = new Date().getFullYear()): number | null {
  if (birthYear == null || !Number.isFinite(birthYear)) return null;
  const age = year - birthYear;
  if (!Number.isInteger(age) || age < 0 || age > 120) return null;
  return age;
}

export function childAgeGuard(profile: ChildAgeProfile | null | undefined, year = new Date().getFullYear()): ChildAgeGuard | null {
  if (!profile || profile.relationship !== 'child') return null;
  const age = profileAge(profile.birth_year, year);
  return {
    name: (profile.name ?? '').trim() || 'this child',
    age,
    birthYearMissing: age == null,
  };
}

/** Warning only when the child is under 12 and the label minimum is older than that age. */
export function labelAgeMismatch(guard: ChildAgeGuard | null | undefined, minAge: number | null | undefined): boolean {
  if (!guard || guard.age == null || guard.age >= 12) return false;
  if (minAge == null || !Number.isFinite(minAge)) return false;
  return minAge > guard.age;
}

export function labelAgeUnknown(guard: ChildAgeGuard | null | undefined, minAge: number | null | undefined): boolean {
  if (!guard || guard.age == null || guard.age >= 12) return false;
  return minAge == null || !Number.isFinite(minAge);
}

export function sortAgeMismatchesLast<T>(
  items: readonly T[],
  minAgeOf: (item: T) => number | null | undefined,
  guard: ChildAgeGuard | null | undefined,
): T[] {
  if (!guard || guard.age == null || guard.age >= 12) return [...items];
  const fit: T[] = [];
  const miss: T[] = [];
  for (const item of items) {
    if (labelAgeMismatch(guard, minAgeOf(item))) miss.push(item);
    else fit.push(item);
  }
  return [...fit, ...miss];
}

export function childAgeHelperLine(name: string): string {
  return `showing what's labeled for ${name}'s age first`;
}

export function notForAgePill(age: number): string {
  return `Not for age ${age}`;
}

export function notLabeledHeadline(name: string, age: number): string {
  return `Not labeled for ${name}'s age (${age})`;
}

export function saveAgeToast(name: string): string {
  return `Saved, but this isn't labeled for ${name}'s age.`;
}

export const PROFILE_SWITCHER_EVENT = 'kyr-open-profile-switcher';

export function openProfileSwitcher() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(PROFILE_SWITCHER_EVENT));
}
