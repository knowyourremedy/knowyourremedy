import type { ProductImage, RatingRecord } from '@/lib/ratingRecord';
import { canonicalBrand } from '@/lib/scan/brandNames';
import { assignedBrandLogo, catalogProductPhoto } from '@/lib/scan-preview/previewClient';

export type BrandThumbRecord = Pick<RatingRecord, 'id' | 'brand'> & {
  formulaId?: string;
  productImage?: ProductImage | null;
  userPhotos?: ProductImage[] | null;
};

export function brandThumbKey(brand: string): string {
  return canonicalBrand(brand).replace(/\s+/g, ' ').trim().toLocaleLowerCase();
}

function byId(a: BrandThumbRecord, b: BrandThumbRecord): number {
  return a.id.localeCompare(b.id, undefined, { numeric: true });
}

/**
 * One thumbnail per brand for the collapsed Search row.
 * A brand logo wins anywhere in the catalog. Otherwise the photo from the
 * lowest id. Letter tiles stay out so the row can keep its monogram.
 */
export function canonicalBrandThumbnails(
  records: readonly BrandThumbRecord[],
): Map<string, ProductImage> {
  const byBrand = new Map<string, BrandThumbRecord[]>();
  for (const record of records) {
    const key = brandThumbKey(record.brand);
    if (!key) continue;
    const list = byBrand.get(key) ?? [];
    list.push(record);
    byBrand.set(key, list);
  }
  const thumbs = new Map<string, ProductImage>();
  for (const [key, list] of byBrand) {
    const ordered = [...list].sort(byId);
    const logo = ordered.map((record) => assignedBrandLogo(record)).find((image) => image?.url);
    if (logo) {
      thumbs.set(key, logo);
      continue;
    }
    const photo = ordered.map((record) => catalogProductPhoto(record)).find((image) => image?.url);
    if (photo) thumbs.set(key, photo);
  }
  return thumbs;
}
