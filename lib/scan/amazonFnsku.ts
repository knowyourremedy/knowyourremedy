const AMAZON_FNSKU = /^X00[0-9A-Z]{7}$/i;

/** Amazon warehouse sticker, not a retail UPC. Trimmed uppercase, or null. */
export function normalizeAmazonFnsku(raw: string): string | null {
  const trimmed = raw.trim();
  if (!AMAZON_FNSKU.test(trimmed)) return null;
  return trimmed.toUpperCase();
}

export function isAmazonFnsku(raw: string | null | undefined): boolean {
  if (raw == null) return false;
  return normalizeAmazonFnsku(raw) !== null;
}
