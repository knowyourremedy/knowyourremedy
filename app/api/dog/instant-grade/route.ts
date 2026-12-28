import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';
import { missingRelation } from '@/lib/account/devices';

const VERDICTS = new Set(['clean', 'caution', 'avoid']);
const MAX_TEXT = 180;
const MAX_LINES = 40;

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

  const recent = await admin
    .from('dog_instant_grade_tally')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('last_seen_at', new Date(Date.now() - 60 * 60 * 1000).toISOString());
  if (!recent.error && (recent.count ?? 0) >= 40) {
    return Response.json({ error: 'Please wait before sending another dog scan.' }, { status: 429 });
  }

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

  const front = form.get('front');
  const ingredients = form.get('ingredients');
  const facts = form.get('facts');
  const frontFile = front instanceof File && front.size > 0 ? front : null;
  const ingredientsFile = ingredients instanceof File && ingredients.size > 0 ? ingredients : null;
  const factsFile = facts instanceof File && facts.size > 0 ? facts : null;
  if ([frontFile, ingredientsFile, factsFile].some((file) => file && file.size > 2_000_000)) {
    return Response.json({ error: 'upload' }, { status: 413 });
  }

  const id = crypto.randomUUID();
  const folder = `dog/${user.id}/${id}`;
  const paths: Record<string, string | null> = { front: null, ingredients: null, facts: null };
  for (const [name, file] of [['front', frontFile], ['ingredients', ingredientsFile], ['facts', factsFile]] as const) {
    if (!file) continue;
    const path = `${folder}/${name}`;
    const saved = await admin.storage.from('review-inbox').upload(path, Buffer.from(await file.arrayBuffer()), {
      contentType: file.type || 'image/jpeg',
      upsert: false,
    });
    if (!saved.error) paths[name] = path;
  }

  const inbox = await admin.from('dog_review_inbox').insert({
    id,
    user_id: user.id,
    profile_id: profileId,
    product_name: productName,
    brand_name: brand || null,
    inactive_lines: inactiveLines,
    verdict,
    front_photo_path: paths.front,
    ingredients_photo_path: paths.ingredients,
    facts_photo_path: paths.facts,
    status: 'inbox',
  });
  if (inbox.error && !missingRelation(inbox.error)) {
    return Response.json({ error: 'The photos could not be saved.' }, { status: 500 });
  }

  return Response.json({ ok: true, dog: true, id });
}
