import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';
import {
  dogTallyNeedsFill,
  fillDogTallyFromInbox,
  fillHumanPayload,
  humanInboxPhotos,
  humanTallyNeedsFill,
  matchDogInbox,
  matchHumanInbox,
  type DogInboxFill,
  type HumanInboxFill,
} from '@/lib/master/tallyReviewFill';

const STATUSES = new Set(['new', 'added', 'ignored']);

async function signedPhotos(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  paths: { front?: string | null; ingredients?: string | null; facts?: string | null },
) {
  const photos = { front: null as string | null, ingredients: null as string | null, facts: null as string | null };
  for (const key of ['front', 'ingredients', 'facts'] as const) {
    const path = paths[key];
    if (!path) continue;
    const signed = await admin.storage.from('review-inbox').createSignedUrl(path, 600);
    photos[key] = signed.data?.signedUrl ?? null;
  }
  return photos;
}

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'The tally is unavailable until the server key is set.' }, { status: 503 });
  const params = new URL(request.url).searchParams;
  const status = params.get('status')?.trim() ?? '';
  if (params.get('species') === 'dog') {
    let dogQuery = admin.from('dog_instant_grade_tally').select('id, user_id, latest_inbox_id, product_name, brand_name, barcode, pack_count, form, category, inactive_lines, front_photo_path, ingredients_photo_path, facts_photo_path, latest_payload, last_verdict, scan_count, status, last_seen_at').order('scan_count', { ascending: false }).limit(500);
    if (status && STATUSES.has(status)) dogQuery = dogQuery.eq('status', status);
    const dog = await dogQuery;
    if (dog.error && /barcode|pack_count|latest_payload|latest_inbox_id|column/i.test(dog.error.message)) {
      let fallback = admin.from('dog_instant_grade_tally').select('id, user_id, product_name, brand_name, barcode, pack_count, form, category, inactive_lines, front_photo_path, ingredients_photo_path, facts_photo_path, latest_payload, last_verdict, scan_count, status, last_seen_at').order('scan_count', { ascending: false }).limit(500);
      if (status && STATUSES.has(status)) fallback = fallback.eq('status', status);
      const plain = await fallback;
      if (plain.error && /barcode|pack_count|latest_payload|column/i.test(plain.error.message)) {
        let older = admin.from('dog_instant_grade_tally').select('id, user_id, product_name, brand_name, last_verdict, scan_count, status, last_seen_at').order('scan_count', { ascending: false }).limit(500);
        if (status && STATUSES.has(status)) older = older.eq('status', status);
        const bare = await older;
        if (bare.error) return Response.json({ error: 'The dog tally is not ready yet.' }, { status: 503 });
        return Response.json({ rows: await fillDogRows(admin, (bare.data ?? []).map((row) => ({ ...row, barcode: null, latest_payload: null }))) });
      }
      if (plain.error) return Response.json({ error: 'The dog tally is not ready yet.' }, { status: 503 });
      return Response.json({ rows: await fillDogRows(admin, plain.data ?? []) });
    }
    if (dog.error) return Response.json({ error: 'The dog tally is not ready yet.' }, { status: 503 });
    return Response.json({ rows: await fillDogRows(admin, dog.data ?? []) });
  }
  const columns = 'id, barcode, product_name, brand_name, last_verdict, scan_count, status, last_seen_at';
  let query = admin.from('instant_grade_tally').select(`${columns}, latest_payload`).order('scan_count', { ascending: false }).limit(500);
  if (status && STATUSES.has(status)) query = query.eq('status', status);
  const first = await query;
  if (!first.error) return Response.json({ rows: await fillHumanRows(admin, first.data ?? []) });
  if (!/latest_payload/i.test(first.error.message)) {
    return Response.json({ error: 'The tally is not ready yet. Apply the accounts queue migration first.' }, { status: 503 });
  }
  let fallback = admin.from('instant_grade_tally').select(columns).order('scan_count', { ascending: false }).limit(500);
  if (status && STATUSES.has(status)) fallback = fallback.eq('status', status);
  const plain = await fallback;
  if (plain.error) return Response.json({ error: 'The tally is not ready yet. Apply the accounts queue migration first.' }, { status: 503 });
  return Response.json({ rows: await fillHumanRows(admin, (plain.data ?? []).map((row) => ({ ...row, latest_payload: null }))) });
}

async function fillDogRows(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  source: Array<Record<string, unknown>>,
) {
  const needs = source.filter((row) => dogTallyNeedsFill(row as { inactive_lines?: string[] | null; front_photo_path?: string | null }));
  let inbox: DogInboxFill[] = [];
  if (needs.length > 0) {
    const loaded = await admin
      .from('dog_review_inbox')
      .select('id, user_id, product_name, brand_name, barcode, pack_count, form, category, inactive_lines, front_photo_path, ingredients_photo_path, facts_photo_path, created_at')
      .order('created_at', { ascending: false })
      .limit(1000);
    if (!loaded.error) inbox = (loaded.data ?? []) as DogInboxFill[];
  }
  const rows = [];
  for (const raw of source) {
    const filled = dogTallyNeedsFill(raw as { inactive_lines?: string[] | null })
      ? fillDogTallyFromInbox(raw as Parameters<typeof fillDogTallyFromInbox>[0], matchDogInbox(raw as Parameters<typeof matchDogInbox>[0], inbox))
      : raw;
    const photos = await signedPhotos(admin, {
      front: typeof filled.front_photo_path === 'string' ? filled.front_photo_path : null,
      ingredients: typeof filled.ingredients_photo_path === 'string' ? filled.ingredients_photo_path : null,
      facts: typeof filled.facts_photo_path === 'string' ? filled.facts_photo_path : null,
    });
    const { user_id: _userId, latest_inbox_id: _inboxId, ...rest } = filled as Record<string, unknown>;
    rows.push({ ...rest, front_photo_url: photos.front, photos });
  }
  return rows;
}

async function fillHumanRows(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  source: Array<Record<string, unknown>>,
) {
  let inbox: HumanInboxFill[] = [];
  if (source.length > 0) {
    const loaded = await admin
      .from('review_inbox')
      .select('id, upc, inactive_lines, front_photo_path, facts_photo_path, gate, created_at')
      .order('created_at', { ascending: false })
      .limit(1000);
    if (!loaded.error) inbox = (loaded.data ?? []) as HumanInboxFill[];
  }
  const rows = [];
  for (const raw of source) {
    const match = matchHumanInbox({ barcode: typeof raw.barcode === 'string' ? raw.barcode : null, last_seen_at: typeof raw.last_seen_at === 'string' ? raw.last_seen_at : null }, inbox);
    const payload = humanTallyNeedsFill(raw.latest_payload) ? fillHumanPayload(raw.latest_payload, match) : raw.latest_payload;
    const paths = match ? humanInboxPhotos(match) : {
      front: payload && typeof payload === 'object' && typeof (payload as { frontPhotoPath?: unknown }).frontPhotoPath === 'string'
        ? (payload as { frontPhotoPath: string }).frontPhotoPath
        : null,
      ingredients: null,
      facts: null,
    };
    const photos = await signedPhotos(admin, paths);
    rows.push({ ...raw, latest_payload: payload, photos });
  }
  return rows;
}

export async function POST(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'The tally is unavailable until the server key is set.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { id?: string; status?: string; latest_payload?: unknown };
  if (!body.id || !body.status || !STATUSES.has(body.status)) {
    return Response.json({ error: 'Missing tally update.' }, { status: 400 });
  }
  if (new URL(request.url).searchParams.get('species') === 'dog') {
    const dogUpdated = await admin.from('dog_instant_grade_tally').update({ status: body.status }).eq('id', body.id);
    if (dogUpdated.error) return Response.json({ error: 'Could not update that row.' }, { status: 503 });
    return Response.json({ ok: true });
  }
  const patch: Record<string, unknown> = { status: body.status };
  if (body.latest_payload && typeof body.latest_payload === 'object') patch.latest_payload = body.latest_payload;
  const updated = await admin.from('instant_grade_tally').update(patch).eq('id', body.id);
  if (updated.error && /latest_payload/i.test(updated.error.message)) {
    const retry = await admin.from('instant_grade_tally').update({ status: body.status }).eq('id', body.id);
    if (retry.error) return Response.json({ error: 'Could not update that row.' }, { status: 503 });
    return Response.json({ ok: true });
  }
  if (updated.error) return Response.json({ error: 'Could not update that row.' }, { status: 503 });
  return Response.json({ ok: true });
}
