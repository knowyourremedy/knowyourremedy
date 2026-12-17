import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

const LABELS = [
  ['front_photo_path', 'Front of package'],
  ['ingredients_photo_path', 'Other / Inactive ingredients'],
  ['facts_photo_path', 'Supplement or Drug Facts'],
] as const;

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Photos are unavailable until the server key is set.' }, { status: 503 });
  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!id) return Response.json({ error: 'Missing proposal.' }, { status: 400 });
  const proposal = await admin
    .from('barcode_link_proposals')
    .select('front_photo_path, ingredients_photo_path, facts_photo_path, missing_photos, label_title, scanned_code')
    .eq('id', id)
    .maybeSingle();
  if (proposal.error || !proposal.data) return Response.json({ error: 'Those photos were not found.' }, { status: 404 });
  const photos = [];
  for (const [column, label] of LABELS) {
    const path = proposal.data[column];
    if (typeof path !== 'string' || !path) continue;
    const signed = await admin.storage.from('review-inbox').createSignedUrl(path, 120);
    if (signed.error || !signed.data?.signedUrl) continue;
    photos.push({ label, url: signed.data.signedUrl });
  }
  const missing = Array.isArray(proposal.data.missing_photos)
    ? proposal.data.missing_photos.filter((item: unknown): item is string => typeof item === 'string')
    : [];
  return Response.json({
    title: proposal.data.label_title ?? '',
    scannedCode: proposal.data.scanned_code,
    missing,
    photos,
  });
}
