import type { IngredientFlag, ProductImage } from '@/lib/ratingRecord';

/** Public bucket for a front photo on a brand-new catalog row. Review-inbox stays private. */
export const CATALOG_FRONT_BUCKET = 'product-photos';

/** Stable 8-hex suffix so two raw ids that slug the same way stay apart. */
function shortIdHash(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Middle segment of a shopper front key.
 * Lowercase, and every character outside [a-z0-9-] becomes a dash, so the key has no dots or slashes.
 */
export function shopperFrontSlug(ratingId: string): string {
  const safe = ratingId.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 80);
  return `${safe || 'row'}-${shortIdHash(ratingId)}`;
}

/**
 * Object key for a public front.
 * A new `photo-<upc>` row keeps `photo-<upc>/front`.
 * Any other id, including underscores and capitals, becomes `shopper/<slug>-<hash>/front`.
 */
export function catalogFrontObjectPath(ratingId: string): string | null {
  if (!ratingId || ratingId.length > 200) return null;
  if (/^photo-\d{8,14}$/.test(ratingId)) return `${ratingId}/front`;
  const slug = shopperFrontSlug(ratingId);
  if (slug.includes('.') || slug.includes('/')) return null;
  return `shopper/${slug}/front`;
}

export function catalogFrontPublicUrl(supabaseUrl: string, ratingId: string): string | null {
  const path = catalogFrontObjectPath(ratingId);
  const base = supabaseUrl.trim().replace(/\/+$/, '');
  if (!path || !/^https:\/\//.test(base)) return null;
  return `${base}/storage/v1/object/public/${CATALOG_FRONT_BUCKET}/${path}`;
}

/** Query suffix so a second approval of the same object is not a stale cached image. */
export function cacheBustPublicUrl(url: string, version: string): string {
  const stamp = version.replace(/[^a-zA-Z0-9-]/g, '');
  const base = url.split('?')[0];
  return stamp ? `${base}?v=${stamp}` : base;
}

/**
 * Search and the product page show a stored photo only when `verifiedSku` is true.
 * Master publish is the catalog shot for that new barcode, so the flag is true.
 */
const CATALOG_FRONT_MARKER = `/storage/v1/object/public/${CATALOG_FRONT_BUCKET}/photo-`;
const SHOPPER_FRONT_MARKER = `/storage/v1/object/public/${CATALOG_FRONT_BUCKET}/shopper/`;

export function isCatalogFrontUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  return trimmed.startsWith('https://') && trimmed.includes(CATALOG_FRONT_MARKER) && !trimmed.includes('..');
}

export function catalogFrontProductImage(url: string): ProductImage | null {
  const trimmed = url.trim();
  if (!isCatalogFrontUrl(trimmed)) return null;
  return { url: trimmed, source: 'catalog', verifiedSku: true };
}

export function isShopperFrontUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  return trimmed.startsWith('https://') && trimmed.includes(SHOPPER_FRONT_MARKER) && !trimmed.includes('..');
}

/** Master-approved shopper front. `verifiedSku` is what lets the product page show it. */
export function shopperFrontProductImage(url: string): ProductImage | null {
  const trimmed = url.trim();
  if (!isShopperFrontUrl(trimmed)) return null;
  return { url: trimmed, source: 'shopper-scan', verifiedSku: true };
}

export function publishedFrontImage(url: string): ProductImage | null {
  return catalogFrontProductImage(url) ?? shopperFrontProductImage(url);
}

/** Catalog pack photo for a history or search card. A letter tile and a scan thumb are not this. */
export function catalogHistoryFront(
  record: { productImage?: ProductImage | null } | null | undefined,
): string {
  const image = record?.productImage;
  if (!image || image.verifiedSku !== true) return '';
  if (image.source === 'catalog' && isCatalogFrontUrl(image.url)) return image.url;
  if (image.source === 'shopper-scan' && isShopperFrontUrl(image.url)) return image.url;
  return '';
}

export type PublishedRatingInsert = {
  id: string;
  productName: string;
  brand: string;
  category: string;
  barcode: string;
  form: string;
  recordStatus: 'provisional-pending-review';
  activeIngredients: { name: string; strength?: string }[];
  inactiveIngredients: IngredientFlag[];
  verdict: string;
  honestNote: string | null;
  retailers: [];
  sourcesGeneral: string[];
  productImage?: ProductImage;
};

/**
 * Fields for one insert of a new catalog row.
 * Callers insert this object. They do not update `rating_records`.
 */
export function publishedRatingInsert(row: PublishedRatingInsert): PublishedRatingInsert {
  return {
    ...row,
    recordStatus: 'provisional-pending-review',
    retailers: [],
  };
}
