import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';
import { missingRelation } from '@/lib/account/devices';
import { sniffImageType } from '@/lib/scan/imageBytes';

const VERDICTS = new Set(['clean', 'caution', 'avoid']);
const MAX_TEXT = 180;
const MAX_LINES = 40;
const MAX_PHOTO_BYTES = 2_000_000;
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
const HOURLY_LIMIT = 40;

function squash(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function clip(value: unknown, max = MAX_TEXT): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function linesOf(value: FormDataEntryValue | null): string[] {
  if (typeof value !== 'string') return [];
  return value.split(/\r?\n/).map((line) => line.trim().slice(0, MAX_TEXT)).filter(Boolean).slice(0, MAX_LINES);
}

function photoFile(value: FormDataEntryValue | null): File | null {
  return value instanceof File && value.size > 0 ? value : null;
}

export async function POST(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Dog grading is unavailable right now.' }, { status: 503 });

  const form = await request.formData().catch(() => null);
  if (!form) return Response.json({ error: 'The photos could not be saved.' }, { status: 400 });

  const profileId = clip(form.get('profileId'), 80);
  if (!profileId) return Response.json({ error: 'Pick a dog profile first.' }, { status: 400 });
  const profile = await admin
    .from('family_profiles')
    .select('id, relationship')
    .eq('id', profileId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (profile.error || profile.data?.relationship !== 'dog') {
    return Response.json({ error: 'Dog grading needs a dog profile on this account.' }, { status: 403 });
  }

  const productName = clip(form.get('productName')) || 'Unknown product';
  const brand = clip(form.get('brand'));
  const verdictRaw = clip(form.get('verdict'), 20);
  const verdict = VERDICTS.has(verdictRaw) ? verdictRaw : null;
  const unknown = linesOf(form.get('unknownTokens'));
  const inactiveLines = linesOf(form.get('inactiveLines'));
  const activeLines = linesOf(form.get('factsLines'));
  const panelLines = [...activeLines, ...inactiveLines];

  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const recent = await admin
    .from('dog_review_inbox')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('created_at', since);
  if (recent.error) {
    return Response.json({ error: 'Dog scan could not be saved.' }, { status: 503 });
  }
  if ((recent.count ?? 0) >= HOURLY_LIMIT) {
    return Response.json({ error: 'Too many tries. Please wait a bit and try again.' }, { status: 429 });
  }

  const frontFile = photoFile(form.get('front'));
  const ingredientsFile = photoFile(form.get('ingredients'));
  const factsFile = photoFile(form.get('facts'));
  const photos = [frontFile, ingredientsFile, factsFile];
  if (photos.some((file) => file && file.size > MAX_PHOTO_BYTES)) {
    return Response.json({ error: 'upload' }, { status: 413 });
  }
  const photoBytes: Array<Buffer | null> = [];
  for (const file of photos) {
    if (!file) {
      photoBytes.push(null);
      continue;
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    const sniffed = sniffImageType(bytes);
    if (!sniffed || (file.type && !PHOTO_TYPES.has(file.type) && !PHOTO_TYPES.has(sniffed))) {
      return Response.json({ error: 'Use a photo file.' }, { status: 400 });
    }
    photoBytes.push(bytes);
  }

  const barcode = clip(form.get('upc'), 32).replace(/\D/g, '');
  const packCount = clip(form.get('packCount'));
  const formName = clip(form.get('form'));
  const category = clip(form.get('category'));
  const dedupe = `${squash(brand)}|${squash(productName)}`;
  const tally = await admin.from('dog_instant_grade_tally').select('id, scan_count').eq('user_id', user.id).eq('dedupe_key', dedupe).maybeSingle();
  if (tally.error && !missingRelation(tally.error)) {
    return Response.json({ error: 'Dog scan could not be saved.' }, { status: 503 });
  }
  if (!tally.error) {
    if (tally.data?.id) {
      await admin.from('dog_instant_grade_tally').update({
        scan_count: (tally.data.scan_count ?? 0) + 1,
        last_verdict: verdict,
        last_seen_at: new Date().toISOString(),
      }).eq('id', tally.data.id);
    } else {
      await admin.from('dog_instant_grade_tally').insert({
        user_id: user.id,
        dedupe_key: dedupe,
        product_name: productName,
        brand_name: brand || null,
        last_verdict: verdict,
      });
    }
  }

  for (const raw of unknown) {
    const token = squash(raw);
    if (!token || tally.error) continue;
    const existing = await admin.from('dog_unlocked_token_queue').select('id, hit_count').eq('user_id', user.id).eq('normalized_token', token).maybeSingle();
    if (existing.error) continue;
    if (existing.data?.id) {
      await admin.from('dog_unlocked_token_queue').update({ hit_count: (existing.data.hit_count ?? 0) + 1, last_seen_at: new Date().toISOString() }).eq('id', existing.data.id);
    } else {
      await admin.from('dog_unlocked_token_queue').insert({ user_id: user.id, normalized_token: token, sample_product: productName });
    }
  }

  const id = crypto.randomUUID();
  const folder = `dog/${user.id}/${id}`;
  const paths: Record<string, string | null> = { front: null, ingredients: null, facts: null };
  for (const [index, name] of [[0, 'front'], [1, 'ingredients'], [2, 'facts']] as const) {
    const file = photos[index];
    const bytes = photoBytes[index];
    if (!file || !bytes) continue;
    if (file.size > MAX_PHOTO_BYTES) return Response.json({ error: 'upload' }, { status: 413 });
    const path = `${folder}/${name}`;
    const saved = await admin.storage.from('review-inbox').upload(path, bytes, {
      contentType: sniffImageType(bytes) || file.type || 'image/jpeg',
      upsert: false,
    });
    if (!saved.error) paths[name] = path;
  }

  const capture = {
    barcode: barcode || null,
    pack_count: packCount || null,
    form: formName || null,
    category: category || null,
    inactive_lines: panelLines,
    front_photo_path: paths.front,
    ingredients_photo_path: paths.ingredients,
    facts_photo_path: paths.facts,
  };
  if (!tally.error) {
    const saved = await admin.from('dog_instant_grade_tally').update({
      ...capture,
      latest_payload: capture,
      last_verdict: verdict,
    }).eq('user_id', user.id).eq('dedupe_key', dedupe);
    if (saved.error && !/barcode|pack_count|latest_payload|column/i.test(saved.error.message)) {
      console.error('dog tally capture was not saved', saved.error.message);
    }
  }

  const inboxRow = {
    id,
    user_id: user.id,
    profile_id: profileId,
    product_name: productName,
    brand_name: brand || null,
    inactive_lines: panelLines,
    verdict,
    front_photo_path: paths.front,
    ingredients_photo_path: paths.ingredients,
    facts_photo_path: paths.facts,
    status: 'inbox',
    barcode: barcode || null,
    pack_count: packCount || null,
    form: formName || null,
    category: category || null,
  };
  let inbox = await admin.from('dog_review_inbox').insert(inboxRow);
  if (inbox.error && /barcode|pack_count|column/i.test(inbox.error.message)) {
    const { barcode: _barcode, pack_count: _pack, form: _form, category: _category, ...legacy } = inboxRow;
    inbox = await admin.from('dog_review_inbox').insert(legacy);
  }
  if (inbox.error) {
    return Response.json({ error: 'The photos could not be saved.' }, { status: missingRelation(inbox.error) ? 503 : 500 });
  }
  if (!tally.error) {
    const linked = await admin.from('dog_instant_grade_tally').update({ latest_inbox_id: id }).eq('user_id', user.id).eq('dedupe_key', dedupe);
    if (linked.error && !/latest_inbox_id|column/i.test(linked.error.message)) {
      console.error('dog tally inbox link was not saved', linked.error.message);
    }
  }

  return Response.json({ ok: true, dog: true, id });
}
