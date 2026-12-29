import { adminClient } from '@/lib/supabase/serverAuth';
import { dogCatalogPayload } from '@/lib/scan/dog/dogCatalogData';
import { mergeDogCatalogRows, type DogCatalogRow } from '@/lib/scan/dog/dogCatalogStore';

export async function GET() {
  const payload = dogCatalogPayload();
  const admin = adminClient();
  if (!admin) {
    return Response.json(payload, { headers: { 'Cache-Control': 'no-store' } });
  }
  const rows = await admin
    .from('dog_catalog_products')
    .select('id, published, overlay_of, brand, name, form, size_or_count, category, barcode, barcode_counts, barcode_count_numbers, image_url, ingredients_verbatim, ingredients, grade, grade_before_dose_check, why, dose_check')
    .eq('published', true);
  const merged = rows.error ? payload : mergeDogCatalogRows(payload, (rows.data ?? []) as DogCatalogRow[]);
  return Response.json(merged, { headers: { 'Cache-Control': 'no-store' } });
}
