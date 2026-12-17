import type { ProductImage } from '@/lib/ratingRecord';
import { isBrandLogoImage, previewOverlayImage } from '@/lib/scan-preview/previewClient';

export type LogoRow = {
  id: string;
  brand?: string | null;
  formulaId?: string | null;
  productImage?: ProductImage | null;
  userPhotos?: ProductImage[] | null;
};

/** The image the product page shows is a brand mark file, such as colace-mark.png. */
export function displayIsBrandLogo(record: LogoRow): boolean {
  return isBrandLogoImage(previewOverlayImage({
    id: record.id,
    brand: record.brand ?? '',
    formulaId: record.formulaId ?? record.id,
    productImage: record.productImage ?? null,
    userPhotos: record.userPhotos ?? null,
  }));
}

export function displayImageUrl(record: LogoRow): string {
  return previewOverlayImage({
    id: record.id,
    brand: record.brand ?? '',
    formulaId: record.formulaId ?? record.id,
    productImage: record.productImage ?? null,
    userPhotos: record.userPhotos ?? null,
  })?.url ?? '';
}

/** Undo writes this value back. Null stays null. Any other stored image is returned unchanged. */
export function productImageAfterUndo(previous: unknown): ProductImage | null {
  if (previous == null) return null;
  if (!previous || typeof previous !== 'object') return null;
  const image = previous as ProductImage;
  if (typeof image.url !== 'string' || typeof image.source !== 'string' || typeof image.verifiedSku !== 'boolean') return null;
  return image;
}

export function safeReviewFrontPath(path: string): boolean {
  return /^[0-9a-fA-F-]{8,64}\/[0-9a-fA-F-]{8,64}\/front$/.test(path);
}

const COUNT_TAIL = /\s+(\d+\s+(?:liquid[- ]filled\s+)?(?:capsules?|tablets?|gummies|softgels?|chewables?|lozenges?|packets?|count|ct))\s*$/i;

export function splitCount(productName: string): { title: string; count: string } {
  const match = productName.match(COUNT_TAIL);
  if (!match || match.index == null) return { title: productName, count: '' };
  return { title: productName.slice(0, match.index).trim(), count: match[1] };
}

export function formatLinkedBarcode(code: string): string {
  const digits = code.replace(/\D/g, '');
  if (digits.length === 12) return `${digits[0]} ${digits.slice(1, 6)} ${digits.slice(6, 11)} ${digits[11]}`;
  if (digits.length === 13) return `${digits[0]} ${digits.slice(1, 7)} ${digits.slice(7)}`;
  return digits || code;
}
