/**
 * General US chain coverage for ranking Clean alternatives.
 *
 * The number is how many of these six chains carry the brand in general:
 * CVS, Walgreens, Target, Walmart, Sprouts, and Costco. It is not a live
 * shelf check, not a store locator, and not a claim that a bottle is in
 * stock nearby. Costco is counted only when a catalog retailers list or a
 * catalog source note already names Costco. An unmapped brand counts as 0
 * and still stays in the list.
 */

const SIX = 6;
const FIVE = 5;
const FOUR = 4;
const THREE = 3;
const TWO = 2;
const ONE = 1;

/** Longest keys are matched first. Counts are national availability, not inventory. */
const COVERAGE: Record<string, number> = {
  'beekeepers naturals': FIVE,
  'garden of life': FIVE,
  'nordic naturals': FIVE,
  'pepto bismol': FIVE,
  'smarty pants': FIVE,
  'nature made': FIVE,
  'mary ruths': FIVE,
  'mary ruth': FIVE,
  'megafood': FIVE,
  'mega food': FIVE,
  'emergen c': FIVE,
  // Costco: sourcesGeneral on align-daily-probiotic names a Costco retailer panel.
  'culturelle': FIVE,
  'align': SIX,
  'centrum': FIVE,
  'claritin': FIVE,
  'benadryl': FIVE,
  // Costco: retailers on mucinex-er-600.
  'mucinex': SIX,
  // Costco: sourcesGeneral on zyrtec-b132-kids-chew-10mg-72ct names Costco item 1794121.
  'zyrtec': SIX,
  'zarbees': FIVE,
  'zarbee': FIVE,
  'boiron': FIVE,
  'genexa': FIVE,
  'hylands': FIVE,
  'flonase': FIVE,
  'nasacort': FIVE,
  'neilmed': FIVE,
  'systane': FIVE,
  'visine': FIVE,
  'refresh': FIVE,
  'airborne': FIVE,
  'sambucol': FIVE,
  'olly': FIVE,
  // Costco: retailers on tylenol-8hr-peg and tylenol-es-caplets.
  'tylenol': SIX,
  'advil': FIVE,
  'motrin': FIVE,
  'aleve': FIVE,
  // Costco: sourcesGeneral on tums-b163-ultra-berries-265 names an in-stock Costco warehouse listing.
  'tums': SIX,
  'traditional medicinals': THREE,
  'oregons wild harvest': THREE,
  'natures way': THREE,
  'source naturals': THREE,
  'doctors best': THREE,
  'life extension': THREE,
  'rainbow light': THREE,
  'new chapter': THREE,
  'herb pharm': THREE,
  'gaia herbs': THREE,
  'childlife': THREE,
  'child life': THREE,
  'country life': THREE,
  'bluebonnet': THREE,
  'solaray': THREE,
  'wishgarden': THREE,
  'wedderspoon': THREE,
  'rescue remedy': THREE,
  'now foods': THREE,
  'solgar': THREE,
  'jarrow': THREE,
  'zand': THREE,
  'bach': THREE,
  'umcka': THREE,
  'now': THREE,
  'gaia': THREE,
  'yogi': THREE,
  'natures bounty': FOUR,
  'one a day': FOUR,
  'alka seltzer': FOUR,
  'vitafusion': FOUR,
  'flintstones': FOUR,
  'dramamine': FOUR,
  'robitussin': FOUR,
  'metamucil': FOUR,
  'benefiber': FOUR,
  'miralax': FOUR,
  'dulcolax': FOUR,
  'imodium': FOUR,
  'prilosec': FOUR,
  'prevacid': FOUR,
  'biofreeze': FOUR,
  'voltaren': FOUR,
  'theraflu': FOUR,
  'neosporin': FOUR,
  'cortizone': FOUR,
  'lotrimin': FOUR,
  'lamisil': FOUR,
  'senokot': FOUR,
  'excedrin': FOUR,
  'sudafed': FOUR,
  'unisom': FOUR,
  'phillips': FOUR,
  'dayquil': FOUR,
  'nyquil': FOUR,
  'allegra': FOUR,
  'nexium': FOUR,
  'pepcid': FOUR,
  'colace': FOUR,
  'xyzal': FOUR,
  'midol': FOUR,
  'monistat': FOUR,
  'ricola': FOUR,
  'bayer': FOUR,
  'vicks': FOUR,
  'halls': FOUR,
  'gas x': FOUR,
  'integrative therapeutics': TWO,
  'pure encapsulations': TWO,
  'designs for health': TWO,
  'seeking health': TWO,
  'quicksilver': TWO,
  'cymbiotika': TWO,
  'metagenics': TWO,
  'thorne': TWO,
  // Costco only: retailers ['Costco'] on the Kirkland Signature rows.
  'kirkland signature': ONE,
  // Costco only: retailers on move-free-b213-advanced-200.
  'move free': ONE,
  // Costco only: retailers on schiff-b217-neuriva-original-50.
  'schiff': ONE,
  'cvs health': ONE,
  'great value': ONE,
  'up and up': ONE,
  'walgreens': ONE,
  'goodsense': ONE,
  'good sense': ONE,
  'healtha2z': ONE,
  'health a 2 z': ONE,
  'basic care': ONE,
  'equate': ONE,
  'sprouts': ONE,
  'cvs': ONE,
};

const KEYS = Object.keys(COVERAGE).sort((a, b) => b.length - a.length);

export function normalizeRetailBrand(brand: string): string {
  return brand
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 0–6. Zero means unmapped or not carried at these chains in general. */
export function chainCount(brand: string): number {
  const name = normalizeRetailBrand(brand);
  if (!name) return 0;
  for (const key of KEYS) {
    if (name === key || name.startsWith(`${key} `)) return COVERAGE[key];
  }
  return 0;
}

/**
 * Clean rows first, then a same-brand pin, then wider chain coverage, then the previous order.
 * Usable fillers stay after every Clean row. Nothing is dropped for a low count.
 */
export function orderShownAlternatives<T extends {
  record: { brand: string; verdict: string };
  pinFirst?: boolean;
}>(items: T[]): T[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const cleanA = a.item.record.verdict === 'clean' ? 0 : 1;
      const cleanB = b.item.record.verdict === 'clean' ? 0 : 1;
      if (cleanA !== cleanB) return cleanA - cleanB;
      const pinA = a.item.pinFirst ? 0 : 1;
      const pinB = b.item.pinFirst ? 0 : 1;
      if (pinA !== pinB) return pinA - pinB;
      const coverage = chainCount(b.item.record.brand) - chainCount(a.item.record.brand);
      if (coverage !== 0) return coverage;
      return a.index - b.index;
    })
    .map(({ item }) => item);
}
