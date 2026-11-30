import type { RatingRecord } from '@/lib/ratingRecord';
import { isParkedBrowseRecord } from '@/lib/scan-preview/parkedBrowseIds';

export type LabelMatchIdentity = {
  brand: string;
  productName: string;
  form: string;
};

const UNIT = new Set([
  'mg', 'mcg', 'ug', 'g', 'ml', 'oz', 'fl', 'iu', 'ct', 'count', 'counts',
  'pack', 'packs', 'bottle', 'bottles', 'value', 'ea', 'each',
]);

function norm(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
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

function pluralForm(form: string): string {
  const parts = form.split(' ');
  const last = parts[parts.length - 1] ?? '';
  let plural = last;
  if (last.endsWith('y') && last.length > 3) plural = `${last.slice(0, -1)}ies`;
  else if (last && !last.endsWith('s')) plural = `${last}s`;
  parts[parts.length - 1] = plural;
  return parts.join(' ');
}

function stripPhrase(text: string, phrase: string): string {
  if (!phrase) return text;
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`(^| )${escaped}(?= |$)`, 'g'), ' ');
}

function nameKey(productName: string, brand: string, form: string): string {
  let text = stripPhrase(norm(productName), norm(brand));
  const formKey = singularForm(form);
  if (formKey) {
    text = stripPhrase(text, formKey);
    text = stripPhrase(text, pluralForm(formKey));
  }
  const tokens = text.split(' ').filter((token) => token && !/^\d+$/.test(token) && !UNIT.has(token));
  if (!tokens.some((token) => /[a-z]/.test(token) && token.length >= 3)) return '';
  return tokens.join(' ');
}

/**
 * One real catalog row, or one pack of a single formula.
 * Brand, product-name key, and form must all match. A missing field, zero rows,
 * or more than one formula is not a match. This is not the comparable-list matcher.
 * Parked browse rows are not candidates. A barcode hit can still open a parked row.
 */
export function confidentCatalogMatch(
  records: RatingRecord[],
  identity: LabelMatchIdentity,
): RatingRecord | null {
  const brand = norm(identity.brand);
  const form = singularForm(identity.form);
  const key = nameKey(identity.productName, identity.brand, identity.form);
  if (!brand || !form || !key) return null;

  const candidates = records.filter((record) => {
    if (isParkedBrowseRecord(record)) return false;
    if (!record.brand || !record.productName || !record.form) return false;
    if (norm(record.brand) !== brand) return false;
    if (singularForm(record.form) !== form) return false;
    return nameKey(record.productName, record.brand, record.form) === key;
  });
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];

  const formulaIds = new Set(candidates.map((record) => record.formulaId ?? ''));
  if (formulaIds.size !== 1 || formulaIds.has('')) return null;
  return [...candidates].sort((a, b) => a.id.localeCompare(b.id))[0];
}
