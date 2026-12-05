/** Preferred name or initials shown on the header pill and family cards. */
export function normalizeProfileName(raw: string): string | null {
  const name = raw.replace(/\s+/g, ' ').trim();
  if (name.length < 1 || name.length > 40) return null;
  if (!/^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .'-]*$/u.test(name)) return null;
  return name;
}

export const HEADER_CONTENT_ROW_PX = 46;
/** Below this width the header pill is an initial, so the wordmark stays clear. */
export const HEADER_COMPACT_NAME_PX = 479;
export const PROFILE_MENU_MAX_HEIGHT = 'calc(100dvh - 110px - env(safe-area-inset-top) - env(safe-area-inset-bottom))';
export const PROFILE_MENU_WIDTH = 'min(232px, calc(100vw - 24px))';
