import type { RatingRecord } from '@/lib/ratingRecord';
import { baseForm } from '@/lib/scan/catalogMatch';
import { isParkedBrowseRecord } from '@/lib/scan-preview/parkedBrowseIds';

export type LabelIdentity = {
  productName: string;
  category: string;
  actives: string[];
  form?: string;
};

const STOP = new Set([
  'the', 'and', 'with', 'for', 'from', 'that', 'this', 'tablet', 'tablets',
  'capsule', 'capsules', 'caplet', 'caplets', 'softgel', 'softgels', 'liquid',
  'gummy', 'gummies', 'count', 'original', 'extra', 'strength', 'adult',
  'adults', 'children', 'childrens', 'kids', 'bottle', 'value', 'pack',
  'fruit', 'juice', 'organic', 'extract', 'essential', 'honey', 'water',
  'blend', 'flower', 'wellness', 'herbs', 'herb', 'lemon', 'preserve',
  'freshness', 'syrup', 'added', 'including',
]);

const FORM_FAMILY: Record<string, string> = {
  tablet: 'tablet',
  caplet: 'tablet',
  capsule: 'capsule',
  softgel: 'softgel',
  'liquid gel': 'softgel',
  gelcap: 'softgel',
  gummy: 'gummy',
  lozenge: 'lozenge',
  powder: 'powder',
  liquid: 'liquid',
  syrup: 'liquid',
  cream: 'topical',
  spray: 'spray',
  patch: 'patch',
  chewable: 'chew',
  chew: 'chew',
};

function categoryKey(value: string): string {
  return value.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function coughOrBronchial(text: string): boolean {
  return /\b(?:bronchial|cough)\b/i.test(text);
}

function coldOrHerbs(category: string): boolean {
  return category === 'cold and flu' || category === 'herbs';
}

function sameShelf(identity: LabelIdentity, record: RatingRecord): boolean {
  const labelCategory = categoryKey(identity.category);
  const recordCategory = categoryKey(record.category);
  if (!labelCategory || !recordCategory) return false;
  const labelCough = coughOrBronchial(`${identity.productName} ${identity.category}`);
  const recordCough = coughOrBronchial(`${record.productName} ${record.category}`);
  if (labelCough && recordCough && coldOrHerbs(labelCategory) && coldOrHerbs(recordCategory)) return true;
  return labelCategory === recordCategory;
}

function formFamily(form: string): string {
  const base = baseForm(form);
  return FORM_FAMILY[base] ?? base;
}

function formsCompatible(labelForm: string, storedForm: string): boolean {
  if (!labelForm.trim() || !storedForm.trim()) return false;
  const label = formFamily(labelForm);
  const stored = formFamily(storedForm);
  return Boolean(label) && label === stored;
}

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((token) => token.length >= 5 && !STOP.has(token));
}

function haystack(record: RatingRecord): string {
  const actives = record.activeIngredients.map((active) => active.name).join(' ');
  return `${record.productName} ${record.brand} ${actives}`.toLowerCase();
}

/** Clean or Usable rows on the same shelf and a compatible form. Usable is verdict caution. */
export function similarCleanOrUsable(records: RatingRecord[], identity: LabelIdentity): RatingRecord[] {
  const nameTokens = tokens(identity.productName);
  const activeTokens = identity.actives.flatMap((active) => tokens(active));
  if (nameTokens.length === 0 && activeTokens.length === 0) return [];
  if (!identity.form?.trim()) return [];

  const scored: { record: RatingRecord; score: number }[] = [];
  const seen = new Set<string>();
  for (const record of records) {
    if (record.verdict !== 'clean' && record.verdict !== 'caution') continue;
    if (isParkedBrowseRecord(record)) continue;
    if (!sameShelf(identity, record)) continue;
    if (!formsCompatible(identity.form, record.form ?? '')) continue;
    const hay = haystack(record);
    const nameHits = nameTokens.filter((token) => hay.includes(token)).length;
    const activeHits = activeTokens.filter((token) => hay.includes(token)).length;
    const score = nameHits * 2 + activeHits * 3;
    if (score === 0) continue;
    const key = record.formulaId || record.id;
    if (seen.has(key)) continue;
    seen.add(key);
    scored.push({ record, score });
  }
  scored.sort((left, right) => right.score - left.score || left.record.id.localeCompare(right.record.id));
  return scored.slice(0, 6).map((item) => item.record);
}
