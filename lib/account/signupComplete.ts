export type SignupProfile = {
  date_of_birth?: string | null;
  terms_agreed_at?: string | null;
  terms_accepted_at?: string | null;
};

export function ageFromBirthDate(dob: string, today = new Date()): number {
  if (!dob) return 0;
  const birthDate = new Date(dob);
  if (Number.isNaN(birthDate.getTime())) return 0;
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) age -= 1;
  return age;
}

export function isAdultBirthDate(dob: string | null | undefined, today = new Date()): boolean {
  return Boolean(dob) && ageFromBirthDate(dob ?? '', today) >= 18;
}

/**
 * Finished sign-up needs a birthday and the Terms agreement.
 * Older founders can have terms_agreed_at without terms_accepted_at.
 */
export function signupProfileUnfinished(
  profile: SignupProfile | null | undefined,
  metadataTermsAccepted?: unknown,
): boolean {
  if (!profile?.date_of_birth || !profile.terms_agreed_at) return true;
  const meta = typeof metadataTermsAccepted === 'string' && metadataTermsAccepted.trim() !== '';
  if (!profile.terms_accepted_at && !meta && !profile.terms_agreed_at) return true;
  return false;
}
