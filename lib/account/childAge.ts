/** Child-age safeguard. Grades never change with age. */

export type ChildAgeProfile = {
  name?: string | null;
  relationship?: string | null;
  birth_year?: number | null;
  birth_month?: number | null;
};

export type ChildAgeGuard = {
  name: string;
  /** Whole years. Year-only profiles keep current year minus birth year. */
  age: number | null;
  /** Completed months when birth month is set; otherwise age years times 12. */
  ageMonths: number | null;
  monthSet: boolean;
  birthYearMissing: boolean;
};

export type LabelAgeLimit = {
  minAge?: number | null;
  minAgeMonths?: number | null;
  maxAgeMonths?: number | null;
};

const MONTHS_AT_18 = 18 * 12;

export function profileAge(birthYear: number | null | undefined, year = new Date().getFullYear()): number | null {
  if (birthYear == null || !Number.isFinite(birthYear)) return null;
  const age = year - birthYear;
  if (!Number.isInteger(age) || age < 0 || age > 120) return null;
  return age;
}

export function completedMonths(
  birthYear: number | null | undefined,
  birthMonth: number | null | undefined,
  now = new Date(),
): number | null {
  if (birthYear == null || !Number.isInteger(birthYear)) return null;
  if (birthMonth == null || !Number.isInteger(birthMonth) || birthMonth < 1 || birthMonth > 12) return null;
  const months = (now.getFullYear() - birthYear) * 12 + (now.getMonth() + 1 - birthMonth);
  if (months < 0 || months > 120 * 12) return null;
  return months;
}

export function childBirthUnder18(
  birthYear: number | null | undefined,
  birthMonth: number | null | undefined,
  now = new Date(),
): boolean {
  if (birthYear == null) return true;
  if (birthMonth != null) {
    const months = completedMonths(birthYear, birthMonth, now);
    return months != null && months < MONTHS_AT_18;
  }
  const year = now.getFullYear();
  return Number.isInteger(birthYear) && birthYear >= year - 17 && birthYear <= year;
}

export function childAgeGuard(profile: ChildAgeProfile | null | undefined, now: Date | number = new Date()): ChildAgeGuard | null {
  if (!profile || profile.relationship !== 'child') return null;
  const date = typeof now === 'number' ? new Date(now, 0, 1) : now;
  const yearAge = profileAge(profile.birth_year, date.getFullYear());
  const monthSet = profile.birth_month != null && Number.isInteger(profile.birth_month) && profile.birth_month >= 1 && profile.birth_month <= 12;
  const months = monthSet ? completedMonths(profile.birth_year, profile.birth_month, date) : null;
  const ageMonths = months ?? (yearAge == null ? null : yearAge * 12);
  const age = months != null ? Math.floor(months / 12) : yearAge;
  return {
    name: (profile.name ?? '').trim() || 'this child',
    age,
    ageMonths,
    monthSet: months != null,
    birthYearMissing: yearAge == null,
  };
}

function finiteNumber(value: number | null | undefined): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  return value;
}

export function labelAgeBounds(limit: LabelAgeLimit | number | null | undefined): { minMonths: number | null; maxMonths: number | null } {
  if (limit == null || typeof limit === 'number') {
    const minAge = finiteNumber(limit);
    return { minMonths: minAge == null ? null : minAge * 12, maxMonths: null };
  }
  const minMonths = finiteNumber(limit.minAgeMonths);
  const minAge = finiteNumber(limit.minAge);
  return {
    minMonths: minMonths ?? (minAge == null ? null : minAge * 12),
    maxMonths: finiteNumber(limit.maxAgeMonths),
  };
}

function underTwelve(guard: ChildAgeGuard): boolean {
  if (guard.ageMonths == null) return false;
  if (guard.monthSet) return guard.ageMonths < 12 * 12;
  return guard.age != null && guard.age < 12;
}

function underEighteen(guard: ChildAgeGuard): boolean {
  return guard.ageMonths != null && guard.ageMonths < MONTHS_AT_18;
}

/** Warning only. Min checks stay under 12 unless a label max applies, and a max can apply up to 17. */
export function labelAgeMismatch(guard: ChildAgeGuard | null | undefined, limit: LabelAgeLimit | number | null | undefined): boolean {
  if (!guard || guard.ageMonths == null || !underEighteen(guard)) return false;
  const { minMonths, maxMonths } = labelAgeBounds(limit);
  if (maxMonths != null && guard.ageMonths > maxMonths) return true;
  if (!underTwelve(guard)) return false;
  if (minMonths == null) return false;
  return minMonths > guard.ageMonths;
}

export function labelAgeUnknown(guard: ChildAgeGuard | null | undefined, limit: LabelAgeLimit | number | null | undefined): boolean {
  if (!guard || !underTwelve(guard)) return false;
  return labelAgeBounds(limit).minMonths == null;
}

export function sortAgeMismatchesLast<T>(
  items: readonly T[],
  limitOf: (item: T) => LabelAgeLimit | number | null | undefined,
  guard: ChildAgeGuard | null | undefined,
): T[] {
  if (!guard || guard.ageMonths == null || !underEighteen(guard)) return [...items];
  const fit: T[] = [];
  const miss: T[] = [];
  for (const item of items) {
    if (labelAgeMismatch(guard, limitOf(item))) miss.push(item);
    else fit.push(item);
  }
  return [...fit, ...miss];
}

export function childAgeHelperLine(name: string): string {
  return `showing what's labeled for ${name}'s age first`;
}

function wholeYears(months: number): number | null {
  return months % 12 === 0 ? months / 12 : null;
}

function ageBoundText(months: number): string {
  const years = wholeYears(months);
  if (years != null) return years === 1 ? '1 yr' : `${years} yrs`;
  if (months < 24) return months === 1 ? '1 month' : `${months} months`;
  const closed = months % 12 === 11 ? Math.floor(months / 12) : null;
  if (closed != null) return closed === 1 ? '1 yr' : `${closed} yrs`;
  return `${months} months`;
}

export function formatLabelAge(limit: LabelAgeLimit | number | null | undefined): string {
  const { minMonths, maxMonths } = labelAgeBounds(limit);
  if (minMonths != null && maxMonths != null) {
    const minYears = wholeYears(minMonths);
    const maxYears = maxMonths % 12 === 11 ? Math.floor(maxMonths / 12) : wholeYears(maxMonths);
    if (minYears != null && maxYears != null) return `Ages ${minYears}-${maxYears}`;
    return `Ages ${ageBoundText(minMonths)}-${ageBoundText(maxMonths)}`;
  }
  if (minMonths != null) {
    const years = wholeYears(minMonths);
    if (years != null) return `${years} yrs+`;
    return `${ageBoundText(minMonths)}+`;
  }
  if (maxMonths != null) return `up to ${ageBoundText(maxMonths)}`;
  return '';
}

export function formatChildAge(guard: Pick<ChildAgeGuard, 'age' | 'ageMonths' | 'monthSet'> | null | undefined): string | null {
  if (!guard || guard.ageMonths == null) return null;
  if (guard.monthSet && guard.ageMonths < 24) {
    return guard.ageMonths === 1 ? '1 month' : `${guard.ageMonths} months`;
  }
  const years = guard.monthSet ? Math.floor(guard.ageMonths / 12) : guard.age;
  if (years == null) return null;
  return years === 1 ? '1 yr' : `${years} yrs`;
}

export function childAgePhrase(guard: ChildAgeGuard): string {
  const formatted = formatChildAge(guard);
  if (!formatted) return guard.name;
  if (guard.monthSet && guard.ageMonths != null && guard.ageMonths < 24) return `${guard.name} is ${formatted}`;
  if (!guard.monthSet && guard.age != null) return `${guard.name} is ${guard.age} ${guard.age === 1 ? 'year' : 'years'}`;
  return `${guard.name} is ${formatted}`;
}

export function notForAgePill(age: number): string {
  return `Not for age ${age}`;
}

export function notLabeledHeadline(name: string, age: number): string {
  return `Not labeled for ${name}'s age (${age})`;
}

export function labelSaysHeadline(guard: ChildAgeGuard, limit: LabelAgeLimit | number | null | undefined): string {
  const label = formatLabelAge(limit);
  const child = childAgePhrase(guard);
  if (!label) return `${child}.`;
  return `This label says ${label}. ${child}.`;
}

export function cabinetLabelLine(limit: LabelAgeLimit | number | null | undefined): string {
  const label = formatLabelAge(limit);
  return label ? `Label says ${label}` : 'Label age does not fit';
}

export function saveAgeToast(name: string): string {
  return `Saved, but this isn't labeled for ${name}'s age.`;
}

export const PROFILE_SWITCHER_EVENT = 'kyr-open-profile-switcher';

export function openProfileSwitcher() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(PROFILE_SWITCHER_EVENT));
}
