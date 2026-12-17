import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';
import { publicCatalogFront } from '@/app/api/review-inbox/route';
import { displayIsBrandLogo, productImageAfterUndo, safeReviewFrontPath, type LogoRow } from '@/lib/scan/barcodePhotoSwap';
import type { ProductImage } from '@/lib/ratingRecord';

type PhotoAction = 'approve' | 'undo' | 'dismiss';

type LinkRow = {
  id: string;
  row_id: string;
  photo_status: string | null;
  front_photo_path: string | null;
  previous_product_image: unknown;
};

function asImage(value: unknown): ProductImage | null {
  if (!value || typeof value !== 'object') return null;
  return value as ProductImage;
}

export async function postLinkedPhoto(request: Request, injected?: {
  master: { id: string; email: string };
  admin: NonNullable<ReturnType<typeof adminClient>>;
}): Promise<Response> {
  const master = injected?.master ?? await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = injected?.admin ?? adminClient();
  if (!admin) return Response.json({ error: 'Photo swaps are unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { id?: string; action?: string };
  const action = body.action;
  if (!body.id || (action !== 'approve' && action !== 'undo' && action !== 'dismiss')) {
    return Response.json({ error: 'Missing photo decision.' }, { status: 400 });
  }
  const link = await admin
    .from('barcode_link_log')
    .select('id, row_id, photo_status, front_photo_path, previous_product_image')
    .eq('id', body.id)
    .maybeSingle();
  if (link.error || !link.data) return Response.json({ error: 'That link was not found.' }, { status: 404 });
  const row = link.data as LinkRow;
  const record = await admin
    .from('rating_records')
    .select('id, brand, "formulaId", "productImage", "userPhotos"')
    .eq('id', row.row_id)
    .maybeSingle();
  if (record.error || !record.data) return Response.json({ error: 'That product was not found.' }, { status: 404 });
  const logoRow: LogoRow = {
    id: row.row_id,
    brand: typeof record.data.brand === 'string' ? record.data.brand : '',
    formulaId: typeof record.data.formulaId === 'string' ? record.data.formulaId : row.row_id,
    productImage: asImage(record.data.productImage),
    userPhotos: Array.isArray(record.data.userPhotos) ? record.data.userPhotos as ProductImage[] : null,
  };
  if (action === 'approve') {
    if (row.photo_status !== 'available' || !row.front_photo_path || !safeReviewFrontPath(row.front_photo_path)) {
      return Response.json({ error: 'That scan photo is not waiting for review.' }, { status: 409 });
    }
    if (!displayIsBrandLogo(logoRow)) {
      return Response.json({ error: 'That row is not showing a brand logo.' }, { status: 409 });
    }
    const image = await publicCatalogFront(admin, row.row_id, row.front_photo_path);
    if (!image) return Response.json({ error: 'The scan photo could not be published.' }, { status: 503 });
    const saved = await admin.from('rating_records').update({ productImage: image }).eq('id', row.row_id);
    if (saved.error) return Response.json({ error: 'The product image could not be saved.' }, { status: 503 });
    const noted = await admin.from('barcode_link_log').update({
      photo_status: 'approved',
      previous_product_image: logoRow.productImage ?? null,
    }).eq('id', row.id).eq('photo_status', 'available');
    if (noted.error) return Response.json({ error: 'The photo decision could not be saved.' }, { status: 503 });
    await admin.from('barcode_link_photo_events').insert({
      link_id: row.id,
      row_id: row.row_id,
      action: 'approve' satisfies PhotoAction,
      actor: master.id,
    });
    return Response.json({ ok: true, status: 'approved' });
  }
  if (action === 'undo') {
    if (row.photo_status !== 'approved') {
      return Response.json({ error: 'That photo has not been applied.' }, { status: 409 });
    }
    const previous = productImageAfterUndo(row.previous_product_image);
    const saved = await admin.from('rating_records').update({ productImage: previous }).eq('id', row.row_id);
    if (saved.error) return Response.json({ error: 'The previous image could not be restored.' }, { status: 503 });
    const noted = await admin.from('barcode_link_log').update({ photo_status: 'available' }).eq('id', row.id).eq('photo_status', 'approved');
    if (noted.error) return Response.json({ error: 'The photo decision could not be saved.' }, { status: 503 });
    await admin.from('barcode_link_photo_events').insert({
      link_id: row.id,
      row_id: row.row_id,
      action: 'undo' satisfies PhotoAction,
      actor: master.id,
    });
    return Response.json({ ok: true, status: 'available', productImage: previous });
  }
  if (row.photo_status !== 'available') {
    return Response.json({ error: 'That scan photo is not waiting for review.' }, { status: 409 });
  }
  const noted = await admin.from('barcode_link_log').update({ photo_status: 'dismissed' }).eq('id', row.id).eq('photo_status', 'available');
  if (noted.error) return Response.json({ error: 'The photo decision could not be saved.' }, { status: 503 });
  await admin.from('barcode_link_photo_events').insert({
    link_id: row.id,
    row_id: row.row_id,
    action: 'dismiss' satisfies PhotoAction,
    actor: master.id,
  });
  return Response.json({ ok: true, status: 'dismissed' });
}

export async function POST(request: Request) {
  return postLinkedPhoto(request);
}
