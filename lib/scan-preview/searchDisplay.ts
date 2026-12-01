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

function words(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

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

export function formMetaLabel(form: string | undefined): string {
  const bucket = formBucket(form);
  if (bucket === 'Other') {
    const raw = (form ?? '').replace(/\s+/g, ' ').trim();
    return raw;
  }
  return META_LABEL[bucket];
}

function stripLeadingBrand(title: string, brand: string): string {
  const brandWords = words(brand);
  const titleWords = words(title);
  if (brandWords.length === 0 || titleWords.length <= brandWords.length) return title;
  const matches = brandWords.every((word, index) => titleWords[index] === word);
  if (!matches) return title;
  const rest = title.trim().split(/\s+/).slice(brandWords.length).join(' ').replace(/^[\s,.:;\-–—]+/, '').trim();
  return rest;
}

function tameHeadline(title: string): string {
  let text = title.replace(/\(([^)]*)\)/g, (full, inner: string) => (
    inner.length > 22 || inner.includes(',') ? ' ' : full
  ));
  text = text
    .replace(/\b\d[\d,]*\s*(?:ct|count|capsules?|tablets?|softgels?|gummies|caplets?)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text;
}

export function searchCardTitle(record: Pick<RatingRecord, 'productName' | 'brand'>): string {
  const original = record.productName.replace(/\s+/g, ' ').trim();
  const stripped = stripLeadingBrand(original, record.brand);
  const tamed = tameHeadline(stripped || original);
  return tamed || original;
}

export function searchCardMeta(record: Pick<RatingRecord, 'productName' | 'form'>): string {
  const form = formMetaLabel(record.form);
  const count = record.productName.match(/\b(\d[\d,]*)\s*(?:ct|count|capsules?|tablets?|softgels?|gummies|caplets?)\b/i);
  const size = count ? `${count[1].replace(/,/g, '')} ct` : '';
  if (form && size) return `${form} · ${size}`;
  return form || size;
}
