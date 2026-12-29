import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';
import { appendBarcodeWithCount, countLabelForAppend } from '@/lib/scan/appendBarcode';
import { titleCountBlocks } from '@/lib/scan/barcodeLink';
import { recordLogoFrontOffer } from '@/lib/scan/barcodePhotoOffer';

const ROW_COLUMNS = 'id, "productName", brand, barcode, form, verdict';

type MatchResult = {
  rowId?: string;
  brand?: boolean;
  name?: boolean;
  size_count?: boolean | null;
  actives?: boolean;
  inactives?: boolean;
  labelCount?: string;
  rowCount?: string;
};

function missingTable(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const message = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
  return message.includes('42p01') || message.includes('does not exist') || message.includes('schema cache') || message.includes('link_empty_barcode');
}

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Barcode links are unavailable until the server key is set.' }, { status: 503 });
  if (new URL(request.url).searchParams.get('species') === 'dog') {
    const dog = await admin
      .from('dog_barcode_link_proposals')
      .select('id, scanned_code, candidate_row_ids, label_title, front_photo_path, created_at')
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(50);
    if (dog.error) return Response.json({ proposals: [], ready: false });
    return Response.json({
      ready: true,
      proposals: (dog.data ?? []).map((row) => ({
        id: row.id,
        scannedCode: row.scanned_code,
        labelTitle: row.label_title,
        reason: 'Dog barcode',
        createdAt: row.created_at,
        candidates: [],
      })),
    });
  }
  const proposals = await admin
    .from('barcode_link_proposals')
    .select('id, scanned_code, candidate_row_ids, match_results, reason, label_title, front_photo_path, missing_photos, created_at')
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(50);
  if (proposals.error) {
    if (missingTable(proposals.error)) return Response.json({ proposals: [], ready: false });
    return Response.json({ error: 'Proposed barcode links are not ready yet.' }, { status: 503 });
  }
  const ids = [...new Set((proposals.data ?? []).flatMap((row) => (
    Array.isArray(row.candidate_row_ids) ? row.candidate_row_ids.filter((id): id is string => typeof id === 'string') : []
  )))];
  const records = ids.length
    ? await admin.from('rating_records').select(ROW_COLUMNS).in('id', ids)
    : { data: [], error: null };
  if (records.error) return Response.json({ error: 'Proposed barcode links are not ready yet.' }, { status: 503 });
  const byId = new Map((records.data ?? []).map((row) => [row.id as string, row]));
  return Response.json({
    ready: true,
    proposals: await Promise.all((proposals.data ?? []).map(async (row) => {
      const matches = Array.isArray(row.match_results) ? row.match_results as MatchResult[] : [];
      const candidateIds = Array.isArray(row.candidate_row_ids)
        ? row.candidate_row_ids.filter((id): id is string => typeof id === 'string')
        : [];
      let frontUrl = '';
      if (typeof row.front_photo_path === 'string' && row.front_photo_path) {
        const signed = await admin.storage.from('review-inbox').createSignedUrl(row.front_photo_path, 120);
        frontUrl = signed.data?.signedUrl ?? '';
      }
      return {
        id: row.id,
        scannedCode: row.scanned_code,
        labelTitle: row.label_title ?? '',
        frontUrl,
        missingPhotos: Array.isArray(row.missing_photos) ? row.missing_photos.filter((item: unknown): item is string => typeof item === 'string') : [],
        reason: row.reason,
        candidates: candidateIds.map((id) => {
          const record = byId.get(id);
          const match = matches.find((item) => item.rowId === id) ?? matches[0];
          return {
            id,
            productName: typeof record?.productName === 'string' ? record.productName : id,
            brand: typeof record?.brand === 'string' ? record.brand : '',
            form: typeof record?.form === 'string' ? record.form : '',
            barcode: typeof record?.barcode === 'string' ? record.barcode : '',
            verdict: typeof record?.verdict === 'string' ? record.verdict : '',
            rowCount: match?.rowCount ?? '',
            labelCount: match?.labelCount ?? '',
            titleCountBlocked: titleCountBlocks(
              typeof record?.productName === 'string' ? record.productName : '',
              match?.labelCount ?? '',
            ),
            fields: {
              brand: match?.brand === true,
              name: match?.name === true,
              sizeCount: match?.size_count ?? null,
              actives: match?.actives === true,
              inactives: match?.inactives === true,
            },
          };
        }),
      };
    })),
  });
}

export async function POST(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Barcode links are unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { id?: string; decision?: string; rowId?: string };
  if (!body.id || (body.decision !== 'approve' && body.decision !== 'reject')) {
    return Response.json({ error: 'Missing proposal.' }, { status: 400 });
  }
  const proposal = await admin
    .from('barcode_link_proposals')
    .select('id, scanned_code, candidate_row_ids, match_results, front_photo_path, status')
    .eq('id', body.id)
    .maybeSingle();
  if (proposal.error || !proposal.data) return Response.json({ error: 'That proposal was not found.' }, { status: 404 });
  if (proposal.data.status !== 'pending') return Response.json({ error: 'That proposal is already decided.' }, { status: 409 });
  const now = new Date().toISOString();
  if (body.decision === 'reject') {
    const rejected = await admin.from('barcode_link_proposals').update({
      status: 'rejected',
      decided_by: master.id,
      decided_at: now,
    }).eq('id', body.id).eq('status', 'pending');
    if (rejected.error) return Response.json({ error: 'Could not reject that link.' }, { status: 503 });
    return Response.json({ ok: true, status: 'rejected' });
  }
  const allowed = Array.isArray(proposal.data.candidate_row_ids)
    ? proposal.data.candidate_row_ids.filter((id): id is string => typeof id === 'string')
    : [];
  if (!body.rowId || !allowed.includes(body.rowId)) {
    return Response.json({ error: 'Pick the catalog row first.' }, { status: 400 });
  }
  const rowId = body.rowId;
  const record = await admin.from('rating_records').select('id, "productName"').eq('id', rowId).maybeSingle();
  if (record.error || !record.data) return Response.json({ error: 'That product was not found.' }, { status: 404 });
  const matches = Array.isArray(proposal.data.match_results) ? proposal.data.match_results as MatchResult[] : [];
  const match = matches.find((item) => item.rowId === rowId) ?? matches[0];
  const labelCount = match?.labelCount ?? '';
  const productName = typeof record.data.productName === 'string' ? record.data.productName : '';
  if (titleCountBlocks(productName, labelCount)) {
    return Response.json({ error: 'The title count differs from the label. Skip this link.' }, { status: 409 });
  }
  const linked = await appendBarcodeWithCount(admin, {
    rowId,
    code: proposal.data.scanned_code,
    countLabel: countLabelForAppend(labelCount, productName),
    source: 'master_approved',
    proposalId: proposal.data.id,
    actor: master.id,
  });
  if (!linked.ok) {
    return Response.json({ ok: false, error: linked.error }, { status: 409 });
  }
  await admin.from('barcode_link_proposals').update({
    status: 'approved',
    decided_by: master.id,
    decided_at: now,
  }).eq('id', body.id).eq('status', 'pending');
  await recordLogoFrontOffer(admin, {
    rowId,
    barcode: proposal.data.scanned_code,
    source: 'master_approved',
    frontPath: typeof proposal.data.front_photo_path === 'string' ? proposal.data.front_photo_path : null,
  });
  return Response.json({ ok: true, status: 'approved' });
}
