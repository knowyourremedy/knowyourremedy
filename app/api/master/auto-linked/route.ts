import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';
import { displayImageUrl, formatLinkedBarcode, safeReviewFrontPath, splitCount, type LogoRow } from '@/lib/scan/barcodePhotoSwap';
import type { ProductImage } from '@/lib/ratingRecord';

const ROW_COLUMNS = 'id, "productName", brand, "formulaId", "productImage", "userPhotos"';

function missingTable(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const message = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
  return message.includes('42p01') || message.includes('does not exist') || message.includes('schema cache') || message.includes('photo_status');
}

function rangeStart(range: string, tzOffsetMinutes: number): string | null {
  const offset = Number.isFinite(tzOffsetMinutes) ? Math.max(-840, Math.min(840, tzOffsetMinutes)) : 0;
  const now = new Date();
  const local = new Date(now.getTime() - offset * 60_000);
  const start = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
  if (range === 'week') start.setUTCDate(start.getUTCDate() - 6);
  if (range === 'all') return null;
  return new Date(start.getTime() + offset * 60_000).toISOString();
}

function asImage(value: unknown): ProductImage | null {
  if (!value || typeof value !== 'object') return null;
  const image = value as ProductImage;
  if (typeof image.url !== 'string') return null;
  return image;
}

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Auto-linked barcodes are unavailable until the server key is set.' }, { status: 503 });
  if (new URL(request.url).searchParams.get('species') === 'dog') {
    const dog = await admin.from('dog_barcode_link_log').select('id, product_id, barcode, pack_count, source, created_at').order('created_at', { ascending: false }).limit(100);
    if (dog.error) return Response.json({ rows: [], ready: false });
    return Response.json({
      ready: true,
      rows: (dog.data ?? []).map((row) => ({
        id: row.id,
        rowId: row.product_id,
        productName: row.product_id,
        brand: '',
        count: row.pack_count ?? '',
        barcode: row.barcode,
        source: row.source === 'auto' ? 'auto' : 'master_approved',
        createdAt: row.created_at,
        thumbUrl: '',
        photo: null,
      })),
    });
  }
  const url = new URL(request.url);
  const range = url.searchParams.get('range') === 'today' || url.searchParams.get('range') === 'all'
    ? url.searchParams.get('range')!
    : 'week';
  const tzOffset = Number(url.searchParams.get('tzOffset') ?? '0');
  const since = rangeStart(range, tzOffset);
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  let logs = admin
    .from('barcode_link_log')
    .select('id, row_id, barcode, source, created_at, front_photo_path, photo_status, previous_product_image')
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .limit(200);
  let totals = admin.from('barcode_link_log').select('id', { count: 'exact', head: true });
  if (since) {
    logs = logs.gte('created_at', since);
    totals = totals.gte('created_at', since);
  }
  const [listed, totalCount, missing, week] = await Promise.all([
    logs,
    totals,
    admin.from('rating_records').select('id', { count: 'exact', head: true }).or('barcode.is.null,barcode.eq.'),
    admin.from('barcode_link_log').select('id', { count: 'exact', head: true }).gte('created_at', weekAgo),
  ]);
  if (listed.error) {
    if (missingTable(listed.error)) return Response.json({ ready: false, rows: [], total: 0, missingBarcodes: 0, weekLinks: 0 });
    return Response.json({ error: 'Auto-linked barcodes are not ready yet.' }, { status: 503 });
  }
  const ids = [...new Set((listed.data ?? []).map((row) => row.row_id).filter((id): id is string => typeof id === 'string'))];
  const records = ids.length
    ? await admin.from('rating_records').select(ROW_COLUMNS).in('id', ids)
    : { data: [], error: null };
  if (records.error) return Response.json({ error: 'Auto-linked barcodes are not ready yet.' }, { status: 503 });
  const byId = new Map((records.data ?? []).map((row) => [row.id as string, row]));
  const rows = await Promise.all((listed.data ?? []).map(async (row) => {
    const record = byId.get(row.row_id);
    const logoRow: LogoRow = {
      id: row.row_id,
      brand: typeof record?.brand === 'string' ? record.brand : '',
      formulaId: typeof record?.formulaId === 'string' ? record.formulaId : row.row_id,
      productImage: asImage(record?.productImage),
      userPhotos: Array.isArray(record?.userPhotos) ? record.userPhotos as ProductImage[] : null,
    };
    const name = typeof record?.productName === 'string' ? record.productName : row.row_id;
    const parts = splitCount(name);
    const status = row.photo_status === 'available' || row.photo_status === 'approved' ? row.photo_status : null;
    let afterUrl = '';
    if (status === 'approved' && logoRow.productImage?.source === 'shopper-scan') afterUrl = logoRow.productImage.url;
    if (status && !afterUrl && typeof row.front_photo_path === 'string' && safeReviewFrontPath(row.front_photo_path)) {
      const signed = await admin.storage.from('review-inbox').createSignedUrl(row.front_photo_path, 600);
      afterUrl = signed.data?.signedUrl ?? '';
    }
    const beforeRecord: LogoRow = status === 'approved'
      ? { ...logoRow, productImage: asImage(row.previous_product_image) }
      : logoRow;
    return {
      id: row.id,
      rowId: row.row_id,
      productName: parts.title || name,
      brand: logoRow.brand,
      count: parts.count,
      barcode: formatLinkedBarcode(typeof row.barcode === 'string' ? row.barcode : ''),
      source: row.source === 'master_approved' ? 'master_approved' : 'auto',
      createdAt: row.created_at,
      thumbUrl: displayImageUrl(logoRow),
      photo: status && typeof row.front_photo_path === 'string' && row.front_photo_path
        ? { status, beforeUrl: displayImageUrl(beforeRecord), afterUrl }
        : null,
    };
  }));
  return Response.json({
    ready: true,
    total: totalCount.error ? rows.length : totalCount.count ?? rows.length,
    missingBarcodes: missing.error ? 0 : missing.count ?? 0,
    weekLinks: week.error ? 0 : week.count ?? 0,
    rows,
  });
}
