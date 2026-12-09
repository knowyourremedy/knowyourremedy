/**
 * One company, one brand. Kids products stay on that brand and use audience.
 * Retired labels are the names the founder merged away. Do not write them again.
 */

export const RETIRED_BRAND_LABELS: Record<string, string> = {
  'Sundown Naturals': 'Sundown',
  'Sundown Naturalist': 'Sundown',
  'Sundown Kids': 'Sundown',
  'Sundown Organics': 'Sundown',
  'up & up': 'up&up',
  'KIRKLAND Signature': 'Kirkland Signature',
  'pure encapsulations': 'Pure Encapsulations',
  Bestie: 'Bestie Supplements',
  Reprise: 'Reprise Health',
  'Trace Minerals': 'Trace',
  OM: 'OM Mushrooms',
  Pepto: 'Pepto-Bismol',
  'Family Dollar': 'Family Wellness',
  'Amazon Basic Care': 'Amazon Basics',
};

/** Brand-level mark file. Old and new names share one file so a rename keeps the logo. */
const BRAND_MARK_FILE: Record<string, string> = {
  Sundown: 'sundown-mark.png',
  'Sundown Naturals': 'sundown-mark.png',
  'Sundown Naturalist': 'sundown-mark.png',
  'Sundown Kids': 'sundown-mark.png',
  'Sundown Organics': 'sundown-mark.png',
  'up&up': 'upup-mark.png',
  'up & up': 'upup-mark.png',
  'Kirkland Signature': 'kirkland-mark.png',
  'KIRKLAND Signature': 'kirkland-mark.png',
  'Pure Encapsulations': 'pure-encapsulations-mark.png',
  'pure encapsulations': 'pure-encapsulations-mark.png',
  'Reprise Health': 'reprise-mark.png',
  Reprise: 'reprise-mark.png',
  Trace: 'trace-minerals-mark.png',
  'Trace Minerals': 'trace-minerals-mark.png',
  'OM Mushrooms': 'om-mark.png',
  OM: 'om-mark.png',
  'Pepto-Bismol': 'pepto-bismol-mark.png',
  Pepto: 'pepto-bismol-mark.png',
  'Family Wellness': 'family-wellness-mark.png',
  'Family Dollar': 'family-wellness-mark.png',
  'Amazon Basics': 'amazon-basics-mark.png',
  'Amazon Basic Care': 'amazon-basics-mark.png',
};

export function canonicalBrand(brand: string): string {
  const trimmed = brand.trim();
  return RETIRED_BRAND_LABELS[trimmed] ?? trimmed;
}

const RETIRED_LABELS_BY_LENGTH = Object.keys(RETIRED_BRAND_LABELS).sort((a, b) => b.length - a.length);

/**
 * A retired label only counts at the start of a title, and only when a space follows it.
 * Longer labels win, so "Sundown Naturals" is not read as a shorter name.
 * "OM" and "Pepto" do not match those words later in a catalog name.
 */
export function splitLeadingRetiredBrand(title: string): { brand: string; rest: string } | null {
  const cleaned = title.replace(/\s+/g, ' ').trim();
  for (const label of RETIRED_LABELS_BY_LENGTH) {
    const prefix = `${label} `;
    if (!cleaned.startsWith(prefix)) continue;
    return {
      brand: RETIRED_BRAND_LABELS[label],
      rest: cleaned.slice(prefix.length).trim(),
    };
  }
  return null;
}

/** Stored instant-grade titles keep the label the reader saw. Show the canonical brand. */
export function canonicalGradeTitle(title: string): string {
  const split = splitLeadingRetiredBrand(title);
  if (!split) return title.replace(/\s+/g, ' ').trim();
  return `${split.brand} ${split.rest}`.replace(/\s+/g, ' ').trim();
}

export function retiredBrandLabel(brand: string): string | null {
  const trimmed = brand.trim();
  return Object.prototype.hasOwnProperty.call(RETIRED_BRAND_LABELS, trimmed) ? trimmed : null;
}

export function brandMarkFile(brand: string): string | undefined {
  const trimmed = brand.trim();
  return BRAND_MARK_FILE[trimmed] ?? BRAND_MARK_FILE[canonicalBrand(trimmed)];
}

/** Kids means audience kids, including teens. minAge is the youngest allowed age, not the target. */
export function isKidsAudience(audience: string | null | undefined): boolean {
  return audience === 'kids';
}
