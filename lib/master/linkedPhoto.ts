import type { SupabaseClient } from '@supabase/supabase-js';
import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';
import { publicCatalogFront } from '@/lib/scan/publishCatalogFront';
import { cacheBustPublicUrl, catalogFrontPublicUrl } from '@/lib/scan/catalogFrontPhoto';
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

function changedCount(result: { data: { id: string }[] | null; error: { message?: string } | null }): number | null {
  if (result.error) return null;
  return result.data?.length ?? 0;
}

async function claimPhoto(
  admin: SupabaseClient,
  id: string,
  from: string,
  patch: Record<string, unknown>,
): Promise<number | null> {
  const claimed = await admin
    .from('barcode_link_log')
    .update(patch)
    .eq('id', id)
    .eq('photo_status', from)
    .select('id');
  return changedCount(claimed);
}

async function revertPhoto(
  admin: SupabaseClient,
  id: string,
  status: string,
  previous: unknown,
): Promise<void> {
  await admin.from('barcode_link_log').update({
    photo_status: status,
    previous_product_image: previous,
  }).eq('id', id);
}

async function logPhotoEvent(
  admin: SupabaseClient,
  row: LinkRow,
  action: PhotoAction,
  actor: string,
): Promise<boolean> {
  const logged = await admin.from('barcode_link_photo_events').insert({
    link_id: row.id,
    row_id: row.row_id,
    action,
    actor,
  });
  return !logged.error;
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
  const storedPrevious = row.previous_product_image ?? null;
  if (action === 'approve') {
    if (row.photo_status !== 'available' || !row.front_photo_path || !safeReviewFrontPath(row.front_photo_path)) {
      return Response.json({ error: 'That scan photo is not waiting for review.' }, { status: 409 });
    }
    if (!displayIsBrandLogo(logoRow)) {
      return Response.json({ error: 'That row is not showing a brand logo.' }, { status: 409 });
    }
    const claimed = await claimPhoto(admin, row.id, 'available', {
      photo_status: 'approved',
      previous_product_image: logoRow.productImage ?? null,
    });
    if (claimed == null) return Response.json({ error: 'The photo decision could not be saved.' }, { status: 503 });
    if (claimed !== 1) return Response.json({ error: 'That scan photo is not waiting for review.' }, { status: 409 });
    const published = await publicCatalogFront(admin, row.row_id, row.front_photo_path);
    const base = catalogFrontPublicUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', row.row_id);
    const image = published && base ? { ...published, url: cacheBustPublicUrl(base, row.id) } : null;
    if (!image) {
      await revertPhoto(admin, row.id, 'available', storedPrevious);
      return Response.json({ error: 'The scan photo could not be published.' }, { status: 503 });
    }
    const saved = await admin.from('rating_records').update({ productImage: image }).eq('id', row.row_id);
    if (saved.error) {
      await revertPhoto(admin, row.id, 'available', storedPrevious);
      return Response.json({ error: 'The product image could not be saved.' }, { status: 503 });
    }
    const logged = await logPhotoEvent(admin, row, 'approve', master.id);
    if (!logged) {
      await admin.from('rating_records').update({ productImage: logoRow.productImage ?? null }).eq('id', row.row_id);
      await revertPhoto(admin, row.id, 'available', storedPrevious);
      return Response.json({ error: 'The photo decision could not be saved.' }, { status: 500 });
    }
    return Response.json({ ok: true, status: 'approved' });
  }
  if (action === 'undo') {
    if (row.photo_status !== 'approved') {
      return Response.json({ error: 'That photo has not been applied.' }, { status: 409 });
    }
    const expected = cacheBustPublicUrl(
      catalogFrontPublicUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', row.row_id) ?? '',
      row.id,
    );
    const currentUrl = logoRow.productImage?.url ?? '';
    if (!expected || currentUrl !== expected) {
      return Response.json({ error: 'That product image changed after the photo was approved.' }, { status: 409 });
    }
    const previous = productImageAfterUndo(row.previous_product_image);
    const claimed = await claimPhoto(admin, row.id, 'approved', { photo_status: 'available' });
    if (claimed == null) return Response.json({ error: 'The photo decision could not be saved.' }, { status: 503 });
    if (claimed !== 1) return Response.json({ error: 'That photo has not been applied.' }, { status: 409 });
    const saved = await admin.from('rating_records').update({ productImage: previous }).eq('id', row.row_id);
    if (saved.error) {
      await revertPhoto(admin, row.id, 'approved', storedPrevious);
      return Response.json({ error: 'The previous image could not be restored.' }, { status: 503 });
    }
    const logged = await logPhotoEvent(admin, row, 'undo', master.id);
    if (!logged) {
      await admin.from('rating_records').update({ productImage: logoRow.productImage }).eq('id', row.row_id);
      await revertPhoto(admin, row.id, 'approved', storedPrevious);
      return Response.json({ error: 'The photo decision could not be saved.' }, { status: 500 });
    }
    return Response.json({ ok: true, status: 'available', productImage: previous });
  }
  if (row.photo_status !== 'available') {
    return Response.json({ error: 'That scan photo is not waiting for review.' }, { status: 409 });
  }
  const claimed = await claimPhoto(admin, row.id, 'available', { photo_status: 'dismissed' });
  if (claimed == null) return Response.json({ error: 'The photo decision could not be saved.' }, { status: 503 });
  if (claimed !== 1) return Response.json({ error: 'That scan photo is not waiting for review.' }, { status: 409 });
  const logged = await logPhotoEvent(admin, row, 'dismiss', master.id);
  if (!logged) {
    await revertPhoto(admin, row.id, 'available', storedPrevious);
    return Response.json({ error: 'The photo decision could not be saved.' }, { status: 500 });
  }
  return Response.json({ ok: true, status: 'dismissed' });
}
