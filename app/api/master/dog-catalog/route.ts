import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';
import { bindDogCatalog } from '@/lib/scan/dog/dogCatalog';
import { dogCatalogPayload } from '@/lib/scan/dog/dogCatalogData';
import {
  dogProductFromPublish,
  dogPublishBlock,
  dogPublishMatch,
  mergeDogCatalogRows,
  type DogCatalogRow,
  type DogPublishInput,
} from '@/lib/scan/dog/dogCatalogStore';
import { CATALOG_FRONT_BUCKET } from '@/lib/scan/catalogFrontPhoto';

function publicFrontUrl(id: string): string | null {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '');
  if (!/^https:\/\//.test(base)) return null;
  return `${base}/storage/v1/object/public/${CATALOG_FRONT_BUCKET}/dog/${id}/front`;
}

async function publishedRows(admin: NonNullable<ReturnType<typeof adminClient>>): Promise<DogCatalogRow[]> {
  const rows = await admin
    .from('dog_catalog_products')
    .select('id, published, overlay_of, brand, name, form, size_or_count, category, barcode, barcode_counts, barcode_count_numbers, image_url, ingredients_verbatim, ingredients, grade, grade_before_dose_check, why, dose_check')
    .eq('published', true);
  if (rows.error) throw new Error(rows.error.message);
  return (rows.data ?? []) as DogCatalogRow[];
}

export async function POST(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Dog catalog writes need the server key.' }, { status: 503 });

  const body = await request.json().catch(() => ({})) as Partial<DogPublishInput> & {
    inboxId?: string;
    tallyId?: string;
    frontPhotoPath?: string;
    forceNew?: boolean;
  };
  const input: DogPublishInput = {
    brand: String(body.brand ?? ''),
    name: String(body.name ?? ''),
    barcode: String(body.barcode ?? ''),
    form: String(body.form ?? ''),
    sizeOrCount: String(body.sizeOrCount ?? ''),
    category: String(body.category ?? ''),
    lines: Array.isArray(body.lines) ? body.lines.map((line) => String(line).trim()).filter(Boolean) : [],
    frontPath: typeof body.frontPhotoPath === 'string' && body.frontPhotoPath ? body.frontPhotoPath : null,
    addBarcodeTo: typeof body.addBarcodeTo === 'string' ? body.addBarcodeTo : null,
    forceNew: body.forceNew === true,
  };

  let rows: DogCatalogRow[] = [];
  try {
    rows = await publishedRows(admin);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Dog catalog table is not ready.' }, { status: 503 });
  }
  bindDogCatalog(mergeDogCatalogRows(dogCatalogPayload(), rows));

  const blocked = dogPublishBlock(input);
  if (blocked) {
    const match = dogPublishMatch(input);
    return Response.json({
      ok: false,
      error: blocked,
      match: match ? { id: match.id, name: match.name, sizeOrCount: match.sizeOrCount, barcode: match.barcode } : null,
    }, { status: 409 });
  }

  const match = input.addBarcodeTo ? dogPublishMatch({ ...input, barcode: '' }) ?? dogPublishMatch(input) : null;
  if (input.addBarcodeTo) {
    const targetId = input.addBarcodeTo;
    const existingDb = rows.find((row) => row.id === targetId && !row.overlay_of);
    const code = input.barcode.replace(/\D/g, '');
    if (existingDb) {
      const counts = { ...(existingDb.barcode_counts ?? {}), [code]: input.sizeOrCount.trim() };
      const numbers = { ...(existingDb.barcode_count_numbers ?? {}) };
      const amount = Number((input.sizeOrCount.match(/\d+/) ?? [])[0]);
      if (Number.isFinite(amount)) numbers[code] = amount;
      const tokens = new Set((existingDb.barcode ?? '').split(/\s+/).filter(Boolean));
      tokens.add(code);
      const updated = await admin.from('dog_catalog_products').update({
        barcode: [...tokens].join(' '),
        barcode_counts: counts,
        barcode_count_numbers: numbers,
        updated_at: new Date().toISOString(),
      }).eq('id', targetId);
      if (updated.error) return Response.json({ error: 'The barcode was not added.' }, { status: 503 });
    } else {
      const overlayId = `dog-barcode-${code}`;
      const inserted = await admin.from('dog_catalog_products').upsert({
        id: overlayId,
        published: true,
        overlay_of: targetId,
        brand: input.brand.trim() || match?.brand || 'Dog',
        name: match?.name || input.name.trim(),
        form: input.form.trim(),
        size_or_count: input.sizeOrCount.trim(),
        category: input.category.trim(),
        barcode: code,
        barcode_counts: { [code]: input.sizeOrCount.trim() },
        grade: match?.gradeBeforeDoseCheck ?? 'Clean',
        grade_before_dose_check: match?.gradeBeforeDoseCheck ?? 'Clean',
        ingredients: match?.ingredients ?? [],
        ingredients_verbatim: match?.ingredientsVerbatim ?? '',
        updated_at: new Date().toISOString(),
      });
      if (inserted.error) return Response.json({ error: 'The barcode was not added.' }, { status: 503 });
    }
  } else {
    const id = `dog-master-${input.barcode.replace(/\D/g, '')}`;
    const frontUrl = publicFrontUrl(id);
    if (input.frontPath && frontUrl) {
      const downloaded = await admin.storage.from('review-inbox').download(input.frontPath);
      if (downloaded.error || !downloaded.data) {
        return Response.json({ error: 'The front photo could not be published.' }, { status: 503 });
      }
      const uploaded = await admin.storage.from(CATALOG_FRONT_BUCKET).upload(`dog/${id}/front`, downloaded.data, {
        contentType: downloaded.data.type || 'image/jpeg',
        upsert: true,
      });
      if (uploaded.error) return Response.json({ error: 'The front photo could not be published.' }, { status: 503 });
    }
    const product = dogProductFromPublish(input, id, frontUrl);
    const inserted = await admin.from('dog_catalog_products').insert({
      id: product.id,
      published: true,
      brand: product.brand,
      name: product.name,
      form: product.form,
      size_or_count: product.sizeOrCount,
      category: product.category,
      barcode: product.barcode,
      barcode_counts: product.barcodeCounts,
      barcode_count_numbers: product.barcodeCountNumbers,
      image_url: product.imageUrl,
      ingredients_verbatim: product.ingredientsVerbatim,
      ingredients: product.ingredients,
      grade: product.grade,
      grade_before_dose_check: product.gradeBeforeDoseCheck,
      why: product.why,
      dose_check: product.doseCheck,
    });
    if (inserted.error) return Response.json({ error: inserted.error.message }, { status: 503 });
  }

  if (body.inboxId) await admin.from('dog_review_inbox').update({ status: 'reviewed' }).eq('id', body.inboxId);
  if (body.tallyId) await admin.from('dog_instant_grade_tally').update({ status: 'added' }).eq('id', body.tallyId);
  return Response.json({ ok: true });
}
