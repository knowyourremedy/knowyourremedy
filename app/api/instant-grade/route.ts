import { createClient } from '@supabase/supabase-js';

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
  const upc = String(form.get('upc') ?? '').trim();
  const verdictRaw = String(form.get('verdict') ?? '').trim();
  const verdict = VERDICTS.has(verdictRaw) ? verdictRaw : null;
  const inactiveLines = linesOf(form.get('inactiveLines'));
  const front = form.get('front');
  const ingredients = form.get('ingredients');
  const facts = form.get('facts');
  if (!upc || !(front instanceof File) || !(ingredients instanceof File)) {
    return Response.json({ ok: false, error: 'The front and ingredients photos are required.' }, { status: 400 });
  }

  const id = crypto.randomUUID();
  const folder = `${userId}/${id}`;
  const frontPath = `${folder}/front`;
  const ingredientsPath = `${folder}/ingredients`;
  const frontUpload = await admin.storage.from('review-inbox').upload(frontPath, Buffer.from(await front.arrayBuffer()), {
    contentType: front.type || 'image/jpeg',
    upsert: false,
  });
  if (frontUpload.error) {
    console.error('instant grade front upload failed', frontUpload.error.message);
    return Response.json({ ok: false, error: 'The photos could not be saved.' }, { status: 500 });
  }
  const ingredientsUpload = await admin.storage.from('review-inbox').upload(
    ingredientsPath,
    Buffer.from(await ingredients.arrayBuffer()),
    { contentType: ingredients.type || 'image/jpeg', upsert: false },
  );
  if (ingredientsUpload.error) {
    console.error('instant grade ingredients upload failed', ingredientsUpload.error.message);
    return Response.json({ ok: false, error: 'The photos could not be saved.' }, { status: 500 });
  }

  let supplementFactsPath: string | null = null;
  if (facts instanceof File && facts.size > 0) {
    supplementFactsPath = `${folder}/supplement-facts`;
    const factsUpload = await admin.storage.from('review-inbox').upload(
      supplementFactsPath,
      Buffer.from(await facts.arrayBuffer()),
      { contentType: facts.type || 'image/jpeg', upsert: false },
    );
    if (factsUpload.error) {
      console.error('instant grade facts upload failed', factsUpload.error.message);
      return Response.json({ ok: false, error: 'The photos could not be saved.' }, { status: 500 });
    }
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
