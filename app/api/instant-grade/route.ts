import { createClient } from '@supabase/supabase-js';
import { isAmazonFnsku } from '@/lib/scan/amazonFnsku';
import { INSTANT_GRADE_PHOTO_ERROR, instantGradePhotosReady } from '@/lib/scan/instantGradePhotos';
import { mergeTallyPayload, parseTallyPayload, tallyDedupeKey, tallyPayloadFromCapture, type TallyPayload } from '@/lib/scan/tallyPayload';

/**
 * Private inbox write for one instant grade.
 * Status is always inbox. This route does not read or write rating_records.
 */

const VERDICTS = new Set(['clean', 'caution', 'avoid']);

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signedInUserId(request: Request): Promise<string | null> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user?.id) return null;
  return data.user.id;
}

function linesOf(value: FormDataEntryValue | null): string[] {
  if (typeof value !== 'string') return [];
  return value.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0);
}

function squash(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function mergeSamples(
  current: unknown,
  sample: { product_name: string; brand_name: string; barcode: string },
): { product_name: string; brand_name: string; barcode: string }[] {
  const prior = Array.isArray(current)
    ? current.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const row = item as { product_name?: unknown; brand_name?: unknown; barcode?: unknown };
      const product_name = typeof row.product_name === 'string' ? row.product_name : '';
      const brand_name = typeof row.brand_name === 'string' ? row.brand_name : '';
      const barcode = typeof row.barcode === 'string' ? row.barcode : '';
      return product_name ? [{ product_name, brand_name, barcode }] : [];
    })
    : [];
  const key = `${sample.barcode}|${sample.product_name}`;
  const next = [sample, ...prior.filter((item) => `${item.barcode}|${item.product_name}` !== key)];
  return next.slice(0, 5);
}

function payloadColumnMissing(message: string): boolean {
  return /latest_payload/i.test(message);
}

async function logInstantGrade(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  input: { barcode: string; brand: string; productName: string; verdict: string | null; unknown: string[]; payload: TallyPayload },
): Promise<string | null> {
  const barcode = input.barcode.replace(/\s+/g, '').trim();
  const productName = input.productName.trim() || 'Unknown product';
  const brand = input.brand.trim();
  const dedupe = tallyDedupeKey(barcode, brand, productName) ?? `shot:${crypto.randomUUID()}`;
  const lastVerdict = input.verdict && VERDICTS.has(input.verdict) ? input.verdict : 'ungraded';
  const now = new Date().toISOString();
  const withPayload = await admin.from('instant_grade_tally').select('id, scan_count, latest_payload').eq('dedupe_key', dedupe).maybeSingle();
  const payloadColumn = !withPayload.error || !payloadColumnMissing(withPayload.error.message);
  const existing = withPayload.error && payloadColumnMissing(withPayload.error.message)
    ? await admin.from('instant_grade_tally').select('id, scan_count').eq('dedupe_key', dedupe).maybeSingle()
    : withPayload;
  if (!existing.error) {
    const merged = mergeTallyPayload(withPayload.data?.latest_payload, input.payload);
    const patch: Record<string, unknown> = {
      scan_count: (existing.data?.scan_count ?? 0) + 1,
      last_seen_at: now,
      last_verdict: lastVerdict,
      product_name: productName,
      brand_name: brand || null,
      barcode: barcode || null,
    };
    if (payloadColumn) patch.latest_payload = merged;
    if (existing.data) {
      const updated = await admin.from('instant_grade_tally').update(patch).eq('id', existing.data.id);
      if (updated.error && payloadColumnMissing(updated.error.message)) {
        delete patch.latest_payload;
        await admin.from('instant_grade_tally').update(patch).eq('id', existing.data.id);
      }
    } else {
      const inserted = await admin.from('instant_grade_tally').insert({ dedupe_key: dedupe, ...patch, scan_count: 1 });
      if (inserted.error && payloadColumnMissing(inserted.error.message)) {
        const rest = { ...patch };
        delete rest.latest_payload;
        await admin.from('instant_grade_tally').insert({ dedupe_key: dedupe, ...rest, scan_count: 1 });
      }
    }
  }
  const sample = { product_name: productName, brand_name: brand, barcode };
  const seen = new Set<string>();
  for (const raw of input.unknown) {
    const normalized = squash(raw);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    if (seen.size > 30) break;
    const row = await admin.from('unlocked_token_queue').select('id, hit_count, sample_products').eq('normalized_token', normalized).maybeSingle();
    if (row.error) continue;
    const samples = mergeSamples(row.data?.sample_products, sample);
    if (row.data) {
      await admin.from('unlocked_token_queue').update({
        hit_count: row.data.hit_count + 1,
        raw_token: raw.trim(),
        last_seen_at: now,
        sample_products: samples,
      }).eq('id', row.data.id);
    } else {
      await admin.from('unlocked_token_queue').insert({
        normalized_token: normalized,
        raw_token: raw.trim(),
        hit_count: 1,
        sample_products: samples,
      });
    }
  }
  return !existing.error ? dedupe : null;
}

async function attachTallyFrontPath(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  dedupe: string,
  frontPhotoPath: string,
) {
  const row = await admin.from('instant_grade_tally').select('id, latest_payload').eq('dedupe_key', dedupe).maybeSingle();
  if (row.error || !row.data?.id) return;
  const prior = parseTallyPayload(row.data.latest_payload);
  const next = tallyPayloadFromCapture({
    brandName: prior?.brandName,
    productName: prior?.productName,
    barcode: prior?.barcode,
    dosageForm: prior?.dosageForm,
    packCount: prior?.packCount,
    strength: prior?.strength,
    facts: prior?.facts,
    inactiveIngredients: prior?.inactiveIngredients,
    suggestedCategory: prior?.suggestedCategory,
    verdict: prior?.verdict,
    blocked: prior?.blocked,
    front: prior?.front,
    capturedAt: prior?.capturedAt,
    source: prior?.source,
    frontPhotoPath,
  });
  const merged = mergeTallyPayload(row.data.latest_payload, next);
  const updated = await admin.from('instant_grade_tally').update({ latest_payload: merged }).eq('id', row.data.id);
  if (updated.error && !payloadColumnMissing(updated.error.message)) {
    console.error('tally front path was not saved', updated.error.message);
  }
}

export async function POST(request: Request) {
  const userId = await signedInUserId(request);
  if (!userId) {
    return Response.json({ ok: false, error: 'Sign in to save the photos.' }, { status: 401 });
  }
  const admin = adminClient();
  if (!admin) {
    return Response.json({
      ok: false,
      disabled: true,
      error: 'Saving is unavailable until SUPABASE_SERVICE_ROLE_KEY is set. Nothing was written.',
    });
  }

  const form = await request.formData();
  const submittedUpc = String(form.get('upc') ?? '').trim();
  const upc = isAmazonFnsku(submittedUpc) ? '' : submittedUpc;
  const verdictRaw = String(form.get('verdict') ?? '').trim();
  const verdict = VERDICTS.has(verdictRaw) ? verdictRaw : null;
  const inactiveLines = linesOf(form.get('inactiveLines'));
  const brand = String(form.get('brand') ?? '').trim();
  const productName = String(form.get('productName') ?? '').trim();
  const unknown = linesOf(form.get('unknownTokens'));
  const payload = tallyPayloadFromCapture({
    brandName: brand,
    productName,
    barcode: upc,
    dosageForm: String(form.get('form') ?? ''),
    packCount: String(form.get('packCount') ?? ''),
    strength: String(form.get('strength') ?? ''),
    facts: linesOf(form.get('factsLines')),
    inactiveIngredients: inactiveLines,
    suggestedCategory: String(form.get('category') ?? ''),
    verdict,
    blocked: linesOf(form.get('blockedTokens')),
    front: String(form.get('frontThumb') ?? ''),
    source: String(form.get('source') ?? ''),
  });
  const front = form.get('front');
  const ingredients = form.get('ingredients');
  const facts = form.get('facts');
  if (!instantGradePhotosReady(front, ingredients, facts)) {
    return Response.json({ ok: false, error: INSTANT_GRADE_PHOTO_ERROR }, { status: 400 });
  }
  const frontFile = front as File;
  const ingredientsFile = ingredients as File;
  const factsFile = facts as File;
  let tallyKey: string | null = null;
  try {
    tallyKey = await logInstantGrade(admin, { barcode: upc, brand, productName, verdict, unknown, payload });
  } catch (err) {
    console.error('instant grade queue log failed', err instanceof Error ? err.message : 'unknown');
  }

  const id = crypto.randomUUID();
  const folder = `${userId}/${id}`;
  const frontPath = `${folder}/front`;
  const ingredientsPath = `${folder}/ingredients`;
  const supplementFactsPath = `${folder}/supplement-facts`;
  const frontUpload = await admin.storage.from('review-inbox').upload(frontPath, Buffer.from(await frontFile.arrayBuffer()), {
    contentType: frontFile.type || 'image/jpeg',
    upsert: false,
  });
  if (frontUpload.error) {
    console.error('instant grade front upload failed', frontUpload.error.message);
    return Response.json({ ok: false, error: 'The photos could not be saved.' }, { status: 500 });
  }
  if (tallyKey) await attachTallyFrontPath(admin, tallyKey, frontPath);
  const ingredientsUpload = await admin.storage.from('review-inbox').upload(
    ingredientsPath,
    Buffer.from(await ingredientsFile.arrayBuffer()),
    { contentType: ingredientsFile.type || 'image/jpeg', upsert: false },
  );
  if (ingredientsUpload.error) {
    console.error('instant grade ingredients upload failed', ingredientsUpload.error.message);
    return Response.json({ ok: false, error: 'The photos could not be saved.' }, { status: 500 });
  }
  const factsUpload = await admin.storage.from('review-inbox').upload(
    supplementFactsPath,
    Buffer.from(await factsFile.arrayBuffer()),
    { contentType: factsFile.type || 'image/jpeg', upsert: false },
  );
  if (factsUpload.error) {
    console.error('instant grade facts upload failed', factsUpload.error.message);
    return Response.json({ ok: false, error: 'The photos could not be saved.' }, { status: 500 });
  }

  const { error } = await admin.from('review_inbox').insert({
    id,
    upc,
    product_name: null,
    form: null,
    pack_count: null,
    inactive_lines: inactiveLines,
    front_photo_path: frontPath,
    facts_photo_path: ingredientsPath,
    submitted_by: userId,
    status: 'inbox',
    gate: {
      kind: 'instant-grade',
      verdict,
      cantGrade: verdict == null,
      supplementFactsPath,
      publish: false,
    },
  });
  if (error) {
    console.error('instant grade inbox insert failed', error.message);
    return Response.json({ ok: false, error: 'The photos could not be saved.' }, { status: 500 });
  }

  return Response.json({ ok: true, id });
}
