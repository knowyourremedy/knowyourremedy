import { splitLockedCompound } from '@/lib/scan/instantGrade';

export const TALLY_FRONT_CAP = 80 * 1024;

export const TALLY_CATEGORIES = [
  'Pain & Fever',
  'Cold & Flu',
  'Allergies',
  'Digestive',
  'Sleep',
  'Immune Support',
  'Eye & Ear',
  'First Aid',
  'Vitamins',
  'Prenatal',
  'Herbs',
] as const;

export type TallyVerdict = 'clean' | 'caution' | 'avoid';

export type TallyPayload = {
  brandName: string;
  productName: string;
  barcode: string;
  dosageForm: string;
  packCount: string;
  strength: string;
  facts: string[];
  inactiveIngredients: string[];
  suggestedCategory: string;
  verdict: TallyVerdict | null;
  blocked: string[];
  front: string | null;
  /** Storage key of the full-size front file in the review-inbox bucket. The thumbnail stays on `front`. */
  frontPhotoPath: string | null;
  capturedAt: string;
  source: '' | 'camera' | 'screenshot';
};

export type TallyCaptureInput = {
  brandName?: string;
  productName?: string;
  barcode?: string;
  dosageForm?: string;
  packCount?: string;
  strength?: string;
  facts?: readonly string[];
  inactiveIngredients?: readonly string[];
  suggestedCategory?: string;
  verdict?: string | null;
  blocked?: readonly string[];
  front?: string | null;
  frontPhotoPath?: string | null;
  capturedAt?: string;
  source?: string | null;
};

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function lines(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => text(item)).filter(Boolean);
}

function verdictOf(value: unknown): TallyVerdict | null {
  return value === 'clean' || value === 'caution' || value === 'avoid' ? value : null;
}

function sourceOf(value: unknown): '' | 'camera' | 'screenshot' {
  return value === 'camera' || value === 'screenshot' ? value : '';
}

function squashName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Barcode rows share one tally key. Rows with no barcode share a key only when brand and product name match. */
export function tallyDedupeKey(barcode: string, brand: string, productName: string): string | null {
  const digits = barcode.replace(/\D/g, '');
  if (digits.length >= 8) return `upc:${digits}`;
  const brandKey = squashName(brand);
  const nameKey = squashName(productName);
  if (!brandKey && !nameKey) return null;
  return `name:${brandKey}|${nameKey}`;
}

export function capTallyFront(front: string | null | undefined): string | null {
  if (!front || !front.startsWith('data:image/')) return null;
  if (front.length > TALLY_FRONT_CAP) return null;
  return front;
}

/** A review-inbox object key. Rejects traversal and empty values. */
export function tallyFrontStoragePath(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const path = value.trim();
  if (!path || path.length > 500 || path.includes('..') || path.startsWith('/') || path.includes('\\')) return null;
  if (!/^[\w./-]+$/.test(path)) return null;
  return path;
}

export function tallyPayloadFromCapture(input: TallyCaptureInput, now = new Date().toISOString()): TallyPayload {
  return {
    brandName: text(input.brandName),
    productName: text(input.productName),
    barcode: text(input.barcode).replace(/\s+/g, ''),
    dosageForm: text(input.dosageForm),
    packCount: text(input.packCount),
    strength: text(input.strength),
    facts: lines(input.facts),
    inactiveIngredients: lines(input.inactiveIngredients),
    suggestedCategory: text(input.suggestedCategory),
    verdict: verdictOf(input.verdict),
    blocked: lines(input.blocked),
    front: capTallyFront(input.front),
    frontPhotoPath: tallyFrontStoragePath(input.frontPhotoPath),
    capturedAt: text(input.capturedAt) || now,
    source: sourceOf(input.source),
  };
}

export function parseTallyPayload(value: unknown): TallyPayload | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Partial<TallyPayload>;
  const payload = tallyPayloadFromCapture({
    brandName: row.brandName,
    productName: row.productName,
    barcode: row.barcode,
    dosageForm: row.dosageForm,
    packCount: row.packCount,
    strength: row.strength,
    facts: row.facts,
    inactiveIngredients: row.inactiveIngredients,
    suggestedCategory: row.suggestedCategory,
    verdict: row.verdict,
    blocked: row.blocked,
    front: row.front,
    frontPhotoPath: row.frontPhotoPath,
    capturedAt: row.capturedAt,
    source: row.source,
  }, '');
  if (!payload.capturedAt && tallySubstance(payload) === 0) return null;
  return payload;
}

export function tallySubstance(payload: TallyPayload): number {
  return [
    payload.brandName,
    payload.productName,
    payload.barcode,
    payload.dosageForm,
    payload.packCount,
    payload.strength,
    payload.suggestedCategory,
  ].filter(Boolean).length + payload.facts.length + payload.inactiveIngredients.length + (payload.front ? 1 : 0);
}

/** Keep a saved label when a later scan has nothing to add. */
export function mergeTallyPayload(existing: unknown, next: TallyPayload): TallyPayload {
  const prior = parseTallyPayload(existing);
  if (!prior) return next;
  if (tallySubstance(next) === 0) return prior;
  return {
    brandName: next.brandName || prior.brandName,
    productName: next.productName || prior.productName,
    barcode: next.barcode || prior.barcode,
    dosageForm: next.dosageForm || prior.dosageForm,
    packCount: next.packCount || prior.packCount,
    strength: next.strength || prior.strength,
    facts: next.facts.length > 0 ? next.facts : prior.facts,
    inactiveIngredients: next.inactiveIngredients.length > 0 ? next.inactiveIngredients : prior.inactiveIngredients,
    suggestedCategory: next.suggestedCategory || prior.suggestedCategory,
    verdict: next.inactiveIngredients.length > 0 || next.verdict ? next.verdict : prior.verdict,
    blocked: next.inactiveIngredients.length > 0 ? next.blocked : prior.blocked,
    front: next.front || prior.front,
    frontPhotoPath: next.frontPhotoPath || prior.frontPhotoPath,
    capturedAt: next.capturedAt || prior.capturedAt,
    source: next.source || prior.source,
  };
}

export function publishLinesFromInactive(lines: readonly string[]): string[] {
  return lines.flatMap((line) => splitLockedCompound(line) ?? [line]);
}

export type TallyPublishRequest = {
  upc: string;
  brand: string;
  productName: string;
  category: string;
  form: string;
  packCount: string;
  actives: string;
  inactiveLines: string;
};

function named(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function tallyToPublishRequest(
  payload: TallyPayload | null,
  fallback: {
    brandName?: string | null;
    productName?: string | null;
    barcode?: string | null;
    brand_name?: string | null;
    product_name?: string | null;
  },
): TallyPublishRequest {
  const source = payload ?? tallyPayloadFromCapture({});
  const facts = source.facts.length > 0 ? source.facts : (source.strength ? [source.strength] : []);
  return {
    upc: (named(source.barcode) || named(fallback.barcode)).replace(/\s+/g, ''),
    brand: named(source.brandName) || named(fallback.brandName) || named(fallback.brand_name),
    productName: named(source.productName) || named(fallback.productName) || named(fallback.product_name),
    category: source.suggestedCategory,
    form: source.dosageForm,
    packCount: source.packCount,
    actives: facts.join('\n'),
    inactiveLines: publishLinesFromInactive(source.inactiveIngredients).join('\n'),
  };
}

export function tallyStatusAfterPublish(destination: string | null | undefined): 'added' | null {
  return destination === 'published' ? 'added' : null;
}
