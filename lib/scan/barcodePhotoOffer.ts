import type { SupabaseClient } from '@supabase/supabase-js';
import { displayIsBrandLogo, safeReviewFrontPath, type LogoRow } from '@/lib/scan/barcodePhotoSwap';
import type { ProductImage } from '@/lib/ratingRecord';

/** After a barcode is written, keep the shopper front when that row is still showing a brand logo. */
export async function recordLogoFrontOffer(
  admin: SupabaseClient,
  input: { rowId: string; barcode: string; source: string; frontPath: string | null },
): Promise<void> {
  if (!input.frontPath || !safeReviewFrontPath(input.frontPath)) return;
  const record = await admin
    .from('rating_records')
    .select('id, brand, "formulaId", "productImage", "userPhotos"')
    .eq('id', input.rowId)
    .maybeSingle();
  if (record.error || !record.data) return;
  const row: LogoRow = {
    id: String(record.data.id ?? input.rowId),
    brand: typeof record.data.brand === 'string' ? record.data.brand : '',
    formulaId: typeof record.data.formulaId === 'string' ? record.data.formulaId : input.rowId,
    productImage: (record.data.productImage ?? null) as ProductImage | null,
    userPhotos: Array.isArray(record.data.userPhotos) ? record.data.userPhotos as ProductImage[] : null,
  };
  if (!displayIsBrandLogo(row)) return;
  const latest = await admin
    .from('barcode_link_log')
    .select('id')
    .eq('row_id', input.rowId)
    .eq('barcode', input.barcode)
    .eq('source', input.source)
    .is('photo_status', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (latest.error || !latest.data?.id) return;
  await admin
    .from('barcode_link_log')
    .update({ front_photo_path: input.frontPath, photo_status: 'available' })
    .eq('id', String(latest.data.id))
    .is('photo_status', null)
    .maybeSingle();
}
