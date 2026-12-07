import type { IngredientFlag, ProductImage } from '@/lib/ratingRecord';

/** Public bucket for a front photo on a brand-new catalog row. Review-inbox stays private. */
export const CATALOG_FRONT_BUCKET = 'product-photos';

/**
 * Object key for a new `photo-<upc>` publish.
 * Any other id, including an existing catalog id, has no public path.
 */
export function catalogFrontObjectPath(ratingId: string): string | null {
  if (!/^photo-\d{8,14}$/.test(ratingId)) return null;
  return `${ratingId}/front`;
}

export function catalogFrontPublicUrl(supabaseUrl: string, ratingId: string): string | null {
  const path = catalogFrontObjectPath(ratingId);
  const base = supabaseUrl.trim().replace(/\/+$/, '');
  if (!path || !/^https:\/\//.test(base)) return null;
  return `${base}/storage/v1/object/public/${CATALOG_FRONT_BUCKET}/${path}`;
}

/**
 * Search and the product page show a stored photo only when `verifiedSku` is true.
 * Master publish is the catalog shot for that new barcode, so the flag is true.
 */
const CATALOG_FRONT_MARKER = `/storage/v1/object/public/${CATALOG_FRONT_BUCKET}/photo-`;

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

/** Catalog pack photo for a history or search card. A letter tile and a scan thumb are not this. */
export function catalogHistoryFront(
  record: { productImage?: ProductImage | null } | null | undefined,
): string {
  const image = record?.productImage;
  if (!image || image.verifiedSku !== true || image.source !== 'catalog') return '';
  return isCatalogFrontUrl(image.url) ? image.url : '';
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
