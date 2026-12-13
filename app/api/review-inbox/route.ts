import { createClient } from '@supabase/supabase-js';
import { isMaster } from '@/lib/auth/master';
import { isAmazonFnsku } from '@/lib/scan/amazonFnsku';
import { reviewGate } from '@/lib/scan/reviewGate';
import {
  CATALOG_FRONT_BUCKET,
  catalogFrontObjectPath,
  catalogFrontProductImage,
  catalogFrontPublicUrl,
  publishedRatingInsert,
} from '@/lib/scan/catalogFrontPhoto';
import { canonicalBrand } from '@/lib/scan/brandNames';
import { tallyFrontStoragePath } from '@/lib/scan/tallyPayload';
import type { ProductImage } from '@/lib/ratingRecord';
import {
  computeVerdictFromInactiveIngredients,
  replaceLimitedStackHonestNote,
} from '@/lib/scan-preview/verdictFromFlags';

const PENDING_COPY = 'This grade is from these photos and is pending verification.';

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signedInEmail(request: Request): Promise<string | null> {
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
  if (error || !data.user?.id || !data.user.email) return null;
  return `${data.user.id}\n${data.user.email}`;
}

function linesOf(value: FormDataEntryValue | null): string[] {
  if (typeof value !== 'string') return [];
  return value.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0);
}

function activesOf(value: FormDataEntryValue | null): { name: string; strength?: string }[] {
  return linesOf(value).map((line) => {
    const parts = line.split(/\s+\|\s+/);
    if (parts.length >= 2 && parts[0] && parts[1]) return { name: parts[0], strength: parts[1] };
    return { name: line };
  });
}

async function publicCatalogFront(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  ratingId: string,
  frontPath: string,
): Promise<ProductImage | null> {
  const objectPath = catalogFrontObjectPath(ratingId);
  const publicUrl = catalogFrontPublicUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', ratingId);
  if (!objectPath || !publicUrl) return null;
  const downloaded = await admin.storage.from('review-inbox').download(frontPath);
  if (downloaded.error || !downloaded.data) {
    console.error('catalog front download failed', downloaded.error?.message ?? 'empty');
    return null;
  }
  const contentType = downloaded.data.type.startsWith('image/') ? downloaded.data.type : 'image/jpeg';
  const uploaded = await admin.storage.from(CATALOG_FRONT_BUCKET).upload(objectPath, downloaded.data, {
    contentType,
    // Only called when this photo-<upc> row does not exist yet. A retry can replace a file left by a failed insert.
    upsert: true,
  });
  if (uploaded.error) {
    console.error('catalog front upload failed', uploaded.error.message);
    return null;
  }
  return catalogFrontProductImage(publicUrl);
}

async function verifiedConflict(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  upc: string,
): Promise<boolean | null> {
  if (!upc) return false;
  const { data, error } = await admin
    .from('rating_records')
    .select('id, barcode, recordStatus')
    .ilike('barcode', `%${upc}%`)
    .limit(20);
  if (error) return null;
  return (data ?? []).some((row) => {
    const barcode = typeof row.barcode === 'string' ? row.barcode : '';
    const tokens = barcode.split(/\s+/);
    return tokens.includes(upc) && row.recordStatus === 'verified';
  });
}

export async function POST(request: Request) {
  const identity = await signedInEmail(request);
  if (!identity) {
    return Response.json({ ok: false, error: 'Sign in to save a preview.' }, { status: 401 });
  }
  const [userId, email] = identity.split('\n');
  const master = isMaster(email);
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
  const brand = canonicalBrand(String(form.get('brand') ?? '').trim());
  const productName = String(form.get('productName') ?? '').trim();
  const category = String(form.get('category') ?? '').trim();
  const formName = String(form.get('form') ?? '').trim();
  const packCount = String(form.get('packCount') ?? '').trim();
  const inactiveLines = linesOf(form.get('inactiveLines'));
  const actives = activesOf(form.get('actives'));
  const intent = String(form.get('intent') ?? '');
  const front = form.get('front');
  const facts = form.get('facts');
  const fromTally = master && String(form.get('fromTally') ?? '') === '1';
  const frontFile = front instanceof File && front.size > 0 ? front : null;
  const factsFile = facts instanceof File && facts.size > 0 ? facts : null;
  if (!fromTally && (!frontFile || !factsFile)) {
    return Response.json({ ok: false, error: 'Both photos are required.' }, { status: 400 });
  }

  const conflict = await verifiedConflict(admin, upc);
  const gate = reviewGate({
    upc,
    brand,
    productName,
    category,
    form: formName,
    packCount,
    inactiveLines,
    frontBytes: frontFile?.size ?? 0,
    factsBytes: factsFile?.size ?? 0,
    frontType: frontFile?.type ?? '',
    factsType: factsFile?.type ?? '',
    photosRequired: !fromTally,
    verifiedConflict: conflict === true,
  });
  if (conflict === null) gate.reasons.push('Verified-row check failed, so nothing can go live');

  const id = crypto.randomUUID();
  let frontPath: string | null = null;
  let factsPath: string | null = null;
  const storedFront = fromTally ? tallyFrontStoragePath(String(form.get('frontPhotoPath') ?? '')) : null;
  if (storedFront) {
    frontPath = `${userId}/${id}/front`;
    const copied = await admin.storage.from('review-inbox').copy(storedFront, frontPath);
    if (copied.error) {
      const downloaded = await admin.storage.from('review-inbox').download(storedFront);
      if (downloaded.error || !downloaded.data) {
        console.error('tally full front was not copied', copied.error.message);
        frontPath = null;
      } else {
        const uploaded = await admin.storage.from('review-inbox').upload(frontPath, downloaded.data, {
          contentType: downloaded.data.type || 'image/jpeg',
          upsert: false,
        });
        if (uploaded.error) {
          console.error('tally full front upload failed', uploaded.error.message);
          frontPath = null;
        }
      }
    }
  }
  if (!frontPath && frontFile) {
    frontPath = `${userId}/${id}/front`;
    const frontUpload = await admin.storage.from('review-inbox').upload(frontPath, Buffer.from(await frontFile.arrayBuffer()), {
      contentType: frontFile.type || 'application/octet-stream',
      upsert: false,
    });
    if (frontUpload.error) {
      console.error('review inbox front upload failed', frontUpload.error.message);
      return Response.json({ ok: false, error: 'The photos could not be saved.' }, { status: 500 });
    }
  }
  if (factsFile) {
    factsPath = `${userId}/${id}/facts`;
    const factsUpload = await admin.storage.from('review-inbox').upload(factsPath, Buffer.from(await factsFile.arrayBuffer()), {
      contentType: factsFile.type || 'application/octet-stream',
      upsert: false,
    });
    if (factsUpload.error) {
      console.error('review inbox facts upload failed', factsUpload.error.message);
      return Response.json({ ok: false, error: 'The photos could not be saved.' }, { status: 500 });
    }
  }

  const forceInbox = !master || intent === 'inbox';
  let destination: 'inbox' | 'published' = 'inbox';
  let verdict: string | null = null;
  if (!forceInbox && gate.pass) {
    const ratingId = `photo-${upc}`;
    const existing = await admin.from('rating_records').select('id, recordStatus').eq('id', ratingId).maybeSingle();
    if (existing.error) {
      gate.reasons.push('Could not check the existing rating row, so nothing was published');
      gate.pass = false;
    } else if (existing.data) {
      gate.reasons.push('A rating row with this id already exists, so it was not overwritten');
      gate.pass = false;
    } else {
      const rollup = computeVerdictFromInactiveIngredients(gate.inactiveIngredients);
      const honestNote = rollup.cause === 'limited_stack'
        ? replaceLimitedStackHonestNote(undefined, rollup.limitedStackTokens ?? [])
        : null;
      const productImage = frontPath ? await publicCatalogFront(admin, ratingId, frontPath) : null;
      if (frontPath && !productImage) {
        gate.reasons.push('The front photo could not be published');
        gate.pass = false;
      } else {
        const published = await admin.from('rating_records').insert(publishedRatingInsert({
          id: ratingId,
          productName,
          brand,
          category,
          barcode: upc,
          form: formName,
          recordStatus: 'provisional-pending-review',
          activeIngredients: actives,
          inactiveIngredients: gate.inactiveIngredients,
          verdict: rollup.verdict,
          honestNote,
          retailers: [],
          sourcesGeneral: ['Photo submission. This grade is from these photos and is pending verification.'],
          ...(productImage ? { productImage } : {}),
        }));
        if (published.error) {
          console.error('provisional rating insert failed', published.error.message);
          gate.reasons.push('The provisional row was not written');
          gate.pass = false;
        } else {
          destination = 'published';
          verdict = rollup.verdict;
        }
      }
    }
  }
  const { error } = await admin.from('review_inbox').insert({
    id,
    upc,
    product_name: productName || null,
    form: formName || null,
    pack_count: packCount || null,
    inactive_lines: inactiveLines,
    front_photo_path: frontPath,
    facts_photo_path: factsPath,
    submitted_by: userId,
    status: destination,
    gate: {
      pass: gate.pass,
      reasons: gate.reasons,
      master,
      brand: brand || null,
      category: category || null,
      actives,
      verdict,
    },
  });
  if (error) {
    console.error('review inbox insert failed', error.message);
    return Response.json({ ok: false, error: 'The preview could not be saved.' }, { status: 500 });
  }

  return Response.json({
    ok: true,
    destination,
    master,
    reasons: master ? gate.reasons : [],
    pendingCopy: destination === 'published' ? PENDING_COPY : null,
    verdict,
  });
}
