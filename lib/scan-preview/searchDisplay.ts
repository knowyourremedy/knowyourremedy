import type { RatingRecord } from '@/lib/ratingRecord';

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
  const brandWords = brand.trim().split(/[^A-Za-z0-9+]+/).filter(Boolean);
  if (brandWords.length === 0) return title;
  let rest = title.trim();
  for (const word of brandWords) {
    const pattern = new RegExp(`^${escapeRegExp(word)}(?=$|[^A-Za-z0-9+])`, 'i');
    if (!pattern.test(rest)) return title;
    rest = rest.replace(pattern, '').replace(/^[\s,.:;&\-–—/·]+/, '');
  }
  const cleaned = rest.replace(/^[\s,.:;&\-–—/·]+/, '').trim();
  return cleaned || title;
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

export function searchCardLine(record: Pick<RatingRecord, 'productName' | 'brand' | 'form'>): string {
  const brand = record.brand.replace(/\s+/g, ' ').trim();
  const meta = searchCardMeta(record);
  if (brand && meta) return `${brand} · ${meta}`;
  return brand || meta;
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
  if (brandLower === q) return 0;
  if (brandLower.startsWith(q)) return 1;
  if (brandWords.some((word) => word.startsWith(q))) return 2;
  if (brandLower.includes(q)) return 3;
  const title = searchCardTitle(record).toLowerCase();
  const full = `${record.productName} ${title}`.toLowerCase();
  if (title.startsWith(q) || record.productName.trim().toLowerCase().startsWith(q)) return 4;
  if (searchWords(full).some((word) => word.startsWith(q))) return 5;
  return 6;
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
