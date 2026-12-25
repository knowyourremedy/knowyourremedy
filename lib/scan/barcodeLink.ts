import { isAmazonFnsku } from '@/lib/scan/amazonFnsku';
import { baseForm, titlePackCount } from '@/lib/scan/catalogMatch';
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

export const AUTO_LINK_DAILY_LIMIT = 20;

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

const VARIANT = new Set([
  'er', 'xr', 'sr',
  'cherry', 'grape', 'berry', 'orange', 'lemon', 'lime', 'mint', 'vanilla',
  'chocolate', 'strawberry', 'unflavored', 'cinnamon', 'honey', 'apple',
  'watermelon', 'raspberry', 'peppermint', 'spearmint', 'original', 'tropical',
  'mixed', 'blueberry', 'mango', 'peach', 'banana', 'flavor', 'flavoured', 'flavored',
]);

/** Drop the pack count and package size. Keep 24 Hour, 3-in-1, B12, and 200 mg. */
function nameSource(value: string): string {
  let text = norm(value.replace(/['’]/g, ''));
  text = text.replace(/\d+(?:\.\d+)?\s*fl\s*oz/g, ' ');
  text = text.replace(/\d+(?:\.\d+)?\s*oz/g, ' ');
  text = text.replace(/\d+(?:\.\d+)?\s*(?:ml|milliliters?)/g, ' ');
  text = text.replace(new RegExp(`\\b\\d{1,4}\\s*(?:${COUNT_WORD.source})\\b`, 'g'), ' ');
  text = text.replace(/(?<!in\s)\b\d{1,4}\s*$/g, ' ');
  return text.replace(/\s+/g, ' ').trim();
}

function nameTokens(value: string): string[] {
  return nameSource(value).split(' ').filter((word) => (
    word && !FILLER.has(word) && !FORM_WORD.has(word) && !UNIT.has(word)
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
  const onlyLabel = label.filter((token) => !row.includes(token));
  const onlyRow = row.filter((token) => !label.includes(token));
  const shared = label.filter((token) => row.includes(token));
  const variantOrNumber = (token: string) => VARIANT.has(token) || /\d/.test(token);
  if (shared.length > 0 && onlyLabel.length + onlyRow.length > 0 && [...onlyLabel, ...onlyRow].every(variantOrNumber)) {
    return 'close';
  }
  const brandWords = new Set(nameTokens(brand));
  const sharedProduct = label.filter((token) => row.includes(token) && !brandWords.has(token));
  if (sharedProduct.length === 0) return 'different';
  return 'close';
}

const ML_PER_FL_OZ = 29.5735;

type Measure = { kind: 'count' | 'ml' | 'mg'; value: number };

function addMeasure(found: Measure[], kind: Measure['kind'], value: number) {
  if (!Number.isFinite(value) || value <= 0) return;
  found.push({ kind, value });
}

const OZ_TO_MG = 28.3495 * 1000;

function weightOunces(form: string, name: string): boolean {
  const blob = `${form} ${name}`.toLowerCase();
  if (/fl\.?\s*oz/.test(blob)) return false;
  if (/\b(liquid|spray|syrup|solution|drops?|suspension)\b/.test(blob)) return false;
  return /\b(creams?|ointments?|gels?|powders?)\b/.test(blob);
}

/** Counts, and package sizes in fl oz, oz, mL, g, and mg. Plain oz on a cream, ointment, gel, or powder is weight. */
export function readMeasures(text: string, weightOz = false): Measure[] {
  const found: Measure[] = [];
  const source = text.replace(/fl\.?\s*oz/gi, ' floz ');
  for (const match of source.matchAll(/\b(\d+(?:\.\d+)?)\s*floz\b/gi)) addMeasure(found, 'ml', Number(match[1]) * ML_PER_FL_OZ);
  for (const match of source.matchAll(/\b(\d+(?:\.\d+)?)\s*oz\b/gi)) {
    const amount = Number(match[1]);
    if (weightOz) addMeasure(found, 'mg', amount * OZ_TO_MG);
    else addMeasure(found, 'ml', amount * ML_PER_FL_OZ);
  }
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

function sizeCompare(label: BarcodeLinkLabel, row: BarcodeLinkRow): { match: boolean | null; label: string; row: string } {
  const labelWeight = weightOunces(label.form ?? '', label.productName);
  const rowWeight = weightOunces(row.form ?? '', row.productName);
  const labelMeasures = [...readMeasures(label.count, labelWeight), ...readMeasures(label.productName, labelWeight)];
  const rowMeasures = readMeasures(row.productName, rowWeight);
  const titleCount = titlePackCount(row.productName);
  if (titleCount != null && !rowMeasures.some((item) => item.kind === 'count' && item.value === titleCount)) {
    rowMeasures.push({ kind: 'count', value: titleCount });
  }
  const phrases = {
    label: shortSize(label.count) || shortSize(label.productName),
    row: shortSize(row.productName),
  };
  const labelSizes = labelMeasures;
  const rowSizes = rowMeasures;
  if (labelSizes.length === 0 || rowSizes.length === 0) return { match: null, ...phrases };
  const kinds = new Set<Measure['kind']>([...labelSizes.map((item) => item.kind), ...rowSizes.map((item) => item.kind)]);
  for (const kind of kinds) {
    const left = labelSizes.filter((item) => item.kind === kind);
    const right = rowSizes.filter((item) => item.kind === kind);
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

/** First 6 digits of the 12-digit UPC, after a leading zero on EAN-13 or GTIN-14 is dropped. */
export function manufacturerPrefix(raw: string): string | null {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 13 && digits.startsWith('0')) digits = digits.slice(1);
  else if (digits.length === 14 && digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.length === 14) digits = digits.slice(1, 13);
  else if (digits.length === 13) digits = digits.slice(0, 12);
  if (digits.length < 6) return null;
  return digits.slice(0, 6);
}

function prefixSeen(code: string, brand: string, rows: readonly BarcodeLinkRow[]): boolean {
  const prefix = manufacturerPrefix(code);
  if (!prefix || norm(brand) === '') return false;
  return rows.some((row) => {
    if (emptyBarcode(row.barcode) || norm(row.brand) !== norm(brand)) return false;
    return (row.barcode ?? '').split(/\s+/).some((token) => manufacturerPrefix(token) === prefix);
  });
}

function formsConflict(labelForm: string | undefined, rowForm: string | undefined): boolean {
  const left = baseForm(labelForm ?? '');
  const right = baseForm(rowForm ?? '');
  if (!left || !right) return false;
  return left !== right;
}

function score(label: BarcodeLinkLabel, row: BarcodeLinkRow): FieldFlags {
  const fit = nameFit(label.productName, row.productName, label.brand);
  const size = sizeCompare(label, row);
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
    return `Count differs: label ${labelNumber}, title says ${rowNumber}`;
  }
  if (fields.sizeCount == null) return 'Count not read from the label.';
  if (!fields.name) return 'The product name has an extra or missing word.';
  if (!fields.actives) return 'Active ingredients differ.';
  if (!fields.inactives) return 'Inactive ingredients differ.';
  return 'A field on the label does not match the row.';
}

export function titleCountBlocks(title: string, countText: string): boolean {
  const titleCount = titlePackCount(title);
  if (titleCount == null) return false;
  const labelCount = readMeasures(countText).find((item) => item.kind === 'count')?.value
    ?? titlePackCount(countText);
  if (labelCount == null) return false;
  return labelCount !== titleCount;
}

/**
 * Exact empty-barcode rows can be linked. A close row, or a same-brand row that
 * already has a different barcode, becomes a proposal.
 * Master auto-add may also append onto one exact already-barcoded row.
 * A code already stored on any row is left alone.
 */
export function planBarcodeLink(
  rawCode: string,
  label: BarcodeLinkLabel,
  rows: readonly BarcodeLinkRow[],
  options?: { masterAuto?: boolean },
): BarcodeLinkPlan {
  const code = retailBarcode(rawCode);
  if (!code) return { action: 'skip' };
  if (rows.some((row) => storedBarcodeMatches(row.barcode, code))) return { action: 'skip' };
  const candidates = rows
    .map((row) => ({ row, fields: score(label, row), fit: nameFit(label.productName, row.productName, label.brand) }))
    .filter((item) => item.fields.brand && item.fit !== 'different');
  if (candidates.length === 0 || candidates.length > 2) return { action: 'skip' };
  if (candidates.length === 1 && allMatch(candidates[0].fields) && !titleCountBlocks(candidates[0].row.productName, label.count || label.productName)) {
    const row = candidates[0].row;
    const canAuto = emptyBarcode(row.barcode) || options?.masterAuto === true;
    if (!canAuto) {
      return {
        action: 'propose',
        code,
        candidates: [{ row, fields: candidates[0].fields }],
        reason: 'This product already has a barcode.',
      };
    }
    if (!prefixSeen(code, label.brand, rows)) {
      return {
        action: 'propose',
        code,
        candidates: [{ row, fields: candidates[0].fields }],
        reason: 'Barcode prefix not seen for this brand',
      };
    }
    return { action: 'auto', row, code };
  }
  return { action: 'propose', code, candidates, reason: reasonFor(candidates) };
}
