/**
 * One-off copy of the three Dec 5 catalog fronts into the public product-photos bucket.
 * It does not update any other rating_records row or field.
 *
 * B-Complex Plus uses the tally frontPhotoPath.
 * Kids Gummy Vitamins and JOINT & MUSCLE SUPPORT have no tally pointer and no preview.
 * Their full-size review-inbox files from that scan are the source.
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and either SUPABASE_SERVICE_ROLE_KEY or,
 * for the copy only, NEXT_PUBLIC_SUPABASE_ANON_KEY while the narrow storage
 * policies for these three paths are in place. The database write is separate
 * and sets productImage only.
 */
import { createClient } from '@supabase/supabase-js';
import { catalogFrontProductImage, catalogFrontPublicUrl } from '../lib/scan/catalogFrontPhoto';

const ROWS = [
  {
    id: 'photo-766298018218',
    productName: 'B-Complex Plus',
    source: 'bc33f7ad-86fa-4593-ae53-d35c3e5daa9e/64781127-3518-4c7f-9745-6df925b68ca0/front',
  },
  {
    id: 'photo-0850042367926',
    productName: 'Kids Gummy Vitamins',
    source: 'bc33f7ad-86fa-4593-ae53-d35c3e5daa9e/42d20b48-0257-4c8e-bc7b-2aa0e8ba0907/front',
  },
  {
    id: 'photo-868663000009',
    productName: 'JOINT & MUSCLE SUPPORT',
    source: 'e1bc47e9-2dc5-4579-92b7-b143e67acfdc/9149ed92-0bfe-4c4d-957a-a9a605fe264e/front',
  },
] as const;

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  if (!url || !key) throw new Error('Supabase URL and key are required');
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  for (const row of ROWS) {
    const dest = `${row.id}/front`;
    const downloaded = await admin.storage.from('review-inbox').download(row.source);
    if (downloaded.error || !downloaded.data) {
      throw new Error(`${row.id} download failed: ${downloaded.error?.message ?? 'empty'}`);
    }
    const uploaded = await admin.storage.from('product-photos').upload(dest, downloaded.data, {
      contentType: downloaded.data.type.startsWith('image/') ? downloaded.data.type : 'image/jpeg',
      upsert: true,
    });
    if (uploaded.error) throw new Error(`${row.id} upload failed: ${uploaded.error.message}`);
    const image = catalogFrontProductImage(catalogFrontPublicUrl(url, row.id) ?? '');
    if (!image) throw new Error(`${row.id} public url was rejected`);
    console.log(JSON.stringify({ id: row.id, productName: row.productName, bytes: downloaded.data.size, productImage: image }));
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : 'backfill failed');
  process.exit(1);
});
