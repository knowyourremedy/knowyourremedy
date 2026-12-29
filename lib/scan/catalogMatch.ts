import type { RatingRecord } from '@/lib/ratingRecord';
import { isParkedBrowseRecord } from '@/lib/scan-preview/parkedBrowseIds';

export type LabelMatchIdentity = {
  brand: string;
  productName: string;
  form: string;
  actives?: string[];
  barcode?: string;
};

function barcodeDigits(value: string | undefined): string {
  return (value ?? '').replace(/\D/g, '');
}

function barcodeKeys(value: string | undefined): string[] {
  const digits = barcodeDigits(value);
  if (digits.length < 8) return [];
  const keys = [digits];
  if (digits.length === 13 && digits.startsWith('0')) keys.push(digits.slice(1));
  if (digits.length === 12) keys.push(`0${digits}`);
  return keys;
}

/** Barcode wins when exactly one catalog row carries that code. */
export function catalogMatchByBarcode(records: RatingRecord[], barcode: string | undefined): RatingRecord | null {
  const keys = new Set(barcodeKeys(barcode));
  if (keys.size === 0) return null;
  const hits = records.filter((record) => {
    if (isParkedBrowseRecord(record)) return false;
    const stored = `${record.barcode ?? ''}`.split(/[\s,;]+/);
    return stored.some((part) => barcodeKeys(part).some((key) => keys.has(key)));
  });
  if (hits.length === 1) return hits[0];
  const formulaIds = new Set(hits.map((record) => record.formulaId ?? ''));
  if (hits.length > 1 && formulaIds.size === 1 && !formulaIds.has('')) {
    return [...hits].sort((a, b) => a.id.localeCompare(b.id))[0];
  }
  return null;
}

const UNIT = new Set([
  'mg', 'mcg', 'ug', 'g', 'ml', 'oz', 'fl', 'iu', 'ct', 'count', 'counts',
  'pack', 'packs', 'bottle', 'bottles', 'value', 'ea', 'each',
]);

const GENERIC = new Set([
  'vitamin', 'vitamins', 'supplement', 'dietary', 'the', 'and', 'with', 'for', 'of',
]);

const MODIFIER = new Set([
  'quick', 'dissolve', 'dissolving', 'coated', 'coating', 'film', 'extended',
  'release', 'oral', 'fast', 'rapid', 'sugar', 'free', 'natural', 'flavor', 'flavored',
]);

const FORM_WORD = new Set([
  'tablet', 'capsule', 'softgel', 'gummy', 'lozenge', 'powder', 'liquid', 'caplet',
  'cream', 'spray', 'patch', 'pellet', 'gelcap', 'gel', 'chewable', 'chew',
]);

const COBALAMIN = [
  'methylcobalamin',
  'cyanocobalamin',
  'adenosylcobalamin',
  'hydroxocobalamin',
] as const;

const NUMBER_RE = /\d{1,3}(?:,\d{3})+|\d+/g;

function norm(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/µ/g, 'u')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function singularForm(form: string): string {
  const parts = norm(form).split(' ').filter(Boolean);
  if (parts.length === 0) return '';
  let last = parts[parts.length - 1];
  if (last.endsWith('ies') && last.length > 4) last = `${last.slice(0, -3)}y`;
  else if (last.endsWith('s') && !last.endsWith('ss') && last.length > 3) last = last.slice(0, -1);
  parts[parts.length - 1] = last;
  return parts.join(' ');
}

function stripPhrase(text: string, phrase: string): string {
  if (!phrase) return text;
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`(^| )${escaped}(?= |$)`, 'g'), ' ').replace(/\s+/g, ' ').trim();
}

function numbersIn(text: string): number[] {
  return [...text.matchAll(NUMBER_RE)].map((match) => Number(match[0].replace(/,/g, '')));
}

function strengthNumbers(text: string): number[] {
  const found: number[] = [];
  const spaced = /\b(\d{1,3}(?:,\d{3})+|\d+)\s*(mcg|mg|iu|ug|g)\b/gi;
  const stuck = /\b(\d{1,3}(?:,\d{3})+|\d+)(mcg|mg|iu|ug)\b/gi;
  for (const re of [spaced, stuck]) {
    for (const match of text.matchAll(re)) found.push(Number(match[1].replace(/,/g, '')));
  }
  return found;
}

/** Pack count written in a title, such as 60ct, 120 capsules, or (60ct). A strength like 400mg is not a count. */
export function titlePackCount(title: string): number | null {
  const match = title.match(/\b(\d{1,4})\s*(?:ct|counts?|capsules?|tablets?|softgels?|gummies|gummy|caplets?|veg\s*caps?|vcaps?|pieces?)\b/i)
    ?? title.match(/\((\d{1,4})\s*ct\)/i);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Base dose form. Quick-dissolve and coated still count as tablet. */
export function baseForm(form: string): string {
  const n = singularForm(form);
  if (!n) return '';
  if (n.includes('liquid gel')) return 'liquid gel';
  if (n.includes('softgel')) return 'softgel';
  if (n.includes('gelcap')) return 'gelcap';
  for (const word of ['tablet', 'capsule', 'caplet', 'gummy', 'lozenge', 'powder', 'liquid', 'cream', 'spray', 'patch', 'pellet', 'chewable']) {
    if (n.split(' ').includes(word)) return word;
  }
  return n;
}

function formsAgree(labelForm: string, storedForm: string): boolean {
  if (!labelForm.trim() || !storedForm.trim()) return true;
  return baseForm(labelForm) === baseForm(storedForm);
}

function coreTokens(text: string, brand: string): string[] {
  let n = stripPhrase(norm(text), norm(brand));
  n = n.replace(/\b(\d{1,3}(?:,\d{3})+|\d+)\s*(mcg|mg|iu|ug|g)\b/g, ' ');
  n = n.replace(/\b(\d{1,3}(?:,\d{3})+|\d+)(mcg|mg|iu|ug)\b/g, ' ');
  n = n.replace(/\b(\d{1,3}(?:,\d{3})+|\d+)\s*(tablets?|capsules?|caplets?|softgels?|gummies|gummy|lozenges?|counts?|ct|packs?|bottles?|chews?|servings?)\b/g, ' ');
  const raw = n.split(' ').filter(Boolean);
  const merged: string[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const next = raw[i + 1];
    if (raw[i].length === 1 && next && /^\d+$/.test(next)) {
      merged.push(`${raw[i]}${next}`);
      i += 1;
      continue;
    }
    merged.push(raw[i]);
  }
  return merged.filter((token) => (
    token.length >= 2
    && !GENERIC.has(token)
    && !MODIFIER.has(token)
    && !FORM_WORD.has(token)
    && !UNIT.has(token)
    && !/^\d+$/.test(token)
  ));
}

function cobalamins(text: string): Set<string> {
  const n = norm(text);
  const found = new Set<string>();
  for (const name of COBALAMIN) {
    if (n.includes(name)) found.add(name);
  }
  const tokens = new Set(n.split(' '));
  if (tokens.has('methyl')) found.add('methylcobalamin');
  if (tokens.has('cyano')) found.add('cyanocobalamin');
  return found;
}

function recordBlob(record: RatingRecord): string {
  const actives = record.activeIngredients ?? [];
  return [
    record.productName,
    record.id,
    record.formulaId ?? '',
    ...actives.map((active) => `${active.name} ${active.strength ?? ''}`),
  ].join(' ');
}

function clearStrengths(record: RatingRecord): number[] {
  const actives = record.activeIngredients ?? [];
  const named = [
    record.productName,
    ...actives.map((active) => `${active.name} ${active.strength ?? ''}`),
  ].join(' ');
  const fromUnits = strengthNumbers(named);
  const fromId = numbersIn(`${record.id} ${record.formulaId ?? ''}`).filter((value) => value >= 1000);
  return [...new Set([...fromUnits, ...fromId])];
}

function labelStrengths(identity: LabelMatchIdentity): number[] {
  return [...new Set(strengthNumbers([identity.productName, ...(identity.actives ?? [])].join(' ')))];
}

function activeFormsConflict(labelText: string, record: RatingRecord): boolean {
  const actives = record.activeIngredients ?? [];
  const stored = cobalamins([
    record.productName,
    record.id,
    record.formulaId ?? '',
    ...actives.map((active) => active.name),
  ].join(' '));
  const labeled = cobalamins(labelText);
  if (labeled.size === 0 || stored.size === 0) return false;
  for (const name of labeled) {
    if (stored.has(name)) return false;
  }
  return true;
}

/**
 * One real catalog row, or one pack of a single formula.
 * Brand is required. A shorter stored name can match a longer label.
 * A missing label form does not reject a row. Different base forms do not match.
 * Parked browse rows are not candidates. This is not the comparable-list matcher.
 */
export function confidentCatalogMatch(
  records: RatingRecord[],
  identity: LabelMatchIdentity,
): RatingRecord | null {
  const barcodeHit = catalogMatchByBarcode(records, identity.barcode);
  if (barcodeHit) return barcodeHit;
  const brand = norm(identity.brand);
  if (!brand) return null;
  const labelText = [identity.productName, ...(identity.actives ?? [])].join(' ');
  const labelCore = new Set(coreTokens(labelText, identity.brand));
  const doses = labelStrengths(identity);
  if (labelCore.size === 0 && doses.length === 0) return null;

  const candidates = records.filter((record) => {
    if (isParkedBrowseRecord(record)) return false;
    if (!record.brand || !record.productName) return false;
    if (norm(record.brand) !== brand) return false;
    if (!formsAgree(identity.form, record.form ?? '')) return false;
    const storedCore = coreTokens(
      [record.productName, ...(record.activeIngredients ?? []).map((active) => active.name)].join(' '),
      record.brand,
    );
    if (storedCore.length === 0) return false;
    if (!storedCore.every((token) => labelCore.has(token))) return false;
    if (activeFormsConflict(labelText, record)) return false;
    if (doses.length > 0) {
      const seen = new Set(numbersIn(recordBlob(record)));
      if (!doses.every((dose) => seen.has(dose))) return false;
      if (clearStrengths(record).some((dose) => !doses.includes(dose))) return false;
    }
    return true;
  });
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];

  const formulaIds = new Set(candidates.map((record) => record.formulaId ?? ''));
  if (formulaIds.size !== 1 || formulaIds.has('')) return null;
  return [...candidates].sort((a, b) => a.id.localeCompare(b.id))[0];
}
