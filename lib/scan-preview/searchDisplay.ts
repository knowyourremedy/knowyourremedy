import type { RatingRecord } from '@/lib/ratingRecord';
import { stripLeadingBrand as stripSharedBrand } from '@/lib/scan/displayName';

export const FORM_BUCKETS = [
  'Capsules',
  'Caplets',
  'Tablets',
  'Softgels & Gels',
  'Liquid & Drops',
  'Gummies & Chews',
  'Powder',
  'Other',
] as const;

export type FormBucket = (typeof FORM_BUCKETS)[number];

const META_LABEL: Record<FormBucket, string> = {
  Capsules: 'Capsules',
  Caplets: 'Caplets',
  Tablets: 'Tablets',
  'Softgels & Gels': 'Softgels',
  'Liquid & Drops': 'Liquid',
  'Gummies & Chews': 'Gummies',
  Powder: 'Powder',
  Other: 'Other',
};

export function formBucket(form: string | undefined): FormBucket {
  const text = (form ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return 'Other';
  if (/\b(gummies|gummy|chewables?|chews?|lozenges?|melts?|pastilles?)\b/.test(text) || text.includes('chewable')) {
    return 'Gummies & Chews';
  }
  if (/\b(softgels?|gelcaps?|liquid gels?|liquid softgels?|liqui gels?)\b/.test(text) || /\bgel\b/.test(text)) {
    return 'Softgels & Gels';
  }
  if (/\b(powders?|drink mix|packets?)\b/.test(text)) return 'Powder';
  if (text.includes('capsule')) return 'Capsules';
  if (text.includes('caplet')) return 'Caplets';
  if (text.includes('tablet')) return 'Tablets';
  if (/\b(liquids?|drops|syrups?|tinctures?|elixirs?|suspensions?|sprays?|oral solution)\b/.test(text)) {
    return 'Liquid & Drops';
  }
  return 'Other';
}

export function formChipLabel(bucket: FormBucket): string {
  return META_LABEL[bucket];
}

export function formMetaLabel(form: string | undefined): string {
  const bucket = formBucket(form);
  if (bucket === 'Other') {
    const raw = (form ?? '').replace(/\s+/g, ' ').trim();
    return raw;
  }
  return META_LABEL[bucket];
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripTrailingPunctuation(value: string): string {
  return value.replace(/[\s,.\-–—/·(]+$/g, '').trim();
}

function stripLeadingBrand(title: string, brand: string): string {
  const shared = stripSharedBrand(title, brand);
  if (shared !== title.trim()) return shared;
  const brandWords = brand.trim().split(/[^A-Za-z0-9+]+/).filter(Boolean);
  if (brandWords.length === 0) return title;
  let rest = title.trim();
  for (const word of brandWords) {
    const pattern = new RegExp(`^${escapeRegExp(word)}(?=$|[^A-Za-z0-9+])`, 'i');
    if (!pattern.test(rest)) return title;
    rest = rest.replace(pattern, '').replace(/^[\s,.:;&\-–—/·]+/, '');
  }
  const cleaned = rest.replace(/^[\s,.:;&\-–—/·]+/, '').trim();
  const alphanumeric = cleaned.replace(/[^0-9A-Za-z]/g, '');
  if (alphanumeric.length < 2) return title.trim();
  return cleaned;
}

function tameHeadline(title: string): string {
  let text = title.replace(/\(([^)]*)\)/g, (full, inner: string) => (
    inner.length > 22 || inner.includes(',') ? ' ' : full
  ));
  text = text.replace(/,?\s*\b\d[\d,]*\s*(?:ct|count|capsules?|tablets?|softgels?|gummies|caplets?)\b/gi, ' ');
  return stripTrailingPunctuation(text.replace(/\s+/g, ' ').trim());
}

function stripTrailingForm(title: string, formLabel: string): string {
  const label = formLabel.trim();
  if (!label || label.toLowerCase() === 'other') return title;
  const pattern = new RegExp(`\\s+${escapeRegExp(label)}s?$`, 'i');
  const next = stripTrailingPunctuation(title.replace(pattern, ''));
  return next || title;
}

function isTitleFragment(title: string): boolean {
  const bare = title.replace(/[()\s]/g, '');
  if (bare.length < 4) return true;
  return /^\(?\d+(?:\.\d+)?\s*(?:fl\.?\s*)?(?:oz|ml|mg|mcg|g|ct)\)?$/i.test(title.trim());
}

export function searchCardTitle(record: Pick<RatingRecord, 'productName' | 'brand' | 'form'>): string {
  const original = record.productName.replace(/\s+/g, ' ').trim();
  const stripped = stripLeadingBrand(original, record.brand);
  const tamed = tameHeadline(stripped || original);
  const withoutForm = stripTrailingForm(tamed || original, formMetaLabel(record.form));
  if (!withoutForm || isTitleFragment(withoutForm)) return stripped && !isTitleFragment(stripped) ? stripped : original;
  return withoutForm;
}

const SOLID_FORM = /\b(?:tablets?|caplets?|capsules?|softgels?|gelcaps?|gummies|gummy|chewables?|chews?|lozenges?|pastilles?)\b/i;

/** Product title on line 1. Brand and form on line 2, without repeating the form. */
export function searchRowLines(record: Pick<RatingRecord, 'productName' | 'brand' | 'form'>): { title: string; detail: string } {
  const title = searchCardTitle(record) || record.productName.replace(/\s+/g, ' ').trim();
  const brand = record.brand.replace(/\s+/g, ' ').trim();
  const meta = formMetaLabel(record.form).replace(/\s+/g, ' ').trim();
  const titleFold = title.toLowerCase();
  const metaFold = meta.toLowerCase();
  const already = !meta || metaFold === 'other' || titleFold === metaFold || titleFold.includes(metaFold);
  const conflict = Boolean(meta) && SOLID_FORM.test(title) && SOLID_FORM.test(meta) && !titleFold.includes(metaFold);
  const formBit = already || conflict ? '' : meta;
  return { title, detail: [brand, formBit].filter(Boolean).join(' · ') };
}

export function searchCardLine(record: Pick<RatingRecord, 'productName' | 'brand' | 'form'>): string {
  const brand = record.brand.replace(/\s+/g, ' ').trim();
  const meta = searchCardMeta(record);
  if (brand && meta) return `${brand} · ${meta}`;
  return brand || meta;
}

export type BrandSearchGroup<T> = {
  brand: string;
  items: T[];
};

/** Every matching item stays in a brand group. Groups and items are A–Z. No display cap. */
export function groupSearchByBrand<T extends Pick<RatingRecord, 'brand' | 'productName' | 'form'>>(
  items: readonly T[],
): BrandSearchGroup<T>[] {
  const buckets = new Map<string, { brand: string; items: T[] }>();
  for (const item of items) {
    const brand = item.brand.replace(/\s+/g, ' ').trim() || 'Other';
    const key = brand.toLocaleLowerCase();
    const bucket = buckets.get(key) ?? { brand, items: [] };
    bucket.items.push(item);
    buckets.set(key, bucket);
  }
  return [...buckets.values()]
    .map((bucket) => ({
      brand: bucket.brand,
      items: [...bucket.items].sort((a, b) =>
        searchCardTitle(a).localeCompare(searchCardTitle(b), undefined, { sensitivity: 'base', numeric: true }),
      ),
    }))
    .sort((a, b) => a.brand.localeCompare(b.brand, undefined, { sensitivity: 'base', numeric: true }));
}

export function compareSearchCards(
  a: Pick<RatingRecord, 'productName' | 'brand' | 'form'>,
  b: Pick<RatingRecord, 'productName' | 'brand' | 'form'>,
): number {
  const brand = (a.brand || '').localeCompare(b.brand || '', undefined, { sensitivity: 'base', numeric: true });
  if (brand !== 0) return brand;
  return searchCardTitle(a).localeCompare(searchCardTitle(b), undefined, { sensitivity: 'base', numeric: true });
}

function searchWords(value: string): string[] {
  return value.toLowerCase().split(/[^a-z0-9+]+/).filter(Boolean);
}

/** Lower numbers are closer to the typed query. An empty query has no tier. */
export function searchRelevanceTier(
  record: Pick<RatingRecord, 'productName' | 'brand' | 'form'>,
  query: string,
): number {
  const q = query.trim().toLowerCase();
  if (!q) return 0;
  const brandLower = (record.brand || '').trim().toLowerCase();
  const brandWords = searchWords(brandLower);
  if (brandLower === q || brandLower.startsWith(q)) return 0;
  if (brandWords.some((word) => word.startsWith(q))) return 1;
  const title = searchCardTitle(record).toLowerCase();
  const full = `${record.productName} ${title}`.toLowerCase();
  const titleWords = searchWords(full);
  if (title.startsWith(q) || record.productName.trim().toLowerCase().startsWith(q) || titleWords.some((word) => word.startsWith(q))) {
    return 2;
  }
  return 3;
}

export function brandStartsWithQuery(brand: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return false;
  const brandLower = brand.trim().toLowerCase();
  return brandLower === q || brandLower.startsWith(q);
}

/** Brand-prefix hits stay ahead of description matches, then each group sorts by relevance and A–Z. */
export function orderBySearchRelevance<T extends Pick<RatingRecord, 'id' | 'productName' | 'brand' | 'form'>>(
  items: readonly T[],
  query: string,
): T[] {
  const q = query.trim().toLowerCase();
  const seen = new Set<string>();
  const unique: T[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    unique.push(item);
  }
  if (!q) return unique.sort((a, b) => compareSearchCards(a, b));
  const prefix: T[] = [];
  const rest: T[] = [];
  for (const item of unique) {
    if (brandStartsWithQuery(item.brand, q)) prefix.push(item);
    else rest.push(item);
  }
  prefix.sort((a, b) => compareSearchCards(a, b));
  rest.sort((a, b) => compareSearchResults(a, b, q));
  return [...prefix, ...rest];
}

export function compareSearchResults(
  a: Pick<RatingRecord, 'productName' | 'brand' | 'form'>,
  b: Pick<RatingRecord, 'productName' | 'brand' | 'form'>,
  query: string,
): number {
  const q = query.trim();
  if (q) {
    const tier = searchRelevanceTier(a, q) - searchRelevanceTier(b, q);
    if (tier !== 0) return tier;
  }
  return compareSearchCards(a, b);
}

export function searchCardMeta(record: Pick<RatingRecord, 'productName' | 'form'>): string {
  const form = formMetaLabel(record.form);
  const count = record.productName.match(/\b(\d[\d,]*)\s*(?:ct|count|capsules?|tablets?|softgels?|gummies|caplets?)\b/i);
  const size = count ? `${count[1].replace(/,/g, '')} ct` : '';
  if (form && size) return `${form} · ${size}`;
  return form || size;
}
