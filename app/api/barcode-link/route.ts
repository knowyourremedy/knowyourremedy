import { isAmazonFnsku } from '@/lib/scan/amazonFnsku';
import { planBarcodeLink, type BarcodeLinkRow } from '@/lib/scan/barcodeLink';
import { barcodeLookupKeys } from '@/lib/scan/liveCatalog';
import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';

const COLUMNS = 'id, "productName", brand, barcode, "activeIngredients", "inactiveIngredients"';

function textList(value: FormDataEntryValue | null): string[] {
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

function asRows(data: unknown): BarcodeLinkRow[] {
  if (!Array.isArray(data)) return [];
  const rows: BarcodeLinkRow[] = [];
  for (const item of data) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    if (typeof row.id !== 'string' || typeof row.productName !== 'string' || typeof row.brand !== 'string') continue;
    const actives = Array.isArray(row.activeIngredients) ? row.activeIngredients : [];
    const inactives = Array.isArray(row.inactiveIngredients) ? row.inactiveIngredients : [];
    rows.push({
      id: row.id,
      brand: row.brand,
      productName: row.productName,
      barcode: typeof row.barcode === 'string' ? row.barcode : null,
      activeIngredients: actives.flatMap((active) => {
        if (!active || typeof active !== 'object') return [];
        const named = active as { name?: unknown; strength?: unknown };
        if (typeof named.name !== 'string') return [];
        return [{ name: named.name, strength: typeof named.strength === 'string' ? named.strength : undefined }];
      }),
      inactiveIngredients: inactives.flatMap((inactive) => {
        if (!inactive || typeof inactive !== 'object') return [];
        const named = inactive as { name?: unknown };
        return typeof named.name === 'string' ? [{ name: named.name }] : [];
      }),
    });
  }
  return rows;
}

async function uploadPhoto(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  path: string,
  file: FormDataEntryValue | null,
): Promise<boolean> {
  if (!(file instanceof File) || file.size === 0) return false;
  const saved = await admin.storage.from('review-inbox').upload(path, Buffer.from(await file.arrayBuffer()), {
    contentType: file.type || 'image/jpeg',
    upsert: false,
  });
  return !saved.error;
}

export async function POST(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return Response.json({ action: 'skip' });
  const form = await request.formData().catch(() => null);
  if (!form) return Response.json({ action: 'skip' });
  const rawCode = String(form.get('code') ?? '');
  if (isAmazonFnsku(rawCode)) return Response.json({ action: 'skip' });
  const label = {
    brand: String(form.get('brand') ?? ''),
    productName: String(form.get('productName') ?? ''),
    count: String(form.get('count') ?? ''),
    actives: textList(form.get('actives')),
    inactives: textList(form.get('inactives')),
  };
  const digits = rawCode.replace(/\D/g, '');
  const keys = barcodeLookupKeys(digits);
  const brand = label.brand.trim();
  const [brandRows, takenRows] = await Promise.all([
    brand
      ? admin.from('rating_records').select(COLUMNS).ilike('brand', brand).limit(80)
      : Promise.resolve({ data: [], error: null }),
    keys.length
      ? admin.from('rating_records').select(COLUMNS).or(keys.map((key) => `barcode.ilike.%${key}%`).join(',')).limit(20)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (brandRows.error || takenRows.error) return Response.json({ action: 'skip' });
  const byId = new Map<string, BarcodeLinkRow>();
  for (const row of [...asRows(brandRows.data), ...asRows(takenRows.data)]) byId.set(row.id, row);
  const plan = planBarcodeLink(rawCode, label, [...byId.values()]);
  if (plan.action === 'skip') return Response.json({ action: 'skip' });
  if (plan.action === 'auto') {
    const linked = await admin.rpc('link_empty_barcode', {
      row_id: plan.row.id,
      code: plan.code,
      link_source: 'auto',
      proposal: null,
      actor: user.id,
    });
    if (linked.error || linked.data !== true) return Response.json({ action: 'skip' });
    return Response.json({ action: 'linked' });
  }
  const id = crypto.randomUUID();
  const folder = `${user.id}/${id}`;
  const frontPath = `${folder}/front`;
  const ingredientsPath = `${folder}/ingredients`;
  const factsPath = `${folder}/facts`;
  const [frontOk, ingredientsOk, factsOk] = await Promise.all([
    uploadPhoto(admin, frontPath, form.get('front')),
    uploadPhoto(admin, ingredientsPath, form.get('ingredients')),
    uploadPhoto(admin, factsPath, form.get('facts')),
  ]);
  if (!frontOk || !ingredientsOk || !factsOk) return Response.json({ action: 'skip' });
  const inserted = await admin.from('barcode_link_proposals').insert({
    id,
    scanned_code: plan.code,
    candidate_row_ids: plan.candidates.map((item) => item.row.id),
    match_results: plan.candidates.map((item) => ({
      rowId: item.row.id,
      brand: item.fields.brand,
      name: item.fields.name,
      size_count: item.fields.sizeCount,
      actives: item.fields.actives,
      inactives: item.fields.inactives,
      labelCount: item.fields.labelCount,
      rowCount: item.fields.rowCount,
    })),
    reason: plan.reason,
    label_title: String(form.get('title') ?? '').slice(0, 180) || label.productName,
    front_photo_path: frontPath,
    ingredients_photo_path: ingredientsPath,
    facts_photo_path: factsPath,
    user_id: user.id,
    status: 'pending',
  });
  if (inserted.error) return Response.json({ action: 'skip' });
  return Response.json({ action: 'proposed' });
}
