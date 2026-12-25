import { AUTO_LINK_DAILY_LIMIT, labelFromStoredRead, planBarcodeLink, type BarcodeLinkPlan, type BarcodeLinkRow, type ScoredCandidate } from '@/lib/scan/barcodeLink';
import { recordLogoFrontOffer } from '@/lib/scan/barcodePhotoOffer';
import { barcodeLookupKeys } from '@/lib/scan/liveCatalog';
import { isMaster } from '@/lib/auth/master';
import { appendBarcodeWithCount, countLabelForAppend } from '@/lib/scan/appendBarcode';
import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';

const COLUMNS = 'id, "productName", brand, barcode, form, "activeIngredients", "inactiveIngredients"';

type StoredRead = {
  id: string;
  user_id: string;
  scanned_code: string;
  brand: string;
  product_name: string;
  count_text: string;
  form: string;
  actives: unknown;
  inactives: unknown;
  front_photo_path: string | null;
  ingredients_photo_path: string | null;
  facts_photo_path: string | null;
  missing_photos: unknown;
};

function textList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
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
      form: typeof row.form === 'string' ? row.form : '',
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

async function pageRows(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  run: (from: number, to: number) => Promise<{ data: unknown; error: { message?: string } | null }>,
): Promise<{ rows: BarcodeLinkRow[]; error: boolean }> {
  const rows: BarcodeLinkRow[] = [];
  const size = 500;
  for (let from = 0; ; from += size) {
    const page = await run(from, from + size - 1);
    if (page.error) return { rows, error: true };
    const received = Array.isArray(page.data) ? page.data.length : 0;
    rows.push(...asRows(page.data));
    if (received < size) break;
  }
  return { rows, error: false };
}

function sameCandidates(stored: unknown, ids: string[]): boolean {
  if (!Array.isArray(stored)) return false;
  const left = stored.filter((id): id is string => typeof id === 'string').slice().sort();
  const right = [...ids].sort();
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

export async function postBarcodeLink(request: Request, injected?: {
  user: { id: string; email: string };
  admin: NonNullable<ReturnType<typeof adminClient>>;
}): Promise<Response> {
  const user = injected?.user ?? await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = injected?.admin ?? adminClient();
  if (!admin) return Response.json({ action: 'skip' });
  const body = await request.json().catch(() => ({})) as { ref?: string; autoAdd?: boolean };
  const ref = typeof body.ref === 'string' ? body.ref : '';
  const master = isMaster(user.email);
  const masterAuto = master && body.autoAdd !== false;
  if (!ref) return Response.json({ action: 'skip' });
  const stored = await admin
    .from('barcode_link_reads')
    .update({ used_at: new Date().toISOString() })
    .eq('id', ref)
    .eq('user_id', user.id)
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .select('id, user_id, scanned_code, brand, product_name, count_text, form, actives, inactives, front_photo_path, ingredients_photo_path, facts_photo_path, missing_photos')
    .maybeSingle();
  if (stored.error || !stored.data) return Response.json({ action: 'skip' });
  const read = stored.data as StoredRead;
  const facts = labelFromStoredRead(read);
  const keys = barcodeLookupKeys(facts.code.replace(/\D/g, ''));
  const brand = facts.label.brand.trim();
  const [brandRows, takenRows] = await Promise.all([
    brand
      ? pageRows(admin, async (from, to) => admin.from('rating_records').select(COLUMNS).ilike('brand', brand).order('id', { ascending: true }).range(from, to))
      : Promise.resolve({ rows: [] as BarcodeLinkRow[], error: false }),
    keys.length
      ? pageRows(admin, async (from, to) => admin.from('rating_records').select(COLUMNS).or(keys.map((key) => `barcode.ilike.%${key}%`).join(',')).order('id', { ascending: true }).range(from, to))
      : Promise.resolve({ rows: [] as BarcodeLinkRow[], error: false }),
  ]);
  if (brandRows.error || takenRows.error) return Response.json({ action: 'skip' });
  const byId = new Map<string, BarcodeLinkRow>();
  for (const row of [...brandRows.rows, ...takenRows.rows]) byId.set(row.id, row);
  let plan: BarcodeLinkPlan = planBarcodeLink(facts.code, facts.label, [...byId.values()], { masterAuto });
  if (plan.action === 'auto' && master && body.autoAdd === false) {
    plan = {
      action: 'propose',
      code: plan.code,
      candidates: [{ row: plan.row, fields: { brand: true, name: true, sizeCount: true, actives: true, inactives: true, labelCount: '', rowCount: '' } }],
      reason: 'Auto-add is off for this Master scan.',
    };
  }
  if (plan.action === 'auto') {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const recent = await admin
      .from('barcode_link_log')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('source', 'auto')
      .gte('created_at', since);
    const used = recent.count ?? 0;
    if (!recent.error && used >= AUTO_LINK_DAILY_LIMIT) {
      const held: ScoredCandidate = {
        row: plan.row,
        fields: { brand: true, name: true, sizeCount: true, actives: true, inactives: true, labelCount: '', rowCount: '' },
      };
      plan = { action: 'propose', code: plan.code, candidates: [held], reason: 'More than 20 automatic links in the last 24 hours' };
    }
  }
  if (plan.action === 'skip') return Response.json({ action: 'skip' });
  if (plan.action === 'auto') {
    if (masterAuto) {
      const linked = await appendBarcodeWithCount(admin, {
        rowId: plan.row.id,
        code: plan.code,
        countLabel: countLabelForAppend(facts.label.count, plan.row.productName),
        source: 'auto',
        proposalId: null,
        actor: user.id,
      });
      if (!linked.ok) return Response.json({ action: 'skip' });
    } else {
      const linked = await admin.rpc('link_empty_barcode', {
        row_id: plan.row.id,
        code: plan.code,
        link_source: 'auto',
        proposal: null,
        actor: user.id,
      });
      if (linked.error || linked.data !== true) return Response.json({ action: 'skip' });
    }
    await recordLogoFrontOffer(admin, {
      rowId: plan.row.id,
      barcode: plan.code,
      source: 'auto',
      frontPath: read.front_photo_path,
    });
    return Response.json({ action: 'linked' });
  }
  const candidateIds = plan.candidates.map((item) => item.row.id);
  const candidateKey = [...candidateIds].sort().join('|');
  const pending = await admin
    .from('barcode_link_proposals')
    .select('id, candidate_row_ids')
    .eq('status', 'pending')
    .eq('scanned_code', plan.code)
    .eq('candidate_key', candidateKey);
  const existing = (pending.data ?? []).find((row) => sameCandidates(row.candidate_row_ids, candidateIds));
  if (existing) return Response.json({ action: 'proposed', id: existing.id });
  const missing = textList(read.missing_photos);
  const inserted = await admin.from('barcode_link_proposals').insert({
    scanned_code: plan.code,
    candidate_row_ids: candidateIds,
    candidate_key: candidateKey,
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
    label_title: facts.title.slice(0, 180),
    front_photo_path: read.front_photo_path,
    ingredients_photo_path: read.ingredients_photo_path,
    facts_photo_path: read.facts_photo_path,
    missing_photos: missing,
    user_id: user.id,
    status: 'pending',
  });
  if (inserted.error) {
    if (inserted.error.code === '23505') {
      const again = await admin
        .from('barcode_link_proposals')
        .select('id')
        .eq('status', 'pending')
        .eq('scanned_code', plan.code)
        .eq('candidate_key', candidateKey)
        .maybeSingle();
      if (again.data?.id) return Response.json({ action: 'proposed', id: again.data.id });
    }
    return Response.json({ action: 'skip' });
  }
  return Response.json({ action: 'proposed' });
}

export async function POST(request: Request) {
  return postBarcodeLink(request);
}
