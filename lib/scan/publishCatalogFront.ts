import type { SupabaseClient } from '@supabase/supabase-js';
import type { ProductImage } from '@/lib/ratingRecord';
import {
  CATALOG_FRONT_BUCKET,
  catalogFrontObjectPath,
  catalogFrontPublicUrl,
  publishedFrontImage,
} from '@/lib/scan/catalogFrontPhoto';

/** Copy a private review-inbox front into the public product-photos bucket. */
export async function publicCatalogFront(
  admin: SupabaseClient,
  ratingId: string,
  frontPath: string,
): Promise<ProductImage | null> {
  const objectPath = catalogFrontObjectPath(ratingId);
  const publicUrl = catalogFrontPublicUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', ratingId);
  if (!objectPath || !publicUrl) return null;
  const downloaded = await admin.storage.from('review-inbox').download(frontPath);
  if (downloaded.error || !downloaded.data) {
    console.error('catalog front download failed', downloaded.error?.message ?? 'empty');
    return null;
  }
  const contentType = downloaded.data.type.startsWith('image/') ? downloaded.data.type : 'image/jpeg';
  const uploaded = await admin.storage.from(CATALOG_FRONT_BUCKET).upload(objectPath, downloaded.data, {
    contentType,
    upsert: true,
  });
  if (uploaded.error) {
    console.error('catalog front upload failed', uploaded.error.message);
    return null;
  }
  return publishedFrontImage(publicUrl);
}
