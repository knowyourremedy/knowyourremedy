import { isAmazonFnsku } from '@/lib/scan/amazonFnsku';
import { storedBarcodeMatches } from '@/lib/scan/liveCatalog';

export type BarcodeLinkLabel = {
  brand: string;
  productName: string;
  count: string;
  actives: string[];
  inactives: string[];
};

export type BarcodeLinkRow = {
  id: string;
  brand: string;
  productName: string;
  barcode?: string | null;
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

const NAME_SKIP = new Set([
  'the', 'and', 'with', 'for', 'of', 'a', 'mg', 'mcg', 'iu', 'oz', 'fl',
  'ct', 'count', 'capsule', 'capsules', 'tablet', 'tablets', 'softgel', 'softgels',
  'gel', 'gels', 'gummy', 'gummies', 'caplet', 'caplets', 'liquid', 'strength',
  'regular', 'extra', 'size',
]);

function nameTokens(value: string): string[] {
  return norm(value).split(' ').filter((word) => word && !NAME_SKIP.has(word) && !/^\d+$/.test(word));
}

function namesMatch(labelName: string, rowName: string): boolean {
  const label = nameTokens(labelName);
  const row = nameTokens(rowName);
  if (label.length === 0 || row.length === 0) return false;
  const have = new Set(label);
  return row.every((token) => have.has(token));
}

export function packCount(value: string): number | null {
  const labeled = value.match(new RegExp(`\\b(\\d{1,4})\\s*${COUNT_WORD.source}\\b`, 'i'));
  if (labeled) return Number(labeled[1]);
  const bare = value.trim().match(/^(\d{1,4})$/);
  return bare ? Number(bare[1]) : null;
}

function sizePhrase(productName: string, count: number | null): string {
  if (count == null) return '';
  const phrase = productName.match(new RegExp(`\\b${count}\\s+${COUNT_WORD.source}\\b`, 'i'));
  return phrase ? phrase[0].replace(/\s+/g, ' ').trim() : String(count);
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

export function retailBarcode(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (!gtinCheckDigitOk(digits)) return null;
  if (isAmazonFnsku(raw)) return null;
  return digits;
}

function emptyBarcode(value: string | null | undefined): boolean {
  return !value || value.trim() === '';
}

function score(label: BarcodeLinkLabel, row: BarcodeLinkRow): FieldFlags {
  const labelCount = packCount(label.count) ?? packCount(label.productName);
  const rowCount = packCount(row.productName);
  let sizeCount: boolean | null = null;
  if (labelCount != null && rowCount != null) sizeCount = labelCount === rowCount;
  else if (labelCount == null) sizeCount = null;
  else sizeCount = false;
  return {
    brand: norm(label.brand) !== '' && norm(label.brand) === norm(row.brand),
    name: namesMatch(label.productName, row.productName),
    sizeCount,
    actives: sameIngredients(label.actives, row.activeIngredients.map((item) => (
      item.strength ? `${item.name} ${item.strength}` : item.name
    ))),
    inactives: sameIngredients(label.inactives, row.inactiveIngredients.map((item) => item.name)),
    labelCount: labelCount == null ? '' : sizePhrase(label.productName, labelCount) || String(labelCount),
    rowCount: rowCount == null ? '' : sizePhrase(row.productName, rowCount) || String(rowCount),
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
    .map((row) => ({ row, fields: score(label, row) }))
    .filter((item) => item.fields.brand && item.fields.name)
    .slice(0, 3);
  if (candidates.length === 0 || candidates.length > 2) return { action: 'skip' };
  if (candidates.length === 1 && allMatch(candidates[0].fields)) {
    return { action: 'auto', row: candidates[0].row, code };
  }
  return { action: 'propose', code, candidates, reason: reasonFor(candidates) };
}
