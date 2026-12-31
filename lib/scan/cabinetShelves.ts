import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import { VERDICT_LABELS } from '@/lib/clean-picks/verdictLabels';
import type { RatingRecord } from '@/lib/ratingRecord';
import { displayCategoryForRecord, type PreviouslyScannedItem } from '@/lib/scan-preview/previewClient';
import { searchCardTitle } from '@/lib/scan-preview/searchDisplay';
import { canonicalGradeTitle } from '@/lib/scan/brandNames';
import { stripLeadingBrand } from '@/lib/scan/displayName';
import { CABINET_CONTAINER_OVERRIDES } from '@/lib/scan/cabinetContainerOverrides';

export { hydrateStarredScans } from '@/lib/scan-preview/previewClient';

export const MY_SCANS_LABEL = 'My Scans';

export type ContainerShape =
  | 'spray'
  | 'dropper'
  | 'liquid'
  | 'liquid-pink'
  | 'liquid-amber'
  | 'liquid-green'
  | 'pellet-tube'
  | 'tub'
  | 'tube'
  | 'box'
  | 'blister'
  | 'jar'
  | 'pouch'
  | 'bottle';

export type CabinetContainerKind = ContainerShape;

export type CabinetShelfItem =
  | { kind: 'product'; record: RatingRecord }
  | { kind: 'scan'; scan: PreviouslyScannedItem };

export type CabinetShelf = {
  id: string;
  label: string;
  items: CabinetShelfItem[];
};

const BRAND_BANDS: Record<string, string> = {
  tylenol: '#b91c1c',
  advil: '#1d4ed8',
  allegra: '#6d28d9',
  zyrtec: '#15803d',
  claritin: '#1d4ed8',
  benadryl: '#be185d',
  '365': '#2d4a3e',
  '365 whole foods market': '#2d4a3e',
  thorne: '#a16207',
  'herb pharm': '#166534',
  genexa: '#0f766e',
  maryruth: '#7e2250',
  maryruths: '#7e2250',
  'nature made': '#1d4e89',
  now: '#c2410c',
  'now foods': '#c2410c',
  'gaia herbs': '#2f5d3a',
  'nordic naturals': '#0369a1',
  'pure encapsulations': '#334155',
  'garden of life': '#3f6212',
  megafood: '#9a3412',
  zarbee: '#b45309',
  zarbees: '#b45309',
  boiron: '#1d4ed8',
  hyland: '#1e40af',
  hylands: '#1e40af',
  major: '#b91c1c',
  kirkland: '#991b1b',
  equate: '#1e40af',
  'up and up': '#b91c1c',
  'a health': '#0f766e',
  ahealth: '#0f766e',
  afrin: '#0369a1',
  alavert: '#0284c7',
  mucinex: '#1d4ed8',
  pepto: '#be185d',
  'pepto bismol': '#be185d',
  tums: '#047857',
  culturelle: '#1d4ed8',
  sudafed: '#b91c1c',
  motrin: '#c2410c',
  excedrin: '#15803d',
  bayer: '#b91c1c',
  robitussin: '#b91c1c',
  coricidin: '#b91c1c',
  aleve: '#1e3a8a',
  pepcid: '#0369a1',
  prilosec: '#6d28d9',
  nexium: '#6d28d9',
  imodium: '#15803d',
  dulcolax: '#15803d',
  'gas x': '#15803d',
  miralax: '#6d28d9',
  dramamine: '#1d4ed8',
  phillips: '#1e3a8a',
  bach: '#92400e',
  rescue: '#92400e',
  healtha2z: '#0369a1',
  'health a2z': '#0369a1',
  'professional formulas': '#1e3a8a',
  'natures way': '#166534',
  solaray: '#166534',
  'oregons wild harvest': '#166534',
  wishgarden: '#166534',
  'traditional medicinals': '#166534',
  sambucol: '#6d28d9',
  'beekeepers naturals': '#b45309',
  align: '#0369a1',
  metamucil: '#c2410c',
  benefiber: '#1d4ed8',
  vicks: '#15803d',
  nyquil: '#15803d',
  dayquil: '#c2410c',
  zzzquil: '#6d28d9',
  'alka seltzer': '#1d4ed8',
};

export const APOTHECARY_BANDS = [
  '#3f6212',
  '#334155',
  '#9a3412',
  '#6b2144',
  '#0f766e',
  '#4d5e3c',
  '#a16207',
  '#7f1d1d',
] as const;

const BAND_KEYS = Object.keys(BRAND_BANDS).sort((a, b) => b.length - a.length);

export function normalizeCabinetBrand(brand: string): string {
  return brand
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function brandBandColor(brand: string): string {
  const normalized = normalizeCabinetBrand(brand);
  if (!normalized) return APOTHECARY_BANDS[0];
  if (BRAND_BANDS[normalized]) return BRAND_BANDS[normalized];
  const key = BAND_KEYS.find((candidate) => (
    normalized === candidate || normalized.startsWith(`${candidate} `)
  ));
  if (key) return BRAND_BANDS[key];
  let hash = 0;
  for (const char of normalized) hash = (Math.imul(hash, 33) + char.charCodeAt(0)) >>> 0;
  return APOTHECARY_BANDS[hash % APOTHECARY_BANDS.length];
}

const LABEL_COLOR_ENTRIES: Array<[string, string]> = [
  ['whole foods', '#00674b'],
  ['nordic naturals', '#004b93'],
  ['pure encapsulations', '#004b93'],
  ['garden of life', '#166534'],
  ['nature made', '#b45309'],
  ['natures way', '#166534'],
  ['herb pharm', '#166534'],
  ['up and up', '#b91c1c'],
  ['a health', '#0f5c8e'],
  ['now foods', '#b45309'],
  ['smartypants', '#b45309'],
  ['smarty pants', '#b45309'],
  ['wishgarden', '#166534'],
  ['wish garden', '#166534'],
  ['emergen c', '#b45309'],
  ['maryruth', '#6d28d9'],
  ['mary ruth', '#6d28d9'],
  ['cellcore', '#166534'],
  ['earthley', '#166534'],
  ['culturelle', '#004b93'],
  ['robitussin', '#b91c1c'],
  ['walgreens', '#b91c1c'],
  ['benadryl', '#1d4ed8'],
  ['claritin', '#1d4ed8'],
  ['excedrin', '#b91c1c'],
  ['kirkland', '#b91c1c'],
  ['sudafed', '#b91c1c'],
  ['prilosec', '#6d28d9'],
  ['solaray', '#166534'],
  ['zarbees', '#b45309'],
  ['hylands', '#b45309'],
  ['airborne', '#b45309'],
  ['phillips', '#003da5'],
  ['tylenol', '#b91c1c'],
  ['allegra', '#6d28d9'],
  ['mucinex', '#004b93'],
  ['miralax', '#6d28d9'],
  ['genexa', '#166534'],
  ['nyquil', '#166534'],
  ['solgar', '#b45309'],
  ['zicam', '#b45309'],
  ['motrin', '#b45309'],
  ['boiron', '#004b93'],
  ['equate', '#004b93'],
  ['target', '#b91c1c'],
  ['advil', '#1d4ed8'],
  ['aleve', '#1d4ed8'],
  ['bayer', '#004b93'],
  ['vicks', '#004b93'],
  ['pepcid', '#004b93'],
  ['zyrtec', '#166534'],
  ['thorne', '#166534'],
  ['afrin', '#00529b'],
  ['pepto', '#c2185b'],
  ['major', '#b91c1c'],
  ['nexium', '#6d28d9'],
  ['olly', '#6d28d9'],
  ['gaia', '#166534'],
  ['tums', '#0f766e'],
  ['now', '#b45309'],
  ['cvs', '#b91c1c'],
  ['365', '#00674b'],
];

const LABEL_FALLBACK = ['#1b4332', '#1e3a5f', '#7c2d12', '#581c87', '#991b1b', '#0f5132'] as const;

function brandColorKeyMatches(normalized: string, key: string): boolean {
  return normalized === key
    || normalized.startsWith(`${key} `)
    || normalized.endsWith(` ${key}`)
    || normalized.includes(` ${key} `);
}

export function getBrandLabelColor(brand: string): string {
  const normalized = normalizeCabinetBrand(brand);
  if (!normalized) return LABEL_FALLBACK[0];
  const match = LABEL_COLOR_ENTRIES.find(([key]) => brandColorKeyMatches(normalized, key));
  if (match) return match[1];
  let hash = 0;
  for (const char of normalized) hash = (Math.imul(hash, 33) + char.charCodeAt(0)) >>> 0;
  return LABEL_FALLBACK[hash % LABEL_FALLBACK.length];
}

export function cabinetBrandLabel(brand: string): string {
  const trimmed = brand.replace(/\s+/g, ' ').trim();
  const normalized = normalizeCabinetBrand(trimmed);
  if (!trimmed) return '';
  if (normalized === '365' || normalized.startsWith('365 ')) return '365';
  return trimmed;
}

export type ContainerShapeInput = string | {
  id?: string;
  form?: string;
  productName?: string;
  brand?: string;
  photoShape?: ContainerShape | null;
} | undefined;

function containerNorm(value: string | undefined): string {
  return (value ?? '')
    .toLowerCase()
    .replace(/(\d)\.(\d)/g, '$1#$2')
    .replace(/[^a-z0-9+#]+/g, ' ')
    .replace(/#/g, '.')
    .replace(/\s+/g, ' ')
    .trim();
}

function readContainerFields(input: ContainerShapeInput): { form: string; name: string; brand: string; text: string } {
  if (typeof input === 'string' || !input) {
    const text = containerNorm(typeof input === 'string' ? input : '');
    return { form: '', name: text, brand: '', text };
  }
  const form = containerNorm(input.form);
  const brand = containerNorm(input.brand);
  const name = containerNorm(`${input.brand ?? ''} ${input.productName ?? ''}`);
  const text = containerNorm(`${input.brand ?? ''} ${input.productName ?? ''} ${input.form ?? ''}`);
  return { form, name, brand, text };
}

function mentions(text: string, phrase: string): boolean {
  return new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(text);
}

const BOTTLED_LINES = [
  'tums', 'metamucil', 'solaray', 'planetary herbals', 'culturelle', 'nature s way',
  'nature made', 'nature s truth', 'solgar', 'garden of life', 'nordic naturals', 'jarrow',
  'thorne', 'doctor s best', 'life extension', 'sports research', 'megafood', 'new chapter',
  'gaia herbs', 'herb pharm', 'sundown', 'nature s answer', 'irwin naturals', 'emerald labs',
  'vital proteins', 'barlean s', 'barleans', 'mason natural', '21st century', 'kyolic', 'flora',
  'renew life', 'neocell', 'cymbiotika', 'professional formulas', 'healtha2z', 'health a2z',
  'a+health', 'amazon basics', 'kirkland', 'equate', 'basic care', 'good sense', 'goodsense',
  '365',
];

function isBottledLine(brand: string, name: string): boolean {
  if (brand === 'now' || brand.startsWith('now ') || name.startsWith('now ')) return true;
  if (brand === 'flora' || brand.startsWith('flora ') || name.startsWith('flora ')) return true;
  return BOTTLED_LINES.some((phrase) => mentions(brand, phrase) || mentions(name, phrase));
}

const ORAL_GEL = String.raw`soft[\s-]?gels?|gel[\s-]?caps?|liqui[\s-]?gels?|liquid[\s-]?gels?|liqui[\s-]?caps?`;
const ORAL_SOLID = String.raw`${ORAL_GEL}|capsules?|tablets?|caplets?|pills?`;

function hasOralSolid(text: string): boolean {
  return new RegExp(`\\b(?:${ORAL_SOLID})\\b`, 'i').test(text);
}

function hasOralGel(text: string): boolean {
  return new RegExp(`\\b(?:${ORAL_GEL})\\b`, 'i').test(text);
}

function packCount(text: string): number | null {
  const match = text.match(new RegExp(`\\b(\\d[\\d,]*)\\s*(?:ct|count|caplets?|tablets?|capsules?|${ORAL_GEL}|chewables?|lozenges?|gummies)\\b`, 'i'));
  if (!match) return null;
  const count = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(count) ? count : null;
}

function volumeOunces(text: string): number | null {
  const ounces = text.match(/\b(\d+(?:\.\d+)?)\s*(?:fl\s*)?oz\b/);
  if (ounces) return Number(ounces[1]);
  const ml = text.match(/\b(\d+(?:\.\d+)?)\s*ml\b/);
  if (ml) return Number(ml[1]) / 29.5735;
  return null;
}

function isNamedSyrup(text: string): boolean {
  return /\b(?:nyquil|dayquil|robitussin|pepto|phillips|elderberry syrup|cough syrup)\b/.test(text)
    || /\bmilk of magnesia\b/.test(text);
}

function isSmallDropper(text: string): boolean {
  if (/\b(?:tinctures?|herbal extracts?|liquid drops?|droppers?)\b/.test(text)) return true;
  const ounces = volumeOunces(text);
  if (ounces == null || ounces < 0.3 || ounces > 2.05) return false;
  return !isNamedSyrup(text);
}

function isKnownBlisterOtc(brand: string, name: string): boolean {
  const text = `${brand} ${name}`;
  if (/\bsudafed\b/.test(text)) return true;
  if (/\b(?:dayquil|nyquil)\b/.test(text) && (hasOralGel(text) || /\bcapsules?\b/.test(text))) {
    return true;
  }
  if (/\balka seltzer\b/.test(text)) return true;
  if (/\b(?:imodium|allegra|claritin|zyrtec|benadryl|dulcolax|mucinex|pepcid|excedrin)\b/.test(text)) return true;
  if (/\badvil\b/.test(text) && /\bdual action\b/.test(text)) return true;
  if (/\b(?:odts?|orally disintegrating|meltaways?|dissolve tablets?|dissolving tablets?)\b/.test(text)) return true;
  return false;
}

function chewShape(brand: string, name: string): ContainerShape {
  const text = `${brand} ${name}`;
  if (/\bpepto\b/.test(text) && /\b(?:kids?|chew)/.test(text)) return 'blister';
  if (isBottledLine(brand, name) || isSupplement(brand, name)) return 'bottle';
  const count = packCount(name);
  if (count != null && count >= 60) return 'bottle';
  return 'blister';
}

const SUPPLEMENT_BRANDS = [
  'naturewise', 'nature wise', 'nutricost', 'nature s bounty', 'natures bounty',
  'spring valley', 'springvalley', 'prevagen', 'megared', 'mega red', 'schiff', 'neuriva',
  'rainbow light', 'one a day', 'flintstones', 'airborne', 'centrum', 'vitafusion',
  'olly', 'smarty pants', 'smartypants', 'ritual', 'hum nutrition', 'garden of life',
];

function isSupplement(brand: string, name: string): boolean {
  if (isKnownBlisterOtc(brand, name)) return false;
  const text = `${brand} ${name}`;
  if (SUPPLEMENT_BRANDS.some((phrase) => mentions(text, phrase) || text.startsWith(phrase))) return true;
  return /\b(?:vitamins?|multivitamins?|probiotics?|supplements?|omega|coq10|coq 10|collagen)\b/.test(text);
}

function isOtcDrug(brand: string, name: string): boolean {
  if (isKnownBlisterOtc(brand, name)) return true;
  const text = `${brand} ${name}`;
  return /\b(?:acetaminophen|ibuprofen|naproxen|aspirin|loratadine|cetirizine|fexofenadine|diphenhydramine|doxylamine|guaifenesin|dextromethorphan|phenylephrine|pseudoephedrine|loperamide|famotidine|omeprazole|esomeprazole|levocetirizine|bisacodyl|docusate|meclizine|dimenhydrinate|chlorpheniramine|nicotine)\b/.test(text)
    || /\b(?:tylenol|advil|motrin|aleve|sudafed|mucinex|benadryl|claritin|zyrtec|allegra|pepcid|prilosec|nexium|imodium|excedrin|alka seltzer|dramamine|nyquil|dayquil|theraflu|dulcolax|pepto)\b/.test(text);
}

function oralSolid(brand: string, name: string): ContainerShape {
  const count = packCount(name);
  if (count != null && count >= 60) return 'bottle';
  const known = isKnownBlisterOtc(brand, name);
  if (isSupplement(brand, name) && !known) return 'bottle';
  if (isBottledLine(brand, name) && !known) return 'bottle';
  if (known) return 'blister';
  if (count != null && count <= 48 && isOtcDrug(brand, name)) return 'blister';
  return 'bottle';
}

function retailRule(brand: string, name: string): ContainerShape | null {
  const text = `${brand} ${name}`;
  if (/\bbach\b/.test(text) && /\bpastilles?\b/.test(text)) return 'box';
  if (/\bbach\b/.test(text) && (/\brescue pearls?\b/.test(text) || /\bsleep (?:liquid )?melts?\b/.test(text))) return 'blister';
  if (/\bboiron\b/.test(text) && /\bcamilia\b/.test(text)) return 'box';
  if (/\bboiron\b/.test(text) && /\bcoldcalm\b/.test(text) && /\b(?:baby|kids?)\b/.test(text)) return 'box';
  if (/\bboiron\b/.test(text) && /\bsleepcalm\b/.test(text) && /\bkids?\b/.test(text)) return 'box';
  return null;
}

function liquidColor(text: string): ContainerShape {
  if (/\bpepto\b/.test(text) || /\bbismuth subsalicylate\b/.test(text)) return 'liquid-pink';
  if (/\bphillips\b/.test(text) || /\bmilk of magnesia\b/.test(text) || /\bmagnesium hydroxide\b/.test(text)) {
    return 'liquid';
  }
  if (/\bdayquil\b/.test(text) && !/\bnyquil\b/.test(text)) return 'liquid-amber';
  const nightFlu = /\b(?:nighttime|nite)\b/.test(text) && /\b(?:cold|flu)\b/.test(text);
  const vicksLiquid = /\bvicks\b/.test(text) && !/\b(?:sinex|vaporub|vapo rub)\b/.test(text);
  if (/\bnyquil\b/.test(text) || nightFlu || vicksLiquid || /\bchlorophyll\b/.test(text) || /\bmint green\b/.test(text)) {
    return 'liquid-green';
  }
  return 'liquid-amber';
}

function isOralLiquid(text: string): boolean {
  return /\b(?:liquids?|suspensions?|syrups?|elixirs?|oral solutions?|tonics?|oils?)\b/.test(text)
    || /\bmilk of magnesia\b/.test(text)
    || /\bmagnesium hydroxide\b/.test(text);
}

function isPacket(text: string): boolean {
  return /\b(?:packets?|sachets?)\b/.test(text);
}

function isPouch(text: string): boolean {
  if (isPacket(text)) return false;
  return /\b(?:pouches|pouch|bags?|jerky|training treats?)\b/.test(text);
}

function shapeFromForm(form: string, name: string, brand: string): ContainerShape | null {
  const text = `${brand} ${name}`;
  if (isPouch(`${form} ${text}`)) return 'pouch';
  if (/\b(?:sprays?|mists?|nasal|throat)\b/.test(form)) return 'spray';
  if (/\bvapo ?rub\b/.test(form) || /\bvapo ?rub\b/.test(text)) return 'tube';
  if (/\b(?:pellets?|globules?)\b/.test(form)) return 'pellet-tube';
  if (/\b(?:gummies|gummy)\b/.test(form)) return 'jar';
  if (/\b(?:packets?|sachets?|strips?|effervescent|teas?|patches?|gums?|wafers?|suppositories|chocolates?|boxes?)\b/.test(form)) {
    return 'box';
  }
  if (/\b(?:powders?|drink mix|collagen)\b/.test(form)) return 'tub';
  if (/\b(?:creams?|ointments?|balms?|lotions?|pastes?|salves?|toothpastes?)\b/.test(form) || form === 'gel' || form === 'topical gel') {
    return 'tube';
  }
  if (/\b(?:cough drops?|lozenges?|chewables?|rapid melts?|meltaways?|orally disintegrating|odts?|blisters?)\b/.test(form)) {
    if (isSmallDropper(text) && /\bcough drops?\b/.test(form)) return 'dropper';
    return chewShape(brand, name);
  }
  if (/\b(?:eye drops?|ear drops?|liquid drops?|drops?|tinctures?|droppers?|essential oils?)\b/.test(form)) return 'dropper';
  if (hasOralSolid(form)) {
    return oralSolid(brand, name);
  }
  if (isOralLiquid(form) || form === 'oil') {
    if (/\bessential oils?\b/.test(text) || isSmallDropper(`${form} ${text}`)) return 'dropper';
    return liquidColor(text);
  }
  if (/\bboiron\b/.test(text) && !/\b(?:creams?|gels?|ointments?|syrups?|liquids?|meltaways?|sprays?)\b/.test(`${form} ${text}`)) {
    return 'pellet-tube';
  }
  return null;
}

function shapeFromText(brand: string, name: string, text: string): ContainerShape {
  if (isPouch(text)) return 'pouch';
  if (/\b(?:nasal sprays?|nasal mists?|saline mists?|saline sprays?|throat sprays?|sprays?|mists?)\b/.test(text)) return 'spray';
  if (/\bvapo ?rub\b/.test(text)) return 'tube';
  if (/\bboiron\b/.test(text) && !/\b(?:creams?|gels?|ointments?|syrups?|liquids?|meltaways?|sprays?)\b/.test(text)) {
    return 'pellet-tube';
  }
  const topicalOrLiquid = !hasOralSolid(text) && /\b(?:creams?|ointments?|gels?|balms?|lotions?|pastes?|salves?|liquids?|syrups?|sprays?)\b/.test(text);
  if (!topicalOrLiquid && /\b(?:pellets?|globules?)\b/.test(text)) return 'pellet-tube';
  if (isSmallDropper(text) && !hasOralSolid(text) && !/\b(?:creams?|sprays?|gummies|gummy)\b/.test(text)) {
    return 'dropper';
  }
  const gummy = /\b(?:gummies|gummy)\b/.test(text);
  if (!gummy && /\b(?:chewables?|lozenges?|cough drops?|rapid melts?|meltaways?|orally disintegrating|\bodt\b|blisters?)\b/.test(text)) {
    return chewShape(brand, name);
  }
  if (/\bpepto\b/.test(text) && /\bkids?\b/.test(text)) return 'blister';
  if (/\b(?:packets?|sachets?|strips?|effervescent)\b/.test(text)) return 'box';
  if (/\b(?:eye drops?|ear drops?|liquid drops?|drops?|tinctures?|droppers?|essential oils?)\b/.test(text) && !/\bcough drops?\b/.test(text)) {
    return 'dropper';
  }
  if (hasOralSolid(text)) {
    return oralSolid(brand, name);
  }
  if (/\b(?:powders?|drink mix|collagen|electrolyte powders?)\b/.test(text)) return 'tub';
  if (/\b(?:creams?|ointments?|gels?|balms?|lotions?|pastes?|salves?|toothpastes?)\b/.test(text)) return 'tube';
  if (!/\b(?:liquids?|syrups?)\b/.test(text) && /\b(?:patches?|gums?|teas?|packets?|pouches?|chocolates?|wafers?|suppositories|boxes?)\b/.test(text)) {
    return 'box';
  }
  if (gummy) return 'jar';
  if (isOralLiquid(text)) {
    if ((/\bessential oils?\b/.test(text) || isSmallDropper(text)) && !isNamedSyrup(text)) return 'dropper';
    return liquidColor(text);
  }
  return 'bottle';
}

/** Form decides the container. A verified id or retail rule wins first. */
export function containerShape(input: ContainerShapeInput): ContainerShape {
  if (input && typeof input !== 'string' && input.id) {
    const override = CABINET_CONTAINER_OVERRIDES[input.id];
    if (override) return override;
  }
  const fields = readContainerFields(input);
  const photoShape = input && typeof input !== 'string' ? input.photoShape : null;
  if (!fields.text) return photoShape || 'bottle';
  if (isPouch(fields.text) || isPouch(fields.form)) return 'pouch';
  const retail = retailRule(fields.brand, fields.name);
  if (retail) return retail;
  if (fields.form) {
    const fromForm = shapeFromForm(fields.form, fields.name, fields.brand);
    if (fromForm) return fromForm;
  }
  const named = shapeFromText(fields.brand, fields.name, fields.text);
  if (photoShape && named === 'bottle' && !/\b(?:bottles?|capsules?|tablets?|softgels?)\b/.test(fields.text)) {
    return photoShape;
  }
  return named;
}

const LABEL_FILLER = /\b(?:original|extra strength|maximum strength|daily|dye[-\s]?free|fast[-\s]?acting)\b/gi;

function escapeLabel(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function dropTrailingIngredientStrength(title: string): string {
  const match = title.match(/^(.*?)\s+([A-Za-z][A-Za-z'-]*(?:\s+HCl|\s+Hydrochloride)?\s+\d+(?:\.\d+)?\s*mg)$/i);
  const before = match?.[1]?.trim() ?? '';
  return before || title;
}

export function cabinetLabelParts(input: { productName: string; brand: string; form?: string }): { title: string; footer: string } {
  const footer = cabinetLabelFooter(input.form, input.productName);
  let title = cabinetProductTitle({
    productName: input.productName,
    brand: input.brand,
    form: input.form,
  });
  title = title.replace(/\s*\([^)]*(?:\d|oz|fl|ml|mg|mcg|ct|count)[^)]*\)/gi, ' ');
  title = title.replace(new RegExp(`,?\\s*\\b\\d[\\d,]*\\s*(?:ct|count|capsules?|tablets?|${ORAL_GEL}|gummies|caplets?|chewables?)\\b`, 'gi'), ' ');
  title = title.replace(new RegExp(`\\b(?:${ORAL_GEL})\\b`, 'gi'), ' ');
  title = title.replace(LABEL_FILLER, ' ');
  title = title.replace(/\s+/g, ' ').trim().replace(/^['’\s,.\-–—/·]+/, '').replace(/[\s,.\-–—/·]+$/g, '');
  title = dropTrailingIngredientStrength(title);
  if (footer) {
    title = title.replace(new RegExp(`\\s+${escapeLabel(footer)}$`, 'i'), '').trim();
  }
  title = title.replace(/\s+/g, ' ').trim();
  return { title: title || cabinetProductTitle(input), footer };
}

export function cabinetTitleFontSize(title: string, narrow: boolean): string {
  const maxWord = title.split(/\s+/).reduce((longest, word) => Math.max(longest, word.length), 0);
  if (narrow) return maxWord >= 7 ? '6.5px' : '7px';
  return maxWord >= 9 ? '7px' : '8px';
}

export function cabinetBrandFontSize(brand: string, narrow: boolean): string {
  const length = brand.replace(/\s+/g, '').length;
  if (narrow) {
    if (length <= 6) return '9.5px';
    if (length <= 8) return '8.5px';
    if (length <= 10) return '7.5px';
    return '6.5px';
  }
  if (length <= 6) return '10.5px';
  if (length <= 10) return '9px';
  return '7.5px';
}

const REMEDY_SKIP = new Set([
  'homeopathic', 'pellet', 'pellets', 'globule', 'globules', 'meltaway', 'meltaways',
  'single', 'medicine', 'medicines', 'remedy', 'quick', 'dissolve',
]);
const SPECIES_WORDS = new Set(['montana', 'officinalis', 'vulgaris', 'recutita']);
const SHORT_REMEDY: Record<string, string> = { oscillococcinum: 'Oscillo' };

export function pelletRemedyName(productName: string, brand: string): string {
  const brandWords = new Set(brand.toLowerCase().split(/[^a-z0-9+]+/).filter(Boolean));
  const text = productName.toLowerCase()
    .replace(/\b\d+\s*(?:x|c|ck|ch)\b/g, ' ')
    .replace(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|ct|count|oz|ml|g)\b/g, ' ')
    .replace(/[^a-z0-9+]+/g, ' ');
  const words = text.split(/\s+/).filter((word) => {
    if (!word || brandWords.has(word) || REMEDY_SKIP.has(word) || SPECIES_WORDS.has(word)) return false;
    if (/^\d/.test(word)) return false;
    return true;
  });
  if (words.length === 0) return '';
  const short = SHORT_REMEDY[words[0]];
  if (short) return short;
  const second = words[1];
  const keep = second && second.length > 2 ? words.slice(0, 2) : words.slice(0, 1);
  return keep.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

export function pelletTubeLabel(input: { brand: string; productName: string }): { eyebrow: string; remedy: string } | null {
  const remedy = pelletRemedyName(input.productName, input.brand);
  const eyebrow = cabinetBrandLabel(input.brand);
  if (!remedy || !eyebrow) return null;
  return { eyebrow, remedy };
}

const DOSE_WORDS = new Set(['hcl', 'hydrochloride', 'mg', 'mcg', 'ml', 'oz', 'iu', 'ct', 'count', 'g']);
const CATEGORY_WORDS = /\b(?:allergy relief|pain relief|cold(?:\s+and|\s*&\s*)?\s*flu|digestive)\b/gi;
const MODIFIER_PATTERNS = [
  'extra strength',
  'maximum strength',
  'dye-free',
  'dye free',
  'sugar-free',
  'sugar free',
  'alcohol-free',
  'alcohol free',
  'non-drowsy',
  'non drowsy',
  'nighttime',
  'night time',
  'daytime',
  'day time',
  "children's",
  'childrens',
  'kids',
  'severe',
  'ultra',
  'cherry',
  'berry',
  'mint',
  'honey',
  'pm',
];

export type ShelfLabelInput = { brand: string; productName: string; form?: string };
export type ShelfLabel = { brand: string; subtitle: string | null };

type ShelfProfile = {
  core: string;
  modifier: string;
  form: string;
  count: string;
};

function titleCaseWords(value: string): string {
  return value.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function shelfProfile(item: ShelfLabelInput): ShelfProfile {
  let text = cabinetProductTitle({ productName: item.productName, brand: item.brand, form: item.form });
  text = `${text} ${item.productName}`;
  const found: string[] = [];
  let rest = text;
  for (const pattern of MODIFIER_PATTERNS) {
    const flags = new RegExp(`\\b${pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (flags.test(rest)) {
      found.push(titleCaseWords(pattern.replace(/\s+/g, ' ')));
      rest = rest.replace(new RegExp(`\\b${pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'ig'), ' ');
    }
  }
  rest = rest.replace(CATEGORY_WORDS, ' ');
  rest = rest.replace(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|ml|g|oz|iu)\b/gi, ' ');
  rest = rest.replace(new RegExp(`,?\\s*\\b\\d[\\d,]*\\s*(?:ct|count|capsules?|tablets?|${ORAL_GEL}|gummies|caplets?|chewables?)\\b`, 'gi'), ' ');
  rest = rest.replace(new RegExp(`\\b(?:${ORAL_GEL})\\b`, 'gi'), ' ');
  const core = rest.split(/\s+/).map((word) => word.replace(/^['’.,]+|['’.,]+$/g, '')).find((word) => {
    const key = word.toLowerCase();
    return Boolean(key) && !DOSE_WORDS.has(key) && !/^\d+$/.test(key);
  }) ?? '';
  const count = item.productName.match(new RegExp(`\\b(\\d[\\d,]*)\\s*(?:ct|count|capsules?|tablets?|${ORAL_GEL}|gummies|caplets?)\\b`, 'i'));
  return {
    core,
    modifier: found[0] ?? '',
    form: cabinetLabelFooter(item.form, item.productName),
    count: count ? `${count[1].replace(/,/g, '')} ct` : '',
  };
}

function profileLabel(profile: ShelfProfile, pool: ShelfProfile[]): string {
  const cores = new Set(pool.map((item) => item.core.toLowerCase()).filter(Boolean));
  const sameCore = pool.filter((item) => item.core.toLowerCase() === profile.core.toLowerCase());
  if (profile.core && cores.size > 1 && sameCore.length === 1) return profile.core;
  const group = sameCore.length > 1 ? sameCore : pool;
  const modifierVaries = new Set(group.map((item) => item.modifier.toLowerCase())).size > 1;
  const formVaries = new Set(group.map((item) => item.form.toLowerCase())).size > 1;
  const pieces: string[] = [];
  if (modifierVaries && profile.modifier) pieces.push(profile.modifier);
  if ((pieces.length === 0 || (modifierVaries && formVaries && !profile.modifier)) && formVaries && profile.form) {
    pieces.push(profile.form);
  }
  if (pieces.length === 0 && formVaries && profile.form) pieces.push(profile.form);
  let label = pieces.join(' ');
  const rendered = group.map((item) => {
    const bits: string[] = [];
    if (modifierVaries && item.modifier) bits.push(item.modifier);
    if ((bits.length === 0) && formVaries && item.form) bits.push(item.form);
    return bits.join(' ');
  });
  const collisions = rendered.filter((item) => item.toLowerCase() === label.toLowerCase()).length;
  if ((collisions > 1 || !label) && profile.count) return profile.count;
  return label || profile.core || profile.form || profile.count;
}

const PRODUCT_LINES: Array<[string, string]> = [
  ['mucus dm', 'Mucus DM'],
  ['formula 44', 'Formula 44'],
  ['liqui-gels', 'Liqui-Gels'],
  ['liqui gels', 'Liqui-Gels'],
  ['liquid gels', 'Liqui-Gels'],
  ['rapid release', 'Rapid Release'],
  ['vapo rub', 'VapoRub'],
  ['vaporub', 'VapoRub'],
  ['zzzquil', 'ZzzQuil'],
  ['nyquil', 'NyQuil'],
  ['dayquil', 'DayQuil'],
  ['sinex', 'Sinex'],
];

const NAMED_VARIANTS: Array<[string, string]> = [
  ['extra strength', 'Extra Strength'],
  ['maximum strength', 'Maximum Strength'],
  ['dye-free', 'Dye-Free'],
  ['dye free', 'Dye-Free'],
  ['sugar-free', 'Sugar-Free'],
  ['sugar free', 'Sugar-Free'],
  ['alcohol-free', 'Alcohol-Free'],
  ['alcohol free', 'Alcohol-Free'],
  ['non-drowsy', 'Non-Drowsy'],
  ['non drowsy', 'Non-Drowsy'],
  ["children's", "Children's"],
  ['childrens', "Children's"],
  ['kids', 'Kids'],
  ['severe', 'Severe'],
  ['ultra', 'Ultra'],
  ['original', 'Original'],
  ['pm', 'PM'],
];

const LONE_QUALIFIERS = new Set([
  'Severe', 'PM', 'Kids', "Children's", 'Extra Strength', 'Maximum Strength', 'Ultra', 'Original', 'Non-Drowsy',
]);

const KNOWN_ACTIVES: Array<[string, string]> = [
  ['diphenhydramine', 'Diphenhydramine'],
  ['acetaminophen', 'Acetaminophen'],
  ['ibuprofen', 'Ibuprofen'],
  ['cetirizine', 'Cetirizine'],
  ['fexofenadine', 'Fexofenadine'],
  ['loratadine', 'Loratadine'],
  ['naproxen', 'Naproxen'],
  ['vitamin d3', 'Vitamin D3'],
  ['vitamin d', 'Vitamin D'],
  ['fish oil', 'Fish Oil'],
  ['melatonin', 'Melatonin'],
  ['magnesium', 'Magnesium'],
  ['electrolytes', 'Electrolytes'],
  ['electrolyte', 'Electrolytes'],
  ['simethicone', 'Simethicone'],
  ['famotidine', 'Famotidine'],
  ['omeprazole', 'Omeprazole'],
  ['guaifenesin', 'Guaifenesin'],
  ['dextromethorphan', 'Dextromethorphan'],
  ['phenylephrine', 'Phenylephrine'],
  ['bismuth', 'Bismuth'],
  ['calcium', 'Calcium'],
  ['aspirin', 'Aspirin'],
  ['zinc', 'Zinc'],
];

type ProductFace = {
  line: string;
  variant: string;
  form: string;
  strength: string;
};

function matchesPhrase(text: string, phrase: string): boolean {
  return new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text);
}

const LONE_TITLE_WORDS = new Set([
  'vitamin', 'kids', 'organic', 'women', 'men', 'super', 'high', 'dual', 'ultra', 'advanced',
  'formula', 'extra', 'be', 'hr', 'at', 'original', 'maximum', 'daily', 'plus',
]);
const TITLE_FORM_NOISE = /^(?:tablets?|capsules?|caplets?|softgels?|gelcaps?|liquigels?|liqui-gels?|liquicaps?|chewables?|lozenges?|gummies|gummy|syrups?|powders?|creams?|pellets?|ointments?|sprays?|mists?|gels?)$/i;

function foldLabel(value: string): string {
  return value.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9+]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function sliceFoldedPrefix(name: string, brandFold: string): string {
  let folded = '';
  let index = 0;
  while (index < name.length && folded.length < brandFold.length) {
    const lower = name[index].toLowerCase();
    if (lower === "'" || lower === '’') {
      index += 1;
      continue;
    }
    if (/[a-z0-9+]/.test(lower)) folded += lower;
    else if (folded.length && !folded.endsWith(' ')) folded += ' ';
    index += 1;
  }
  while (index < name.length && /[\s\-–—/·,'’"]/.test(name[index])) index += 1;
  return name.slice(index).replace(/^[\s'’"]+/, '').trim();
}

function readableRemainder(value: string): boolean {
  return value.replace(/[^0-9A-Za-z]/g, '').length >= 2;
}

function stripBrandPrefix(name: string, brand: string): string {
  const trimmed = name.trim();
  const leading = stripLeadingBrand(trimmed, brand);
  if (leading !== trimmed) return leading;
  const brandFold = foldLabel(brand);
  if (!brandFold) return trimmed;
  if (foldLabel(trimmed).startsWith(brandFold)) {
    const sliced = sliceFoldedPrefix(trimmed, brandFold);
    return readableRemainder(sliced) ? sliced : trimmed;
  }
  const pattern = brandFold.split(' ').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^A-Za-z0-9+]+');
  const replaced = trimmed.replace(new RegExp(pattern, 'i'), ' ').replace(/^[\s'’"]+/, '').replace(/\s+/g, ' ').trim();
  return readableRemainder(replaced) ? replaced : trimmed;
}

function presentTitleToken(raw: string): string {
  if (/^(?:[A-Za-z]-){2,}[A-Za-z]$/.test(raw) || /^[A-Za-z]{1,4}-\d{1,3}$/.test(raw)) return raw;
  if (/^coq-?10$/i.test(raw)) return /-/.test(raw) ? 'CoQ-10' : 'CoQ10';
  if (/^5-htp$/i.test(raw)) return '5-HTP';
  if (/^omega-3$/i.test(raw)) return 'Omega-3';
  if (/^[ld]-[a-z]/i.test(raw)) {
    const [prefix, rest] = raw.split('-');
    return `${prefix.toUpperCase()}-${rest.charAt(0).toUpperCase()}${rest.slice(1).toLowerCase()}`;
  }
  if (/^(?:pe|dm|pm|am|er|xr|sr|cr|dr|hbp|at|xl|max|otc)$/i.test(raw)) return raw.toUpperCase();
  if (/^hr$/i.test(raw)) return 'HR';
  if (/^d3$/i.test(raw)) return 'D3';
  if (/^b12$/i.test(raw)) return 'B12';
  if (/^st\.?$/i.test(raw)) return 'St.';
  if (!/[a-z]/i.test(raw)) return raw;
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function cleanShelfTitle(item: ShelfLabelInput): string {
  let name = stripBrandPrefix(item.productName.replace(/\s+/g, ' ').trim(), item.brand).replace(/^[\s'’"]+/, '');
  name = name.replace(/\bNDC\b\s*[\d-]+/gi, ' ');
  const sizeParen = /\s*\([^)]*(?:\d|oz|fl|ml|mg|mcg|iu|ct|count|ndc|fp)[^)]*\)/gi;
  for (let pass = 0; pass < 3; pass += 1) {
    const next = name.replace(sizeParen, ' ');
    if (next === name) break;
    name = next;
  }
  name = name.replace(/\s*\)+\s*$/g, '');
  name = name.replace(/,?\s*\b\d[\d,]*(?:\.\d+)?\s*(?:fl\.?\s*)?oz\.?\b/gi, ' ');
  name = name.replace(new RegExp(`,?\\s*\\b\\d[\\d,]*(?:\\.\\d+)?\\s*(?:fl\\.?\\s*)?(?:oz|ml|mg|mcg|µg|iu|g|ct|count|capsules?|tablets?|${ORAL_GEL}|caplets?|chewables?|lozenges?|gummies)\\b`, 'gi'), ' ');
  name = name.replace(new RegExp(`\\b(?:${ORAL_GEL})\\b`, 'gi'), ' ');
  name = name.replace(/\b(?:extra strength|maximum strength|dye-free|dye free|fast-acting|fast acting|daily)\b/gi, ' ');
  name = name.replace(/\s+/g, ' ').trim().replace(/^[\s'’",.\-–—/·]+|[\s,.\-–—/·]+$/g, '');
  const tokens = name.split(/\s+/).filter(Boolean);
  const fillers = new Set(['the', 'and', 'with', 'for', 'a', 'of']);
  let words = tokens.filter((token) => !fillers.has(token.toLowerCase()));
  while (words.length > 1 && TITLE_FORM_NOISE.test(words[words.length - 1])) words = words.slice(0, -1);
  if (words.length === 1 && LONE_TITLE_WORDS.has(words[0].toLowerCase()) && tokens.length > 1) {
    words = tokens.filter((token) => !fillers.has(token.toLowerCase()));
  }
  const shown: string[] = [];
  for (const token of words) {
    const next = shown.length ? `${shown.join(' ')} ${presentTitleToken(token)}` : presentTitleToken(token);
    if (shown.length && next.length > 28) break;
    shown.push(presentTitleToken(token));
  }
  return shown.join(' ');
}

function productFace(item: ShelfLabelInput): ProductFace {
  const text = `${item.productName} ${item.form ?? ''}`.toLowerCase();
  const cleaned = cleanShelfTitle(item);
  const lineHit = PRODUCT_LINES.find(([phrase]) => matchesPhrase(text, phrase));
  const variantHit = NAMED_VARIANTS.find(([phrase, label]) => {
    if (lineHit && label.toLowerCase() === lineHit[1].toLowerCase()) return false;
    if (lineHit?.[0] === 'mucus dm' && phrase === 'dm') return false;
    return matchesPhrase(text, phrase);
  });
  const activeHit = KNOWN_ACTIVES.find(([phrase]) => matchesPhrase(text, phrase));
  const form = cabinetLabelFooter(item.form, item.productName);
  const strength = text.match(/\b(\d[\d,]*)\s*iu\b/i);
  let line = lineHit?.[1] ?? activeHit?.[1] ?? cleaned;
  if (!line) line = form;
  if (foldLabel(line) === foldLabel(item.brand) && cleaned && foldLabel(cleaned) !== foldLabel(item.brand)) line = cleaned;
  if (foldLabel(line) === foldLabel(item.brand) && form) line = form;
  if (line.toLowerCase() === 'chewable') line = 'Chewables';
  return {
    line,
    variant: variantHit && variantHit[1].toLowerCase() !== line.toLowerCase() ? variantHit[1] : '',
    form,
    strength: strength ? `${strength[1].replace(/,/g, '')} IU` : '',
  };
}

function joinType(line: string, extra: string): string {
  if (!extra || extra.toLowerCase() === line.toLowerCase()) return line;
  const words = `${line} ${extra}`.replace(/\s+/g, ' ').trim().split(' ');
  if (words.length <= 3) return `${line} · ${extra}`;
  return words.slice(0, 3).join(' ');
}

function typeFromFace(face: ProductFace, pool: ProductFace[]): string {
  const same = pool.filter((item) => item.line.toLowerCase() === face.line.toLowerCase());
  const group = same.length > 1 ? same : [face];
  if (group.length < 2) {
    if (face.variant && LONE_QUALIFIERS.has(face.variant)) return joinType(face.line, face.variant);
    return face.line;
  }
  const variantVaries = new Set(group.map((item) => item.variant.toLowerCase())).size > 1;
  const formVaries = new Set(group.map((item) => item.form.toLowerCase())).size > 1;
  const strengthVaries = new Set(group.map((item) => item.strength)).size > 1;
  if (variantVaries && face.variant) return joinType(face.line, face.variant);
  if (formVaries && face.form && face.form.toLowerCase() !== face.line.toLowerCase()) return joinType(face.line, face.form);
  if (strengthVaries && face.strength) return joinType(face.line, face.strength);
  if (face.variant && LONE_QUALIFIERS.has(face.variant)) return joinType(face.line, face.variant);
  return face.line;
}

export function cabinetShelfLabels(items: readonly ShelfLabelInput[]): ShelfLabel[] {
  const faces = items.map((item) => productFace(item));
  const keys = items.map((item) => normalizeCabinetBrand(item.brand));
  const counts = new Map<string, number>();
  for (const key of keys) {
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const groups = new Map<string, number[]>();
  keys.forEach((key, index) => {
    if (!key || (counts.get(key) ?? 0) < 2) return;
    const list = groups.get(key) ?? [];
    list.push(index);
    groups.set(key, list);
  });
  const subtitles = items.map((item, index) => {
    const key = keys[index];
    const indexes = key ? groups.get(key) : undefined;
    const pool = indexes ? indexes.map((itemIndex) => faces[itemIndex]) : [faces[index]];
    return typeFromFace(faces[index], pool) || null;
  });
  const seen = new Map<string, number[]>();
  subtitles.forEach((subtitle, index) => {
    const key = `${keys[index]}|${(subtitle ?? '').toLowerCase()}`;
    const list = seen.get(key) ?? [];
    list.push(index);
    seen.set(key, list);
  });
  for (const indexes of seen.values()) {
    if (indexes.length < 2) continue;
    const forms = new Set(indexes.map((index) => faces[index].form.toLowerCase()));
    const strengths = new Set(indexes.map((index) => faces[index].strength));
    indexes.forEach((index) => {
      const face = faces[index];
      if (forms.size > 1 && face.form && !subtitles[index]?.toLowerCase().includes(face.form.toLowerCase())) {
        subtitles[index] = joinType(subtitles[index] || face.line, face.form);
      } else if (strengths.size > 1 && face.strength && !subtitles[index]?.includes(face.strength)) {
        subtitles[index] = joinType(subtitles[index] || face.line, face.strength);
      }
    });
  }
  return items.map((item, index) => {
    const named = cabinetBrandLabel(item.brand);
    if (!named) return { brand: faces[index].line || 'Saved', subtitle: null };
    return { brand: named, subtitle: subtitles[index] };
  });
}

function cabinetLabelFooter(form: string | undefined, productName: string): string {
  const text = `${form ?? ''} ${productName}`.toLowerCase();
  if (/\bnasal mists?\b/.test(text)) return 'Nasal Mist';
  if (/\bnasal sprays?\b/.test(text)) return 'Nasal Spray';
  if (/\bthroat sprays?\b/.test(text)) return 'Throat Spray';
  if (/\bsyrups?\b/.test(text)) return 'Syrup';
  if (hasOralGel(text)) return 'Softgels';
  if (/\bcaplets?\b/.test(text)) return 'Caplets';
  if (/\bchewables?\b/.test(text)) return 'Chewables';
  if (/\blozenges?\b/.test(text)) return 'Lozenges';
  if (/\b(?:pellets?|globules?)\b/.test(text)) return 'Pellets';
  if (/\btablets?\b/.test(text)) return 'Tablets';
  if (/\bcapsules?\b/.test(text)) return 'Capsules';
  if (/\bdrops?\b/.test(text)) return 'Drops';
  if (/\bpowders?\b/.test(text)) return 'Powder';
  if (/\bointments?\b/.test(text)) return 'Ointment';
  if (/\bgels?\b/.test(text)) return 'Gel';
  if (/\bcreams?\b/.test(text)) return 'Cream';
  if (/\bsprays?\b/.test(text)) return 'Spray';
  if (/\b(?:pouches|pouch)\b/.test(text)) return 'Pouches';
  if (/\bjerky\b/.test(text)) return 'Jerky';
  if (/\btraining treats?\b/.test(text)) return 'Training treats';
  if (/\bbags?\b/.test(text)) return 'Bag';
  if (/\b(?:gummies|gummy)\b/.test(text)) return 'Gummies';
  if (/\bliquids?\b/.test(text) || /\bmilk of magnesia\b/.test(text)) return 'Liquid';
  const ounces = productName.match(/\b(\d+(?:\.\d+)?\s*(?:fl\.?\s*)?oz)\b/i);
  if (ounces) return ounces[1].replace(/\s+/g, ' ');
  const count = productName.match(/\b(\d[\d,]*)\s*(?:ct|count)\b/i);
  if (count) return `${count[1].replace(/,/g, '')} ct`;
  return '';
}

export function cabinetShelfId(label: string): string {
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `cabinet-shelf-${slug || 'saved'}`;
}

/** Shelf rows if each category wraps at three items. */
export function cabinetShelfRowCount(shelves: readonly { items: readonly unknown[] }[]): number {
  return shelves.reduce((total, shelf) => total + Math.ceil(shelf.items.length / 3), 0);
}

/** The jump bar appears once the cabinet is four shelf-rows tall. */
export function cabinetJumpBarVisible(rowCount: number): boolean {
  return rowCount >= 4;
}

/** Strength from the product name, then one active strength, then form or count. */
export function cabinetDetailLine(input: { productName: string; form?: string; extra?: string }): string {
  const named = input.productName.match(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|µg|iu)\b/i)
    ?? input.productName.match(/\b\d+(?:\.\d+)?\s*(?:g|ml|%)\b/i);
  if (named) return named[0].replace(/\s+/g, ' ');
  const extras = [...`${input.extra ?? ''}`.matchAll(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|µg|g|iu|ml|%)\b/gi)];
  if (extras.length === 1) return extras[0][0].replace(/\s+/g, ' ');
  return cabinetLabelFooter(input.form, input.productName);
}

function shelfLabelForProduct(record: RatingRecord): string {
  return displayCategoryForRecord(record) ?? MY_SCANS_LABEL;
}

function shelfLabelForScan(scan: PreviouslyScannedItem): string {
  const category = scan.identity?.category?.trim();
  if (!category) return MY_SCANS_LABEL;
  return displayCategoryForRecord({
    id: scan.id,
    productName: scan.identity?.productName ?? scan.title ?? scan.upc,
    category,
  }) ?? MY_SCANS_LABEL;
}

export function buildCabinetShelves(
  products: readonly RatingRecord[],
  scans: readonly PreviouslyScannedItem[],
): CabinetShelf[] {
  const shelves: CabinetShelf[] = [];
  const byLabel = new Map<string, CabinetShelf>();
  const place = (label: string, item: CabinetShelfItem) => {
    let shelf = byLabel.get(label);
    if (!shelf) {
      shelf = { id: cabinetShelfId(label), label, items: [] };
      byLabel.set(label, shelf);
      shelves.push(shelf);
    }
    shelf.items.push(item);
  };
  for (const record of products) place(shelfLabelForProduct(record), { kind: 'product', record });
  for (const scan of scans) place(shelfLabelForScan(scan), { kind: 'scan', scan });
  return shelves;
}

export function cabinetProductTitle(input: Pick<RatingRecord, 'productName' | 'brand' | 'form'>): string {
  return searchCardTitle(input);
}

export function cabinetScanFace(scan: PreviouslyScannedItem): { brand: string; productName: string; form?: string; photoShape?: ContainerShape | null } {
  const title = canonicalGradeTitle((scan.title || scan.identity?.productName || scan.upc).replace(/\s+/g, ' ').trim());
  const parts = title.split(' ').filter(Boolean);
  const brand = parts.length > 1 ? parts[0] : '';
  return {
    brand,
    productName: title || scan.upc,
    form: scan.identity?.form,
    photoShape: scan.packageShape ?? null,
  };
}

export function cabinetVerdictStyle(verdict: Verdict | null, notRated = false): { label: string; background: string; color: string; border: string } {
  if (notRated) return { label: 'Not rated yet', background: '#6b756f', color: '#fff', border: 'transparent' };
  if (verdict === 'clean') return { label: VERDICT_LABELS.clean, background: '#3a6343', color: '#fff', border: 'transparent' };
  if (verdict === 'caution') return { label: VERDICT_LABELS.caution, background: '#f7edd6', color: '#4a3b1f', border: '#e6d3a8' };
  if (verdict === 'avoid') return { label: VERDICT_LABELS.avoid, background: '#fdf3f2', color: '#8f2a24', border: '#f0d0cc' };
  return { label: "Can't grade", background: '#f4f1ea', color: '#5a635e', border: '#e2dcd0' };
}

