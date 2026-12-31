import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  ActiveIngredient,
  ActiveSafetyFlag,
  Audience,
  CleanAlternative,
  IngredientFlag,
  ProductImage,
  RatingRecord,
  RecordStatus,
} from '@/lib/ratingRecord';
import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import { barcodeLookupKeys, storedBarcodeMatches } from '@/lib/scan/liveCatalog';

const TABLE = 'rating_records';
const PAGE_SIZE = 1000;

export type RatingReadFailure = { ok: false; error: string };
export type RatingListResult = { ok: true; records: RatingRecord[] } | RatingReadFailure;
export type RatingOneResult = { ok: true; record: RatingRecord | null } | RatingReadFailure;
export type RatingCountResult =
  | { ok: true; total: number; clean: number; caution: number; avoid: number }
  | RatingReadFailure;

const MISSING_ENV =
  'Ratings are unavailable. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.';

let client: SupabaseClient | null = null;

function ratingsClient(): { client: SupabaseClient } | { error: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.error(MISSING_ENV);
    return { error: MISSING_ENV };
  }
  if (!client) {
    try {
      client = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: {
          fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }),
        },
      });
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Could not open the ratings database.';
      console.error(error);
      return { error };
    }
  }
  return { client };
}

function fail(error: string): RatingReadFailure {
  console.error(error);
  return { ok: false, error };
}

function isVerdict(value: unknown): value is Verdict {
  return value === 'clean' || value === 'caution' || value === 'avoid';
}

function readString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  return value;
}

function readMinAge(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return undefined;
}

function readAudience(value: unknown): Audience | undefined {
  if (value === 'adult' || value === 'kids') return value;
  return undefined;
}

function readRecordStatus(value: unknown): RecordStatus | undefined {
  if (value === 'unverified' || value === 'provisional-pending-review' || value === 'verified') {
    return value;
  }
  return undefined;
}

function readProductType(value: unknown): RatingRecord['productType'] | undefined {
  if (
    value === 'OTC'
    || value === 'Vitamin'
    || value === 'Supplement'
    || value === 'Protein Powder'
    || value === 'Drug'
  ) {
    return value;
  }
  return undefined;
}

function readStringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.filter((item): item is string => typeof item === 'string');
}

function isProductImage(value: unknown): value is ProductImage {
  if (!value || typeof value !== 'object') return false;
  const image = value as ProductImage;
  return typeof image.url === 'string'
    && (image.source === 'catalog' || image.source === 'user' || image.source === 'shopper-scan')
    && typeof image.verifiedSku === 'boolean';
}

export function mapRatingRow(row: Record<string, unknown>): RatingRecord | null {
  const id = readString(row.id);
  const productName = readString(row.productName);
  const brand = readString(row.brand);
  const category = readString(row.category);
  if (!id || !productName || !brand || !category) return null;
  if (!isVerdict(row.verdict)) return null;

  const record: RatingRecord = {
    id,
    productName,
    brand,
    category,
    activeIngredients: Array.isArray(row.activeIngredients) ? row.activeIngredients as ActiveIngredient[] : [],
    inactiveIngredients: Array.isArray(row.inactiveIngredients) ? row.inactiveIngredients as IngredientFlag[] : [],
    verdict: row.verdict,
    retailers: Array.isArray(row.retailers)
      ? row.retailers.filter((item): item is string => typeof item === 'string')
      : [],
  };

  const barcode = readString(row.barcode);
  if (barcode) record.barcode = barcode;
  const formulaId = readString(row.formulaId);
  if (formulaId) record.formulaId = formulaId;
  const audience = readAudience(row.audience);
  if (audience) record.audience = audience;
  const minAge = readMinAge(row.minAge);
  if (minAge != null) record.minAge = minAge;
  const minAgeMonths = readMinAge(row.minAgeMonths);
  if (minAgeMonths != null) record.minAgeMonths = minAgeMonths;
  const maxAgeMonths = readMinAge(row.maxAgeMonths);
  if (maxAgeMonths != null) record.maxAgeMonths = maxAgeMonths;
  const form = readString(row.form);
  if (form) record.form = form;
  const recordStatus = readRecordStatus(row.recordStatus);
  if (recordStatus) record.recordStatus = recordStatus;
  const productType = readProductType(row.productType);
  if (productType) record.productType = productType;
  const productSubtype = readString(row.productSubtype);
  if (productSubtype) record.productSubtype = productSubtype;
  const homeopathicSubtype = readString(row.homeopathicSubtype);
  if (homeopathicSubtype) record.homeopathicSubtype = homeopathicSubtype;
  if (row.activeSafetyFlag && typeof row.activeSafetyFlag === 'object') {
    record.activeSafetyFlag = row.activeSafetyFlag as ActiveSafetyFlag;
  }
  const honestNote = readString(row.honestNote);
  if (honestNote) record.honestNote = honestNote;
  const founderHonestNote = readString(row.founderHonestNote);
  if (founderHonestNote) record.founderHonestNote = founderHonestNote;
  if (isProductImage(row.productImage)) record.productImage = row.productImage;
  if (Array.isArray(row.userPhotos)) {
    record.userPhotos = row.userPhotos.filter(isProductImage);
  }
  if (Array.isArray(row.cleanAlternatives)) {
    record.cleanAlternatives = row.cleanAlternatives as CleanAlternative[];
  }
  const sourcesGeneral = readStringList(row.sourcesGeneral);
  if (sourcesGeneral) record.sourcesGeneral = sourcesGeneral;
  const partnerUrl = readString(row.global_partner_url);
  if (partnerUrl) record.global_partner_url = partnerUrl;
  if (typeof row.is_sponsored === 'boolean') record.is_sponsored = row.is_sponsored;
  const sponsorId = readString(row.sponsor_id);
  if (sponsorId) record.sponsor_id = sponsorId;
  if (typeof row.click_tracker_count === 'number' && Number.isFinite(row.click_tracker_count)) {
    record.click_tracker_count = row.click_tracker_count;
  }
  return record;
}

const LIST_COLUMNS_BASE = [
  'id',
  '"productName"',
  'brand',
  'category',
  'barcode',
  '"formulaId"',
  'audience',
  '"minAge"',
  '"minAgeMonths"',
  '"maxAgeMonths"',
  'form',
  '"recordStatus"',
  '"productType"',
  '"productSubtype"',
  '"homeopathicSubtype"',
  '"activeIngredients"',
  '"inactiveIngredients"',
  '"activeSafetyFlag"',
  'verdict',
  '"honestNote"',
  '"founderHonestNote"',
  'retailers',
  '"productImage"',
  '"userPhotos"',
  '"cleanAlternatives"',
  '"sourcesGeneral"',
  'global_partner_url',
  'is_sponsored',
  'sponsor_id',
  'click_tracker_count',
];

const LIST_COLUMNS = LIST_COLUMNS_BASE.join(',');
const LIST_COLUMNS_WITHOUT_MONTHS = LIST_COLUMNS_BASE.filter((column) => column !== '"minAgeMonths"' && column !== '"maxAgeMonths"').join(',');

function missingAgeMonthColumns(message: string | undefined): boolean {
  return Boolean(message && /minAgeMonths|maxAgeMonths/.test(message));
}

function mapRows(rows: unknown[] | null): RatingRecord[] {
  const records: RatingRecord[] = [];
  for (const row of rows ?? []) {
    if (!row || typeof row !== 'object') {
      console.error('rating_records row was not an object');
      continue;
    }
    const mapped = mapRatingRow(row as Record<string, unknown>);
    if (!mapped) {
      const id = (row as { id?: unknown }).id;
      console.error('rating_records row did not match RatingRecord', id);
      continue;
    }
    records.push(mapped);
  }
  return records;
}

export async function fetchAllRatingRecords(): Promise<RatingListResult> {
  const opened = ratingsClient();
  if ('error' in opened) return fail(opened.error);

  const records: RatingRecord[] = [];
  let from = 0;
  for (;;) {
    let { data, error } = await opened.client
      .from(TABLE)
      .select(LIST_COLUMNS)
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error && missingAgeMonthColumns(error.message)) {
      ({ data, error } = await opened.client
        .from(TABLE)
        .select(LIST_COLUMNS_WITHOUT_MONTHS)
        .order('id', { ascending: true })
        .range(from, from + PAGE_SIZE - 1));
    }
    if (error) return fail(`rating_records read failed: ${error.message}`);
    const page = mapRows(data as unknown[] | null);
    records.push(...page);
    const received = data?.length ?? 0;
    if (received < PAGE_SIZE) break;
    from += received;
  }
  return { ok: true, records };
}

export async function fetchRatingById(id: string): Promise<RatingOneResult> {
  const trimmed = id.trim();
  if (!trimmed) return fail('rating_records lookup needs an id');
  const opened = ratingsClient();
  if ('error' in opened) return fail(opened.error);

  let { data, error } = await opened.client
    .from(TABLE)
    .select(LIST_COLUMNS)
    .eq('id', trimmed)
    .maybeSingle();
  if (error && missingAgeMonthColumns(error.message)) {
    ({ data, error } = await opened.client
      .from(TABLE)
      .select(LIST_COLUMNS_WITHOUT_MONTHS)
      .eq('id', trimmed)
      .maybeSingle());
  }
  if (error) return fail(`rating_records id lookup failed: ${error.message}`);
  if (!data) return { ok: true, record: null };
  const mapped = mapRatingRow(data as unknown as Record<string, unknown>);
  if (!mapped) return fail(`rating_records row ${trimmed} did not match RatingRecord`);
  return { ok: true, record: mapped };
}

export async function fetchRatingByBarcode(code: string): Promise<RatingOneResult> {
  const keys = barcodeLookupKeys(code);
  if (keys.length === 0) {
    return fail('Barcode lookup needs 8 to 14 digits.');
  }
  const opened = ratingsClient();
  if ('error' in opened) return fail(opened.error);

  let { data, error } = await opened.client
    .from(TABLE)
    .select(LIST_COLUMNS)
    .or(keys.map((key) => `barcode.ilike.%${key}%`).join(','))
    .limit(20);
  if (error && missingAgeMonthColumns(error.message)) {
    ({ data, error } = await opened.client
      .from(TABLE)
      .select(LIST_COLUMNS_WITHOUT_MONTHS)
      .or(keys.map((key) => `barcode.ilike.%${key}%`).join(','))
      .limit(20));
  }
  if (error) return fail(`rating_records barcode lookup failed: ${error.message}`);
  const matches = mapRows(data as unknown[] | null).filter((record) => storedBarcodeMatches(record.barcode, keys[0]));
  return { ok: true, record: matches[0] ?? null };
}

export async function fetchProvisionalRecords(): Promise<RatingListResult> {
  const opened = ratingsClient();
  if ('error' in opened) return fail(opened.error);
  let { data, error } = await opened.client
    .from(TABLE)
    .select(LIST_COLUMNS)
    .eq('recordStatus', 'provisional-pending-review')
    .order('id', { ascending: true })
    .limit(200);
  if (error && missingAgeMonthColumns(error.message)) {
    ({ data, error } = await opened.client
      .from(TABLE)
      .select(LIST_COLUMNS_WITHOUT_MONTHS)
      .eq('recordStatus', 'provisional-pending-review')
      .order('id', { ascending: true })
      .limit(200));
  }
  if (error) return fail(`provisional rating_records read failed: ${error.message}`);
  return { ok: true, records: mapRows(data as unknown[] | null) };
}

async function countWhere(
  opened: SupabaseClient,
  verdict?: Verdict,
): Promise<{ count: number } | { error: string }> {
  let query = opened.from(TABLE).select('id', { count: 'exact', head: true });
  if (verdict) query = query.eq('verdict', verdict);
  const { count, error } = await query;
  if (error) return { error: error.message };
  return { count: count ?? 0 };
}

export async function countRatingRecords(): Promise<RatingCountResult> {
  const opened = ratingsClient();
  if ('error' in opened) return fail(opened.error);
  const total = await countWhere(opened.client);
  if ('error' in total) return fail(`rating_records count failed: ${total.error}`);
  const clean = await countWhere(opened.client, 'clean');
  if ('error' in clean) return fail(`rating_records clean count failed: ${clean.error}`);
  const caution = await countWhere(opened.client, 'caution');
  if ('error' in caution) return fail(`rating_records caution count failed: ${caution.error}`);
  const avoid = await countWhere(opened.client, 'avoid');
  if ('error' in avoid) return fail(`rating_records avoid count failed: ${avoid.error}`);
  return {
    ok: true,
    total: total.count,
    clean: clean.count,
    caution: caution.count,
    avoid: avoid.count,
  };
}
