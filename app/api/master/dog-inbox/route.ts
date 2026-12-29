import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';
import { bindDogCatalogFromFiles } from '@/lib/scan/dog/dogCatalogData';
import { applyInstantDoseCheck, gradeDogLabelLines, parseDogDoseFromLabel } from '@/lib/scan/dog/dogGrade';
import { dogGradeToVerdict } from '@/lib/scan/dog/dogRecord';

function inboxVerdict(lines: string[] | null, stored: string | null): string | null {
  if (!lines || lines.length === 0) return stored;
  try {
    bindDogCatalogFromFiles();
    const base = gradeDogLabelLines(lines);
    if (base.blocked) return null;
    const dose = parseDogDoseFromLabel(lines, null);
    const grade = applyInstantDoseCheck(base.grade, null, dose);
    if (grade === 'Not rated yet') return null;
    return dogGradeToVerdict(grade);
  } catch {
    return stored;
  }
}

const STATUSES = new Set(['inbox', 'reviewed', 'ignored']);

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'The dog review inbox is unavailable until the server key is set.' }, { status: 503 });
  const status = new URL(request.url).searchParams.get('status')?.trim() ?? '';
  let query = admin
    .from('dog_review_inbox')
    .select('id, product_name, brand_name, barcode, pack_count, form, category, inactive_lines, verdict, front_photo_path, ingredients_photo_path, facts_photo_path, status, created_at')
    .order('created_at', { ascending: false })
    .limit(200);
  if (status && STATUSES.has(status)) query = query.eq('status', status);
  let { data, error } = await query;
  if (error && /barcode|pack_count|column/i.test(error.message)) {
    let fallback = admin
      .from('dog_review_inbox')
      .select('id, product_name, brand_name, inactive_lines, verdict, front_photo_path, ingredients_photo_path, facts_photo_path, status, created_at')
      .order('created_at', { ascending: false })
      .limit(200);
    if (status && STATUSES.has(status)) fallback = fallback.eq('status', status);
    const plain = await fallback;
    data = (plain.data ?? []).map((row) => ({ ...row, barcode: null, pack_count: null, form: null, category: null }));
    error = plain.error;
  }
  if (error) return Response.json({ error: 'The dog review inbox is not ready yet.' }, { status: 503 });
  const rows = [];
  for (const row of data ?? []) {
    const photos: Record<string, string | null> = { front: null, ingredients: null, facts: null };
    for (const [key, path] of [['front', row.front_photo_path], ['ingredients', row.ingredients_photo_path], ['facts', row.facts_photo_path]] as const) {
      if (!path) continue;
      const signed = await admin.storage.from('review-inbox').createSignedUrl(path, 600);
      photos[key] = signed.data?.signedUrl ?? null;
    }
    rows.push({ ...row, verdict: inboxVerdict(row.inactive_lines, row.verdict), photos });
  }
  return Response.json({ rows });
}

export async function POST(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'The dog review inbox is unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { id?: string; status?: string };
  if (!body.id || !body.status || !STATUSES.has(body.status)) {
    return Response.json({ error: 'Missing dog review update.' }, { status: 400 });
  }
  const { error } = await admin.from('dog_review_inbox').update({ status: body.status }).eq('id', body.id);
  if (error) return Response.json({ error: 'Could not update that row.' }, { status: 503 });
  return Response.json({ ok: true });
}
