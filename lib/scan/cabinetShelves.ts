import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import { VERDICT_LABELS } from '@/lib/clean-picks/verdictLabels';
import type { RatingRecord } from '@/lib/ratingRecord';
import { displayCategoryForRecord, type PreviouslyScannedItem } from '@/lib/scan-preview/previewClient';
import { searchCardTitle } from '@/lib/scan-preview/searchDisplay';

export { hydrateStarredScans } from '@/lib/scan-preview/previewClient';

export const MY_SCANS_LABEL = 'My Scans';

export type ContainerShape = 'dropper' | 'jar' | 'box' | 'bottle';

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
  zyrtec: '#0f766e',
  claritin: '#0284c7',
  benadryl: '#db2777',
  '365': '#2d4a3e',
  '365 whole foods market': '#2d4a3e',
  thorne: '#a16207',
  'herb pharm': '#4d5e3c',
  genexa: '#1e3a5f',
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
  boiron: '#2563eb',
  hyland: '#0e7490',
  hylands: '#0e7490',
  major: '#b91c1c',
  kirkland: '#991b1b',
  equate: '#1e40af',
  'up and up': '#b91c1c',
  'a health': '#0f766e',
  ahealth: '#0f766e',
  afrin: '#0369a1',
  alavert: '#0284c7',
  mucinex: '#15803d',
  pepto: '#be185d',
  'pepto bismol': '#be185d',
  tums: '#047857',
  culturelle: '#1d4ed8',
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

export function cabinetBrandLabel(brand: string): string {
  const trimmed = brand.replace(/\s+/g, ' ').trim();
  const normalized = normalizeCabinetBrand(trimmed);
  if (!trimmed) return '';
  if (normalized === '365' || normalized.startsWith('365 ')) return '365';
  if (trimmed.length <= 16) return trimmed;
  return trimmed.split(' ')[0] ?? trimmed;
}

export function containerShape(form: string | undefined): ContainerShape {
  const text = (form ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return 'bottle';
  if (/\b(blisters?|packets?|patches?|lozenges?|strips?|cartons?|boxes?|packs?)\b/.test(text)) return 'box';
  if (/\b(gummies|gummy|chewables?|chews?|powders?|drink mix)\b/.test(text) || text.includes('soft chew')) return 'jar';
  if (/\b(capsules?|tablets?|caplets?|softgels?|gelcaps?|liquid gels?)\b/.test(text)) return 'bottle';
  if (/\b(droppers?|drops?|tinctures?|elixirs?|syrups?|sprays?|mists?|oils?|liquids?)\b/.test(text)) return 'dropper';
  return 'bottle';
}

export function cabinetShelfId(label: string): string {
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `cabinet-shelf-${slug || 'saved'}`;
}

export function cabinetJumpBarVisible(shelfCount: number): boolean {
  return shelfCount >= 6;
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

export function cabinetScanFace(scan: PreviouslyScannedItem): { brand: string; productName: string; form?: string } {
  const title = (scan.title || scan.identity?.productName || scan.upc).replace(/\s+/g, ' ').trim();
  const parts = title.split(' ').filter(Boolean);
  const brand = parts.length > 1 ? parts[0] : '';
  return { brand, productName: title || scan.upc };
}

export function cabinetVerdictStyle(verdict: Verdict | null): { label: string; background: string; color: string } {
  if (verdict === 'clean') return { label: VERDICT_LABELS.clean, background: '#27ae60', color: '#fff' };
  if (verdict === 'caution') return { label: VERDICT_LABELS.caution, background: '#c4a035', color: '#1a1a1a' };
  if (verdict === 'avoid') return { label: VERDICT_LABELS.avoid, background: '#c0392b', color: '#fff' };
  return { label: "Can't grade", background: '#5b6b7c', color: '#fff' };
}

