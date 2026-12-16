const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A trimmed, lowercase email, or null when it is not a usable address. */
export function normalizeLaunchEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  if (email.length < 6 || email.length > 200) return null;
  if (email.includes('..') || !EMAIL.test(email)) return null;
  return email;
}
