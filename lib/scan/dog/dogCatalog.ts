export type DogGrade = 'Clean' | 'Usable' | 'Not clean' | 'Not rated yet';

export type DogSource = { label: string; name: string; url: string; urlStatus?: string };

export type DogFlagNote = {
  text: string;
  sources: DogSource[];
  showOn?: string;
};

export type DogIngredient = {
  id: string;
  canonicalName: string;
  displayName: string;
  aliases: string[];
  grade: DogGrade;
  marker: string | null;
  blocksGrading: boolean;
  mappedTo: string | null;
  stack3: { substanceKey: string | null; realReasonUsable: boolean; realReason: string | null };
  card: {
    role: string;
    whatItIs: string;
    risks: string[];
    why: string;
    doseNote: string | null;
    opacityNote: string | null;
    flagNote: string | DogFlagNote | null;
    sources: DogSource[];
  };
};

export type DogDoseGroup = {
  worstNutrient: string;
  percentOfLimit: number;
  gradeAfterDoseCheck: DogGrade;
  evaluatedAtLb: number;
};

export type DogProduct = {
  id: string;
  brand: string;
  name: string;
  form: string | null;
  sizeOrCount: string | null;
  category: string | null;
  barcode: string | null;
  barcodeCounts?: Record<string, string> | null;
  barcodeCountNumbers?: Record<string, number> | null;
  barcodeSourceUrls?: Record<string, string> | null;
  ingredientListStatus?: string | null;
  imageUrl: string | null;
  isBrandMark?: boolean;
  ingredientsVerbatim: string;
  ingredients: { canonicalName: string; id: string }[];
  grade: DogGrade;
  gradeBeforeDoseCheck: DogGrade;
  why: string;
  marker: string | null;
  markedIngredients: string[];
  notRatedIngredients: string[];
  doseCheck: null | {
    amountsPerServing: Record<string, number>;
    organicSelenium: boolean;
    servingsPerDayByWeightGroup: Record<string, { atLb: number; servingsPerDay: number; basis: string }[]>;
    previouslyComputedByWeightGroup: Record<string, DogDoseGroup>;
  };
};

export type DogCatalogPayload = {
  ingredients: DogIngredient[];
  standingRuleCards: DogIngredient[];
  products: DogProduct[];
  doseLimits: Record<string, number>;
  organicSeleniumLimit: number;
};

type BoundCatalog = DogCatalogPayload & {
  byId: Map<string, DogIngredient>;
  productsById: Map<string, DogProduct>;
  productsByBarcode: Map<string, DogProduct>;
  locks: Map<string, DogIngredient>;
  looseLocks: Map<string, DogIngredient>;
};

function looseDogKey(value: string): string {
  return normalizeDogName(value.replace(/&/g, ' ').replace(/\band\b/gi, ' '));
}

let bound: BoundCatalog | null = null;
let loading: Promise<void> | null = null;

export function normalizeDogName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[()]/g, ' ')
    .replace(/[^\p{L}\p{N}+]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function asIngredient(row: DogIngredient): DogIngredient {
  return {
    ...row,
    aliases: row.aliases ?? [],
    marker: row.marker ?? null,
    blocksGrading: row.blocksGrading === true || row.grade === 'Not rated yet',
    mappedTo: row.mappedTo ?? null,
    stack3: row.stack3 ?? { substanceKey: null, realReasonUsable: false, realReason: null },
  };
}

export function bindDogCatalog(payload: DogCatalogPayload): void {
  const ingredients = payload.ingredients.map(asIngredient);
  const standingRuleCards = payload.standingRuleCards.map(asIngredient);
  const products = payload.products;
  const byId = new Map<string, DogIngredient>();
  for (const row of ingredients) byId.set(row.id, row);
  for (const row of standingRuleCards) byId.set(row.id, row);
  const locks = new Map<string, DogIngredient>();
  const remember = (key: string, row: DogIngredient) => {
    if (!key) return;
    const current = locks.get(key);
    if (!current || (current.blocksGrading && !row.blocksGrading)) locks.set(key, row);
  };
  for (const row of ingredients) remember(normalizeDogName(row.canonicalName), row);
  for (const row of ingredients) {
    for (const name of row.aliases) remember(normalizeDogName(name), row);
  }
  for (const row of standingRuleCards) {
    const canonical = normalizeDogName(row.canonicalName);
    if (canonical && !locks.has(canonical)) locks.set(canonical, row);
    for (const name of row.aliases) {
      const key = normalizeDogName(name);
      if (key && !locks.has(key)) locks.set(key, row);
    }
  }
  const productsById = new Map(products.map((product) => [product.id, product]));
  const productsByBarcode = new Map<string, DogProduct>();
  for (const product of products) {
    const tokens = new Set([
      ...(product.barcode ?? '').split(/\s+/),
      ...Object.keys(product.barcodeCounts ?? {}),
      ...Object.keys(product.barcodeCountNumbers ?? {}),
    ]);
    for (const token of tokens) {
      const digits = token.replace(/\D/g, '');
      if (digits.length < 8) continue;
      productsByBarcode.set(digits, product);
      if (digits.length === 13 && digits.startsWith('0')) productsByBarcode.set(digits.slice(1), product);
      if (digits.length === 12) productsByBarcode.set(`0${digits}`, product);
      if (digits.length === 14 && digits.startsWith('00')) productsByBarcode.set(digits.slice(2), product);
    }
  }
  const looseLocks = new Map<string, DogIngredient>();
  for (const [lock, row] of locks) {
    const key = looseDogKey(lock);
    if (key && !looseLocks.has(key)) looseLocks.set(key, row);
  }
  bound = {
    ingredients,
    standingRuleCards,
    products,
    doseLimits: payload.doseLimits,
    organicSeleniumLimit: payload.organicSeleniumLimit,
    byId,
    productsById,
    productsByBarcode,
    locks,
    looseLocks,
  };
}

export function dogCatalogReady(): boolean {
  return bound != null;
}

function catalog(): BoundCatalog {
  if (!bound) throw new Error('Dog catalog is not loaded.');
  return bound;
}

export function dogIngredients(): DogIngredient[] {
  return catalog().ingredients;
}

export function dogStandingCards(): DogIngredient[] {
  return catalog().standingRuleCards;
}

export function dogProducts(): DogProduct[] {
  return catalog().products;
}

export function dogDoseLimits(): Record<string, number> {
  return catalog().doseLimits;
}

export function dogOrganicSeleniumLimit(): number {
  return catalog().organicSeleniumLimit;
}

export function dogIngredientById(id: string): DogIngredient | undefined {
  return catalog().byId.get(id);
}

export function dogProductById(id: string): DogProduct | undefined {
  return catalog().productsById.get(id);
}

const SALT = /\b(citrate|gluconate|oxide|sulfate|sulphate|picolinate|ascorbate|carbonate|chloride|lactate|fumarate|glycinate|bisglycinate|proteinate|chelate|mononitrate|hydrochloride|hcl)\b/g;

const SYNONYMS: Array<[RegExp, string]> = [
  [/\bnicotinic acid\b/i, 'niacin'],
  [/\bpyrodoxine\b/i, 'pyridoxine'],
  [/\bvitamin\s*b-?3\b/i, 'niacin'],
  [/\bvitamin\s*b-?6\b/i, 'pyridoxine'],
  [/\bsodium selenite\b/i, 'selenium'],
  [/\bboswella\b/i, 'boswellia'],
  [/\bs-?adenosylmethionine\b/i, 'SAMe (S-adenosylmethionine)'],
  [/\bcollage\b/i, 'collagen'],
  [/\bdried\s+(.+?)\s+fermentation product\b/i, '$1'],
  [/\bnatural\s+(.+?)\s+type flavoring\b/i, 'natural $1 flavor'],
  [/\bnatural\s+(.+?)\s+flavoring\b/i, 'natural $1 flavor'],
  [/^same$/i, 'SAMe (S-adenosylmethionine)'],
  [/\bmedium chain triglycerides\b/i, 'mct'],
  [/\bcollage?n\b/i, 'collagen / bone broth'],
  [/\bzeaxanthin\b/i, 'carotenoids (lutein/astaxanthin/zeaxanthin)'],
  [/\b(.+?)\s+flavoring\b/i, 'natural $1 flavor'],
  [/\b(wild alaskan )?salmon oil\b/i, 'fish oil'],
  [/\bpollock oil\b/i, 'fish oil'],
  [/\b(eicosapentaenoic acid|docosahexaenoic acid|epa|dha)\b/i, 'omega-3 fatty acids (EPA/DHA)'],
  [/\bsodium chondroitin sulfate\b/i, 'chondroitin sulfate'],
  [/\bcollagen peptides?\b/i, 'collagen / bone broth'],
  [/\bwhey protein\b/i, 'dairy (milk/whey/casein/cheese)'],
  [/\bsaccharomyces cerevisiae\b/i, 'saccharomyces / yeast fermentate (postbiotic)'],
  [/\bavocado\/?soybean unsaponifiables\b/i, 'avocado/soybean unsaponifiables (ASU)'],
  [/\bnon-?fat dry milk\b/i, 'dairy (milk/whey/casein/cheese)'],
];

const GENERIC_WORDS = new Set([
  'sugar', 'sugars', 'flavor', 'flavors', 'flavour', 'flavours', 'powder', 'powders',
  'oil', 'oils', 'extract', 'extracts', 'blend', 'vitamin', 'mineral', 'acid', 'salt',
  'meal', 'flour', 'protein', 'fiber', 'fibre', 'starch', 'gum', 'color', 'colour',
]);

const UNSPECIFIED_FLAVOR = /^(natural |artificial |natural and artificial )?(flavou?rs?|flavoring|flavouring)$/;

function nutrientAlias(key: string): string | null {
  if (/^(total )?omega ?6s?( fatty acids)?$/.test(key)) return 'omega-6-omega-9-fatty-acids';
  if (/^(total )?omega ?3s?( fatty acids)?$/.test(key) || key === 'epa' || key === 'dha') {
    return 'omega-3-fatty-acids-epa-dha';
  }
  return null;
}

export function preprocessDogName(name: string): string {
  return name
    .replace(/\s+&\s+/g, ' and ')
    .replace(/\s+\/\s+/g, '/')
    .replace(/\s+/g, ' ')
    .trim();
}

function rawHasUnsafePartial(name: string): boolean {
  if (/[,:]/.test(name)) return true;
  let depth = 0;
  for (let i = 0; i < name.length; i += 1) {
    const char = name[i];
    if (char === '(' || char === '[' || char === '{') depth += 1;
    if ((char === ')' || char === ']' || char === '}') && depth > 0) depth -= 1;
    if (depth !== 0) continue;
    const rest = name.slice(i);
    const prev = i === 0 ? ' ' : name[i - 1];
    if ((/\s/.test(prev) || i === 0) && (/^(?:and|with)\b/i.test(rest) || char === '+' || char === '&')) return true;
    if (char === '/' && !/\(\s*\d+\s*,\s*\d+\s*\)\s*\/\s*\(\s*\d+\s*,\s*\d+\s*\)/.test(name) && !/avocado\/soybean/i.test(name)) return true;
  }
  return false;
}

function wholeNameAlias(name: string, key: string): DogIngredient | null {
  if (key === 'decaffeinated green tea') return catalog().byId.get('decaffeinated-green-tea-extract') ?? null;
  if (key === 'natural and artificial flavor' || key === 'natural and artificial flavors' || key === 'natural and artificial flavoring' || key === 'natural artificial flavor' || key === 'natural artificial flavors' || key === 'natural artificial flavoring') {
    return catalog().byId.get('natural-and-artificial-flavors') ?? null;
  }
  if (key === 'pediococcus pentosaceus and bacillus subtilis' || key === 'pediococcus pentosaceus and bacillus subtils') {
    return catalog().byId.get('pediococcus-pentosaceus-and-bacillus-subtils') ?? null;
  }
  if (key === 'lychee fruit' || key === 'lychee fruit extract' || key === 'low molecular weight lychee fruit') {
    return catalog().byId.get('lychee-fruit-extract') ?? null;
  }
  if (key === 'green tea leaf extract' || key === 'green tea leaf') {
    return catalog().locks.get('green tea extract') ?? null;
  }
  if (key === 'silybin phosphatidylcholine complex' || key === 'silybin-phosphatidylcholine complex' || key === 'phosphatidylcholine complex') {
    return catalog().byId.get('siliphos-silybin-phytosome') ?? null;
  }
  if (key === 'coq10' || key === 'ubiquinone' || key === 'coenzyme q10 ubiquinone') {
    return catalog().byId.get('coenzyme-q10') ?? null;
  }
  if (key === 'cyanocobalamin') return catalog().byId.get('vitamin-b12') ?? null;
  if (key === 'fructo oligosaccharides' || key === 'fructooligosaccharides' || key === 'fructo oligosaccharide') {
    return catalog().byId.get('fructooligosaccharides-fos') ?? catalog().locks.get('fructooligosaccharides fos') ?? null;
  }
  if (key === 'dl alpha tocopheryl acetate' || key === 'dl alpha tocopheryl acetate vitamin e') {
    return catalog().byId.get('vitamin-e') ?? null;
  }
  if (key === 'mixed tocopherol' || key === 'mixed tocopherol natural preservative' || key === 'mixed natural tocopherols') {
    return catalog().byId.get('mixed-tocopherols') ?? null;
  }
  if (key === 'vaccinium macrocarpon') return catalog().byId.get('cranberry') ?? null;
  if (key === 'epadha' || key === 'epa dha') return catalog().byId.get('omega-3-fatty-acids-epa-dha') ?? null;
  if (key === 'suntheanine' || key === 'suntheanine brand') return catalog().byId.get('l-theanine') ?? null;
  if (key === 'brewers dried') return catalog().byId.get('brewers-yeast') ?? null;
  if (key === 'as manganese amino acid chelate' || key === 'manganese amino acid chelate') {
    return catalog().byId.get('manganese') ?? null;
  }
  if (key.includes('acetyl 11 keto boswellic') || key.includes('akba')) {
    return catalog().byId.get('boswellia-serrata-extract') ?? null;
  }
  if (key.includes('curcuminoids')) return catalog().byId.get('turmeric-curcumin') ?? null;
  if (key === 'omega 3 s' || key === 'omega 3s' || key.startsWith('total omega 3')) {
    return catalog().byId.get('omega-3-fatty-acids-epa-dha') ?? null;
  }
  if (key.includes('alpha casozepine') || key === 'milk protein hydrolysate containing alpha casozepine') {
    return catalog().byId.get('hydrolyzed-casein') ?? null;
  }
  if (/^(?:nmx\d+\s+)?avocado\/soybean unsaponifiables(?:\s*\(asu\))?(?:\s+powder)?$/i.test(name.trim()) || /^(?:nmx\d+\s+)?avocado soybean unsaponifiables(?:\s+asu)?(?:\s+powder)?$/i.test(key)) {
    return catalog().locks.get(normalizeDogName('avocado/soybean unsaponifiables (ASU)')) ?? catalog().byId.get('avocado-soybean-unsaponifiables-asu') ?? null;
  }
  if (UNSPECIFIED_FLAVOR.test(key) || key === 'natural flavor unspecified') {
    return catalog().byId.get('natural-flavor-unspecified') ?? catalog().locks.get('natural flavor unspecified') ?? null;
  }
  if (GENERIC_WORDS.has(key)) return catalog().locks.get(key) ?? null;
  const nutrient = nutrientAlias(key);
  if (nutrient) return catalog().byId.get(nutrient) ?? null;
  return null;
}

function andAmpersandForms(name: string): string[] {
  return [name, name.replace(/&/g, ' and '), name.replace(/\band\b/gi, ' & ')];
}

export function lookupDogIngredientWhole(name: string): DogIngredient | null {
  const prepared = preprocessDogName(name);
  const keys = [...new Set(andAmpersandForms(name).concat(andAmpersandForms(prepared)).map((form) => normalizeDogName(form)).filter(Boolean))];
  for (const key of keys) {
    const hit = catalog().locks.get(key) ?? wholeNameAlias(prepared, key) ?? wholeNameAlias(name, key);
    if (hit) return hit;
  }
  const want = looseDogKey(name);
  return want ? catalog().looseLocks.get(want) ?? null : null;
}

export function lookupDogIngredient(name: string): DogIngredient | null {
  const prepared = preprocessDogName(name);
  const whole = lookupDogIngredientWhole(name);
  if (whole) return whole;
  if (rawHasUnsafePartial(prepared) || rawHasUnsafePartial(name)) return null;
  const key = normalizeDogName(prepared);
  if (!key) return null;
  for (const [pattern, replacement] of SYNONYMS) {
    if (!pattern.test(prepared) && !pattern.test(key)) continue;
    const mapped = normalizeDogName(prepared.replace(pattern, replacement));
    const hit = catalog().locks.get(mapped) ?? catalog().locks.get(normalizeDogName(replacement));
    if (hit) return hit;
  }
  const stripped = key
    .replace(/\b(supplement|powder|dried|organic|certified)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (stripped && stripped !== key && !GENERIC_WORDS.has(stripped)) {
    const hit = catalog().locks.get(stripped);
    if (hit) return hit;
  }
  const saltless = stripped.replace(SALT, ' ').replace(/\s+/g, ' ').trim();
  if (saltless && saltless !== stripped && !GENERIC_WORDS.has(saltless)) {
    const hit = catalog().locks.get(saltless);
    if (hit) return hit;
  }
  let best: DogIngredient | null = null;
  let bestLen = 0;
  let bestCandidate = key;
  for (const candidate of [key, stripped, saltless]) {
    for (const [lock, row] of catalog().locks) {
      if (lock.length < 4 || lock.length <= bestLen || GENERIC_WORDS.has(lock)) continue;
      if (candidate === lock || candidate.startsWith(`${lock} `) || candidate.endsWith(` ${lock}`)) {
        best = row;
        bestLen = lock.length;
        bestCandidate = candidate;
      }
    }
  }
  if (best) {
    const leftover = bestCandidate.startsWith(`${normalizeDogName(best.canonicalName)} `)
      ? bestCandidate.slice(normalizeDogName(best.canonicalName).length).trim()
      : bestCandidate.endsWith(` ${normalizeDogName(best.canonicalName)}`)
        ? bestCandidate.slice(0, bestCandidate.length - normalizeDogName(best.canonicalName).length).trim()
        : '';
    if (leftover && leftover !== bestCandidate) {
      const other = catalog().locks.get(leftover);
      if (other && other.id !== best.id) return best;
    }
  }
  return best;
}

export function joinedIngredientName(key: string): boolean {
  return /(?:\band\b|&|\+|\/|\bwith\b)/i.test(key);
}

export function lookupDogIngredientExactish(name: string): DogIngredient | null {
  return lookupDogIngredientWhole(name);
}

export function exactDogLock(name: string): boolean {
  const key = normalizeDogName(name);
  return Boolean(key && catalog().locks.get(key));
}

export type DogMatchIdentity = {
  barcode?: string;
  brand?: string;
  productName?: string;
  form?: string;
  count?: string;
};

const DOG_VARIANTS = ['senior', 'advanced', 'msm', 'esm', 'omega', 'puppy', 'small', 'large'] as const;

function dogVariantSet(text: string): Set<string> {
  const key = normalizeDogName(text);
  const found = new Set<string>();
  if (/\bsmall\b/.test(key) || /\bunder 60\b/.test(key) || /\bsmall medium\b/.test(key)) found.add('small');
  if (/\blarge\b/.test(key) || /\b60 lbs and over\b/.test(key) || /\band over\b/.test(key)) found.add('large');
  for (const word of ['senior', 'advanced', 'msm', 'esm', 'puppy', 'omega'] as const) {
    if (new RegExp(`\\b${word}\\b`).test(key)) found.add(word);
  }
  return found;
}

function dogVariantsAgree(label: string, product: DogProduct): boolean {
  const labeled = dogVariantSet(label);
  const stored = dogVariantSet(`${product.brand} ${product.name} ${product.sizeOrCount ?? ''}`);
  for (const word of DOG_VARIANTS) {
    if (labeled.has(word) && !stored.has(word)) return false;
    if (!labeled.has(word) && stored.has(word) && (word === 'senior' || word === 'advanced' || word === 'msm' || word === 'esm')) return false;
  }
  if (labeled.has('small') && stored.has('large') && !labeled.has('large')) return false;
  if (labeled.has('large') && stored.has('small') && !labeled.has('small')) return false;
  return true;
}

function dogCounts(text: string): number[] {
  return [...text.matchAll(/\b(\d{1,4})\s*(?:ct|count|counts|chews?|tablets?|capsules?|softgels?|scoops?)\b/gi)].map((match) => Number(match[1]));
}

function dogCountAgrees(labelCount: string, product: DogProduct): boolean {
  const labeled = dogCounts(labelCount);
  if (labeled.length === 0) return true;
  const stored = dogCounts(`${product.sizeOrCount ?? ''} ${product.name}`);
  if (stored.length === 0) return true;
  return labeled.every((count) => stored.includes(count));
}

function dogBrandAgrees(brand: string, product: DogProduct): boolean {
  const labeled = normalizeDogName(brand);
  if (!labeled) return true;
  const stored = normalizeDogName(product.brand);
  return stored.includes(labeled) || labeled.includes(stored) || labeled.split(' ').some((token) => token.length > 3 && stored.includes(token));
}

function dogNameScore(label: string, product: DogProduct): boolean {
  const labelKey = normalizeDogName(label);
  const nameKey = normalizeDogName(product.name);
  if (!labelKey || !nameKey) return false;
  if (labelKey === nameKey || labelKey === normalizeDogName(`${product.brand} ${product.name}`)) return true;
  const stop = new Set(['dog', 'dogs', 'for', 'and', 'with', 'the', 'lbs', 'lb', 'over', 'under', 'see', 'url', 'multiple', 'sizes']);
  const needed = nameKey.split(' ').filter((token) => token.length > 2 && !stop.has(token) && !/^\d+$/.test(token));
  if (needed.length === 0) return false;
  return needed.every((token) => labelKey.includes(token));
}

export function dogCatalogMatch(identity: string | DogMatchIdentity): DogProduct | null {
  const input = typeof identity === 'string' ? { productName: identity } : identity;
  if (input.barcode) {
    const byBarcode = dogProductByBarcode(input.barcode);
    if (byBarcode) return byBarcode;
  }
  const label = [input.brand, input.productName, input.form, input.count].filter(Boolean).join(' ');
  const exact = normalizeDogName(input.productName ?? '');
  if (exact) {
    const hit = catalog().products.find((product) => normalizeDogName(product.name) === exact || normalizeDogName(`${product.brand} ${product.name}`) === exact);
    if (hit) return hit;
  }
  if (!label.trim()) return null;
  const candidates = catalog().products.filter((product) => (
    dogBrandAgrees(input.brand ?? '', product)
    && dogVariantsAgree(label, product)
    && dogCountAgrees(`${input.count ?? ''} ${input.productName ?? ''}`, product)
    && dogNameScore(label, product)
  ));
  if (candidates.length === 1) return candidates[0];
  return null;
}

export function dogProductByBarcode(barcode: string): DogProduct | null {
  const digits = barcode.replace(/\D/g, '');
  if (digits.length < 8) return null;
  const direct = catalog().productsByBarcode.get(digits);
  if (direct) return direct;
  if (digits.length === 13 && digits.startsWith('0')) return catalog().productsByBarcode.get(digits.slice(1)) ?? null;
  if (digits.length === 12) return catalog().productsByBarcode.get(`0${digits}`) ?? null;
  return null;
}

export function dogProductBarcodeCount(product: DogProduct, barcode: string): number | null {
  const counts = product.barcodeCountNumbers;
  if (!counts) return null;
  const digits = barcode.replace(/\D/g, '');
  if (counts[digits] != null) return counts[digits];
  if (digits.length === 13 && digits.startsWith('0') && counts[digits.slice(1)] != null) return counts[digits.slice(1)];
  if (digits.length === 12 && counts[`0${digits}`] != null) return counts[`0${digits}`];
  for (const [key, value] of Object.entries(counts)) {
    if (key.replace(/\D/g, '') === digits) return value;
  }
  return null;
}

export function resetDogCatalogBind(): void {
  bound = null;
  loading = null;
}

export async function loadDogCatalog(): Promise<void> {
  if (!loading) {
    loading = fetch('/api/dog/catalog', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('Dog catalog could not be loaded.');
        bindDogCatalog(await response.json() as DogCatalogPayload);
      })
      .finally(() => {
        loading = null;
      });
  }
  await loading;
}
