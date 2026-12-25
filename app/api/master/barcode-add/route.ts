import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';
import { appendBarcodeWithCount, countLabelForAppend } from '@/lib/scan/appendBarcode';
import { retailBarcode, titleCountBlocks } from '@/lib/scan/barcodeLink';

export async function POST(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Barcode links are unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { rowId?: string; code?: string; count?: string };
  const rowId = typeof body.rowId === 'string' ? body.rowId.trim() : '';
  const code = retailBarcode(typeof body.code === 'string' ? body.code : '');
  const count = typeof body.count === 'string' ? body.count : '';
  if (!rowId || !code) return Response.json({ error: 'Enter a valid barcode and pick a product.' }, { status: 400 });
  const record = await admin.from('rating_records').select('id, "productName", barcode').eq('id', rowId).maybeSingle();
  if (record.error || !record.data) return Response.json({ error: 'That product was not found.' }, { status: 404 });
  const title = typeof record.data.productName === 'string' ? record.data.productName : '';
  if (count.trim() && titleCountBlocks(title, count)) {
    return Response.json({ error: 'The title count differs from the pack count. This barcode was not added.' }, { status: 409 });
  }
  const linked = await appendBarcodeWithCount(admin, {
    rowId,
    code,
    countLabel: countLabelForAppend(count, title),
    source: 'master_approved',
    proposalId: null,
    actor: master.id,
  });
  if (!linked.ok) return Response.json({ error: linked.error }, { status: 409 });
  return Response.json({ ok: true, result: linked.result });
}
