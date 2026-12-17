import { isAmazonFnsku } from '@/lib/scan/amazonFnsku';
import { baseForm } from '@/lib/scan/catalogMatch';
import { storedBarcodeMatches } from '@/lib/scan/liveCatalog';

export type BarcodeLinkLabel = {
  brand: string;
  productName: string;
  count: string;
  form?: string;
  actives: string[];
  inactives: string[];
};

export type BarcodeLinkRow = {
  id: string;
  brand: string;
  productName: string;
  barcode?: string | null;
  form?: string;
  activeIngredients: { name: string; strength?: string }[];
  inactiveIngredients: { name: string }[];
};

export type FieldFlags = {
  brand: boolean;
  name: boolean;
  sizeCount: boolean | null;
  actives: boolean;
  inactives: boolean;
  labelCount: string;
  rowCount: string;
};

export type ScoredCandidate = {
  row: BarcodeLinkRow;
  fields: FieldFlags;
};

export type BarcodeLinkPlan =
  | { action: 'skip' }
  | { action: 'auto'; row: BarcodeLinkRow; code: string }
  | { action: 'propose'; code: string; candidates: ScoredCandidate[]; reason: string };

const COUNT_WORD = /(?:ct|count|capsules?|tablets?|softgels?|gummies|caplets?|gels?|liquigels?|pieces?|packets?)/i;

function norm(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const FILLER = new Set(['the', 'and', 'with', 'for', 'of', 'a', 'an']);
const UNIT = new Set(['ml', 'oz', 'floz', 'mg', 'g', 'milliliter', 'milliliters']);
const FORM_WORD = new Set([
  'capsule', 'capsules', 'tablet', 'tablets', 'softgel', 'softgels', 'gel', 'gels',
  'gummy', 'gummies', 'caplet', 'caplets', 'liquigel', 'liquigels', 'liquid',
  'count', 'ct', 'piece', 'pieces', 'packet', 'packets',
]);

function nameTokens(value: string): string[] {
  return norm(value.replace(/['’]/g, '')).split(' ').filter((word) => (
    word && !FILLER.has(word) && !FORM_WORD.has(word) && !UNIT.has(word) && !/^\d+(?:\.\d+)?$/.test(word)
  ));
}

function sameTokens(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false;
  const a = [...left].sort();
  const b = [...right].sort();
  return a.every((token, index) => token === b[index]);
}

/** Equal significant tokens auto-link. An extra or missing word stays a close match for the queue. */
export function nameFit(labelName: string, rowName: string, brand: string): 'exact' | 'close' | 'different' {
  const label = nameTokens(labelName);
  const row = nameTokens(rowName);
  if (label.length === 0 || row.length === 0) return 'different';
  if (sameTokens(label, row)) return 'exact';
  const brandWords = new Set(nameTokens(brand));
  const shared = label.filter((token) => row.includes(token) && !brandWords.has(token));
  if (shared.length === 0) return 'different';
  return 'close';
}

const ML_PER_FL_OZ = 29.5735;

type Measure = { kind: 'count' | 'ml' | 'mg'; value: number };

function addMeasure(found: Measure[], kind: Measure['kind'], value: number) {
  if (!Number.isFinite(value) || value <= 0) return;
  found.push({ kind, value });
}

/** Counts, and package sizes in fl oz, oz, mL, g, and mg. */
export function readMeasures(text: string): Measure[] {
  const found: Measure[] = [];
  const source = text.replace(/fl\.?\s*oz/gi, ' floz ');
  for (const match of source.matchAll(/\b(\d+(?:\.\d+)?)\s*floz\b/gi)) addMeasure(found, 'ml', Number(match[1]) * ML_PER_FL_OZ);
  for (const match of source.matchAll(/\b(\d+(?:\.\d+)?)\s*oz\b/gi)) addMeasure(found, 'ml', Number(match[1]) * ML_PER_FL_OZ);
  for (const match of source.matchAll(/\b(\d+(?:\.\d+)?)\s*(?:ml|milliliters?)\b/gi)) addMeasure(found, 'ml', Number(match[1]));
  for (const match of source.matchAll(/\b(\d+(?:\.\d+)?)\s*mg\b/gi)) addMeasure(found, 'mg', Number(match[1]));
  for (const match of source.matchAll(/\b(\d+(?:\.\d+)?)\s*g\b/gi)) addMeasure(found, 'mg', Number(match[1]) * 1000);
  for (const match of source.matchAll(new RegExp(`\\b(\\d{1,4})\\s*${COUNT_WORD.source}\\b`, 'gi'))) addMeasure(found, 'count', Number(match[1]));
  if (!found.some((item) => item.kind === 'count')) {
    const trailing = source.match(/\b(\d{1,4})\s*$/);
    if (trailing) addMeasure(found, 'count', Number(trailing[1]));
  }
  if (found.length === 0) {
    const bare = text.trim().match(/^(\d{1,4})$/);
    if (bare) addMeasure(found, 'count', Number(bare[1]));
  }
  return found;
}

function sameMeasure(kind: Measure['kind'], left: number, right: number): boolean {
  if (kind === 'count') return left === right;
  const scale = Math.max(left, right, 1);
  return Math.abs(left - right) / scale <= 0.025;
}

function shortSize(text: string): string {
  const floz = text.match(/\b\d+(?:\.\d+)?\s*fl\.?\s*oz\b/i);
  if (floz) return floz[0].replace(/\s+/g, ' ');
  const ounce = text.match(/\b\d+(?:\.\d+)?\s*oz\b/i);
  if (ounce) return ounce[0].replace(/\s+/g, ' ');
  const ml = text.match(/\b\d+(?:\.\d+)?\s*(?:ml|milliliters?)\b/i);
  if (ml) return ml[0].replace(/\s+/g, ' ');
  const mg = text.match(/\b\d+(?:\.\d+)?\s*mg\b/i);
  if (mg) return mg[0].replace(/\s+/g, ' ');
  const grams = text.match(/\b\d+(?:\.\d+)?\s*g\b/i);
  if (grams) return grams[0].replace(/\s+/g, ' ');
  const count = text.match(new RegExp(`\\b\\d{1,4}\\s*${COUNT_WORD.source}\\b`, 'i'));
  if (count) return count[0].replace(/\s+/g, ' ');
  const bare = text.trim().match(/^(\d{1,4})$/);
  return bare ? bare[1] : '';
}

function sizeCompare(labelText: string, rowText: string): { match: boolean | null; label: string; row: string } {
  const label = readMeasures(labelText);
  const row = readMeasures(rowText);
  const phrases = { label: shortSize(labelText), row: shortSize(rowText) };
  if (label.length === 0 || row.length === 0) return { match: null, ...phrases };
  const kinds = new Set<Measure['kind']>([...label.map((item) => item.kind), ...row.map((item) => item.kind)]);
  for (const kind of kinds) {
    const left = label.filter((item) => item.kind === kind);
    const right = row.filter((item) => item.kind === kind);
    if (left.length === 0 || right.length === 0) return { match: false, ...phrases };
    const agreed = left.some((item) => right.some((other) => sameMeasure(kind, item.value, other.value)));
    if (!agreed) return { match: false, ...phrases };
  }
  return { match: true, ...phrases };
}

function ingredientKey(name: string): string {
  return norm(name);
}

function sameIngredients(label: string[], stored: string[]): boolean {
  const left = label.map(ingredientKey).filter(Boolean).sort();
  const right = stored.map(ingredientKey).filter(Boolean).sort();
  if (left.length === 0 || right.length === 0 || left.length !== right.length) return false;
  return left.every((item, index) => item === right[index]);
}

/** GS1 check digit for GTIN-8, UPC-A, EAN-13, and GTIN-14. */
export function gtinCheckDigitOk(digits: string): boolean {
  if (!/^\d{8}$|^\d{12}$|^\d{13}$|^\d{14}$/.test(digits)) return false;
  const body = digits.slice(0, -1);
  let sum = 0;
  const reversed = body.split('').reverse();
  for (let index = 0; index < reversed.length; index += 1) {
    const weight = index % 2 === 0 ? 3 : 1;
    sum += Number(reversed[index]) * weight;
  }
  const expected = (10 - (sum % 10)) % 10;
  return expected === Number(digits.slice(-1));
}

export function labelFromStoredRead(read: {
  scanned_code: string;
  brand: string;
  product_name: string;
  count_text: string;
  form: string;
  actives: unknown;
  inactives: unknown;
}): { code: string; label: BarcodeLinkLabel; title: string } {
  const list = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  return {
    code: read.scanned_code,
    title: read.product_name,
    label: {
      brand: read.brand,
      productName: read.product_name,
      count: read.count_text,
      form: read.form,
      actives: list(read.actives),
      inactives: list(read.inactives),
    },
  };
}

export function retailBarcode(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (!gtinCheckDigitOk(digits)) return null;
  if (isAmazonFnsku(raw)) return null;
  return digits;
}

function emptyBarcode(value: string | null | undefined): boolean {
  return !value || value.trim() === '';
}

function formsConflict(labelForm: string | undefined, rowForm: string | undefined): boolean {
  const left = baseForm(labelForm ?? '');
  const right = baseForm(rowForm ?? '');
  if (!left || !right) return false;
  return left !== right;
}

function score(label: BarcodeLinkLabel, row: BarcodeLinkRow): FieldFlags {
  const fit = nameFit(label.productName, row.productName, label.brand);
  const size = sizeCompare(`${label.count} ${label.productName}`, row.productName);
  const name = fit === 'exact' && !formsConflict(label.form, row.form);
  return {
    brand: norm(label.brand) !== '' && norm(label.brand) === norm(row.brand),
    name,
    sizeCount: size.match,
    actives: sameIngredients(label.actives, row.activeIngredients.map((item) => (
      item.strength ? `${item.name} ${item.strength}` : item.name
    ))),
    inactives: sameIngredients(label.inactives, row.inactiveIngredients.map((item) => item.name)),
    labelCount: size.label,
    rowCount: size.row,
  };
}

function allMatch(fields: FieldFlags): boolean {
  return fields.brand && fields.name && fields.sizeCount === true && fields.actives && fields.inactives;
}

function reasonFor(candidates: ScoredCandidate[]): string {
  if (candidates.length > 1) {
    if (candidates.some((item) => item.fields.sizeCount == null)) {
      return 'Two possible rows. Count not read from the label.';
    }
    return 'Two possible rows.';
  }
  const fields = candidates[0]?.fields;
  if (!fields) return 'The label does not match one row exactly.';
  if (fields.sizeCount === false && fields.labelCount && fields.rowCount) {
    const labelNumber = fields.labelCount.match(/\d+/)?.[0] ?? fields.labelCount;
    const rowNumber = fields.rowCount.match(/\d+/)?.[0] ?? fields.rowCount;
    return `Count differs: label ${labelNumber}, row ${rowNumber}`;
  }
  if (fields.sizeCount == null) return 'Count not read from the label.';
  if (!fields.name) return 'The product name has an extra or missing word.';
  if (!fields.actives) return 'Active ingredients differ.';
  if (!fields.inactives) return 'Inactive ingredients differ.';
  return 'A field on the label does not match the row.';
}

/**
 * Exact empty-barcode rows can be linked. A close row becomes a proposal.
 * A code already stored on any row, or a row that already has a barcode, is left alone.
 */
export function planBarcodeLink(
  rawCode: string,
  label: BarcodeLinkLabel,
  rows: readonly BarcodeLinkRow[],
): BarcodeLinkPlan {
  const code = retailBarcode(rawCode);
  if (!code) return { action: 'skip' };
  if (rows.some((row) => storedBarcodeMatches(row.barcode, code))) return { action: 'skip' };
  const candidates = rows
    .filter((row) => emptyBarcode(row.barcode))
    .map((row) => ({ row, fields: score(label, row), fit: nameFit(label.productName, row.productName, label.brand) }))
    .filter((item) => item.fields.brand && item.fit !== 'different');
  if (candidates.length === 0 || candidates.length > 2) return { action: 'skip' };
  if (candidates.length === 1 && allMatch(candidates[0].fields)) {
    return { action: 'auto', row: candidates[0].row, code };
  }
  return { action: 'propose', code, candidates, reason: reasonFor(candidates) };
}
