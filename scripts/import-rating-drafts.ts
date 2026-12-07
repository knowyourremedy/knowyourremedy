/**
 * Load every RatingRecord array under lib/rating-drafts and either emit
 * INSERT SQL or upsert through the Supabase service role.
 *
 *   npx tsx scripts/import-rating-drafts.ts --emit-sql <dir>
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/import-rating-drafts.ts --insert
 *
 * index.ts only re-exports the batch files, so it is not loaded. Clean Picks
 * are not read. Run this from the repository root.
 *
 * Omitted is_sponsored and click_tracker_count use the table defaults
 * (false and 0). An explicit null is inserted as null. created_at and
 * updated_at are left to the table defaults.
 *
 * Duplicate ids are emitted and listed. ON CONFLICT (id) DO NOTHING keeps
 * the first row in chunk order.
 */

import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { canonicalBrand } from '../lib/scan/brandNames';

const DRAFT_DIR = path.join(process.cwd(), 'lib', 'rating-drafts');
const CHUNK_BYTES = 800 * 1024;
const INSERT_BATCH = 200;

const VERDICTS = new Set(['clean', 'caution', 'avoid']);
const AUDIENCES = new Set(['adult', 'kids']);
const STATUSES = new Set(['unverified', 'provisional-pending-review', 'verified']);
const PRODUCT_TYPES = new Set(['OTC', 'Vitamin', 'Supplement', 'Protein Powder', 'Drug']);
const RISK_LEVELS = new Set(['cleared', 'limited', 'moderate', 'high']);
const CAPPED_AT = new Set(['caution', 'avoid']);
const IMAGE_SOURCES = new Set(['catalog', 'user']);

const RECORD_KEYS = new Set([
  'id',
  'productName',
  'brand',
  'category',
  'barcode',
  'formulaId',
  'audience',
  'minAge',
  'form',
  'recordStatus',
  'productType',
  'productSubtype',
  'homeopathicSubtype',
  'activeIngredients',
  'inactiveIngredients',
  'activeSafetyFlag',
  'verdict',
  'honestNote',
  'founderHonestNote',
  'retailers',
  'productImage',
  'userPhotos',
  'cleanAlternatives',
  'sourcesGeneral',
  'global_partner_url',
  'is_sponsored',
  'sponsor_id',
  'click_tracker_count',
]);

type Occurrence = {
  file: string;
  exportName: string;
  index: number;
};

type InvalidRow = Occurrence & {
  id: string | null;
  reasons: string[];
};

type SkippedExport = {
  file: string;
  exportName: string;
  reason: string;
};

type MappedRow = {
  id: string;
  productName: string;
  brand: string;
  category: string;
  barcode: string | null;
  formulaId: string | null;
  audience: string | null;
  minAge: number | null;
  form: string | null;
  recordStatus: string | null;
  productType: string | null;
  productSubtype: string | null;
  homeopathicSubtype: string | null;
  activeIngredients: unknown;
  inactiveIngredients: unknown;
  activeSafetyFlag: unknown | null;
  verdict: string;
  honestNote: string | null;
  founderHonestNote: string | null;
  retailers: unknown;
  productImage: unknown | null;
  userPhotos: unknown | null;
  cleanAlternatives: unknown | null;
  sourcesGeneral: unknown | null;
  global_partner_url: string | null;
  is_sponsored: boolean | null | undefined;
  sponsor_id: string | null;
  click_tracker_count: number | null | undefined;
};

type LoadedRow = {
  where: Occurrence;
  row: MappedRow;
};

const COLUMNS = [
  'id',
  '"productName"',
  'brand',
  'category',
  'barcode',
  '"formulaId"',
  'audience',
  '"minAge"',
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
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function looksLikeRecord(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.productName === 'string' &&
    typeof value.verdict === 'string' &&
    Array.isArray(value.activeIngredients) &&
    Array.isArray(value.inactiveIngredients) &&
    Array.isArray(value.retailers)
  );
}

function annotatedRecordExports(source: string): Set<string> {
  const names = new Set<string>();
  const re = /export const (\w+)[^\n]*RatingRecord\[\]/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source)) !== null) {
    names.add(match[1]);
  }
  return names;
}

function describeValue(value: unknown): string {
  if (Array.isArray(value)) {
    if (value.length === 0) return 'empty array';
    const first = value[0];
    if (isRecord(first)) {
      return `array of ${value.length} objects with keys ${Object.keys(first).sort().join(', ')}`;
    }
    return `array of ${value.length} ${typeof first} values`;
  }
  if (value === null) return 'null';
  return typeof value;
}

function present(value: unknown): boolean {
  return value !== undefined;
}

function jsonKeyPresent(value: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key) && value[key] !== undefined;
}

function requireString(value: unknown, label: string, reasons: string[]): string | null {
  if (typeof value !== 'string') {
    reasons.push(`${label} is required text`);
    return null;
  }
  return value;
}

function optionalString(value: unknown, label: string, reasons: string[]): string | null {
  if (!present(value) || value === null) return null;
  if (typeof value !== 'string') {
    reasons.push(`${label} must be text or null`);
    return null;
  }
  return value;
}

function optionalUnion(
  value: unknown,
  label: string,
  allowed: Set<string>,
  constraint: string,
  reasons: string[],
): string | null {
  if (!present(value) || value === null) return null;
  if (typeof value !== 'string' || !allowed.has(value)) {
    reasons.push(`${constraint}: ${label} must be one of ${[...allowed].join('|')}`);
    return null;
  }
  return value;
}

function checkStringArray(value: unknown, label: string, constraint: string, reasons: string[]): unknown[] | null {
  if (!Array.isArray(value)) {
    reasons.push(`${constraint}: ${label} must be a jsonb array`);
    return null;
  }
  value.forEach((item, index) => {
    if (typeof item !== 'string') {
      reasons.push(`${constraint}: ${label}[${index}] must be text`);
    }
  });
  return value;
}

function checkActiveIngredients(value: unknown, reasons: string[]): unknown[] | null {
  if (!Array.isArray(value)) {
    reasons.push('rating_records_active_ingredients_check: activeIngredients must be a jsonb array');
    return null;
  }
  value.forEach((item, index) => {
    if (!isRecord(item)) {
      reasons.push(`rating_records_active_ingredients_check: activeIngredients[${index}] must be an object`);
      return;
    }
    if (typeof item.name !== 'string') {
      reasons.push(`rating_records_active_ingredients_check: activeIngredients[${index}].name must be text`);
    }
    if (jsonKeyPresent(item, 'strength') && typeof item.strength !== 'string') {
      reasons.push(`rating_records_active_ingredients_check: activeIngredients[${index}].strength must be text`);
    }
  });
  return value;
}

function checkInactiveIngredients(value: unknown, reasons: string[]): unknown[] | null {
  if (!Array.isArray(value)) {
    reasons.push('rating_records_inactive_ingredients_check: inactiveIngredients must be a jsonb array');
    return null;
  }
  value.forEach((item, index) => {
    if (!isRecord(item)) {
      reasons.push(`rating_records_inactive_ingredients_check: inactiveIngredients[${index}] must be an object`);
      return;
    }
    if (typeof item.name !== 'string') {
      reasons.push(`rating_records_inactive_ingredients_check: inactiveIngredients[${index}].name must be text`);
    }
    if (typeof item.riskLevel !== 'string' || !RISK_LEVELS.has(item.riskLevel)) {
      reasons.push(
        `rating_records_inactive_ingredients_check: inactiveIngredients[${index}].riskLevel must be cleared|limited|moderate|high`,
      );
    }
    if (jsonKeyPresent(item, 'source') && typeof item.source !== 'string') {
      reasons.push(`rating_records_inactive_ingredients_check: inactiveIngredients[${index}].source must be text`);
    }
    if (jsonKeyPresent(item, 'why') && typeof item.why !== 'string') {
      reasons.push(`rating_records_inactive_ingredients_check: inactiveIngredients[${index}].why must be text`);
    }
    if (jsonKeyPresent(item, 'stackCountExempt') && typeof item.stackCountExempt !== 'boolean') {
      reasons.push(
        `rating_records_inactive_ingredients_check: inactiveIngredients[${index}].stackCountExempt must be boolean`,
      );
    }
  });
  return value;
}

function checkSafetyFlag(value: unknown, reasons: string[]): unknown | null {
  if (!present(value) || value === null) return null;
  if (!isRecord(value)) {
    reasons.push('rating_records_active_safety_flag_check: activeSafetyFlag must be an object');
    return null;
  }
  if (typeof value.description !== 'string' || typeof value.source !== 'string') {
    reasons.push('rating_records_active_safety_flag_check: description and source must be text');
  }
  if (typeof value.cappedAt !== 'string' || !CAPPED_AT.has(value.cappedAt)) {
    reasons.push('rating_records_active_safety_flag_check: cappedAt must be caution|avoid');
  }
  return value;
}

function checkImage(value: unknown, label: string, reasons: string[]): boolean {
  if (!isRecord(value)) {
    reasons.push(`${label} must be an object`);
    return false;
  }
  if (typeof value.url !== 'string') reasons.push(`${label}.url must be text`);
  if (typeof value.source !== 'string' || !IMAGE_SOURCES.has(value.source)) {
    reasons.push(`${label}.source must be catalog|user`);
  }
  if (typeof value.verifiedSku !== 'boolean') reasons.push(`${label}.verifiedSku must be boolean`);
  return true;
}

function checkProductImage(value: unknown, reasons: string[]): unknown | null {
  if (!present(value) || value === null) return null;
  checkImage(value, 'rating_records_product_image_check: productImage', reasons);
  return value;
}

function checkUserPhotos(value: unknown, reasons: string[]): unknown[] | null {
  if (!present(value) || value === null) return null;
  if (!Array.isArray(value)) {
    reasons.push('rating_records_user_photos_check: userPhotos must be a jsonb array');
    return null;
  }
  value.forEach((item, index) => {
    checkImage(item, `rating_records_user_photos_check: userPhotos[${index}]`, reasons);
  });
  return value;
}

function checkAlternatives(value: unknown, reasons: string[]): unknown[] | null {
  if (!present(value) || value === null) return null;
  if (!Array.isArray(value)) {
    reasons.push('rating_records_clean_alternatives_check: cleanAlternatives must be a jsonb array');
    return null;
  }
  value.forEach((item, index) => {
    if (!isRecord(item) || typeof item.productId !== 'string' || typeof item.rankReason !== 'string') {
      reasons.push(
        `rating_records_clean_alternatives_check: cleanAlternatives[${index}] needs productId and rankReason text`,
      );
    }
  });
  return value;
}

function mapRecord(value: Record<string, unknown>, reasons: string[]): MappedRow | null {
  const id = requireString(value.id, 'id', reasons);
  const productName = requireString(value.productName, 'productName', reasons);
  const brand = requireString(value.brand, 'brand', reasons);
  const category = requireString(value.category, 'category', reasons);
  if (typeof value.verdict !== 'string' || !VERDICTS.has(value.verdict)) {
    reasons.push("rating_records_verdict_check: verdict must be 'clean'|'caution'|'avoid'");
  }
  const activeIngredients = checkActiveIngredients(value.activeIngredients, reasons);
  const inactiveIngredients = checkInactiveIngredients(value.inactiveIngredients, reasons);
  const retailers = checkStringArray(value.retailers, 'retailers', 'rating_records_retailers_check', reasons);
  let minAge: number | null = null;
  if (present(value.minAge) && value.minAge !== null) {
    if (typeof value.minAge !== 'number' || !Number.isFinite(value.minAge)) {
      reasons.push('minAge must be a finite number or null');
    } else {
      minAge = value.minAge;
    }
  }
  let isSponsored: boolean | null | undefined;
  if (!present(value.is_sponsored)) isSponsored = undefined;
  else if (value.is_sponsored === null) isSponsored = null;
  else if (typeof value.is_sponsored !== 'boolean') {
    reasons.push('is_sponsored must be boolean or null');
    isSponsored = undefined;
  } else isSponsored = value.is_sponsored;
  let clickTracker: number | null | undefined;
  if (!present(value.click_tracker_count)) clickTracker = undefined;
  else if (value.click_tracker_count === null) clickTracker = null;
  else if (typeof value.click_tracker_count !== 'number' || !Number.isInteger(value.click_tracker_count)) {
    reasons.push('click_tracker_count must be an integer or null');
    clickTracker = undefined;
  } else clickTracker = value.click_tracker_count;

  const sourcesGeneral =
    !present(value.sourcesGeneral) || value.sourcesGeneral === null
      ? null
      : checkStringArray(value.sourcesGeneral, 'sourcesGeneral', 'rating_records_sources_general_check', reasons);
  const barcode = optionalString(value.barcode, 'barcode', reasons);
  const formulaId = optionalString(value.formulaId, 'formulaId', reasons);
  const audience = optionalUnion(value.audience, 'audience', AUDIENCES, 'rating_records_audience_check', reasons);
  const form = optionalString(value.form, 'form', reasons);
  const recordStatus = optionalUnion(
    value.recordStatus,
    'recordStatus',
    STATUSES,
    'rating_records_record_status_check',
    reasons,
  );
  const productType = optionalUnion(
    value.productType,
    'productType',
    PRODUCT_TYPES,
    'rating_records_product_type_check',
    reasons,
  );
  const productSubtype = optionalString(value.productSubtype, 'productSubtype', reasons);
  const homeopathicSubtype = optionalString(value.homeopathicSubtype, 'homeopathicSubtype', reasons);
  const activeSafetyFlag = checkSafetyFlag(value.activeSafetyFlag, reasons);
  const honestNote = optionalString(value.honestNote, 'honestNote', reasons);
  const founderHonestNote = optionalString(value.founderHonestNote, 'founderHonestNote', reasons);
  const productImage = checkProductImage(value.productImage, reasons);
  const userPhotos = checkUserPhotos(value.userPhotos, reasons);
  const cleanAlternatives = checkAlternatives(value.cleanAlternatives, reasons);
  const globalPartnerUrl = optionalString(value.global_partner_url, 'global_partner_url', reasons);
  const sponsorId = optionalString(value.sponsor_id, 'sponsor_id', reasons);

  if (
    reasons.length > 0 ||
    !id ||
    !productName ||
    !brand ||
    !category ||
    !activeIngredients ||
    !inactiveIngredients ||
    !retailers ||
    typeof value.verdict !== 'string'
  ) {
    return null;
  }

  return {
    id,
    productName,
    brand,
    category,
    barcode,
    formulaId,
    audience,
    minAge,
    form,
    recordStatus,
    productType,
    productSubtype,
    homeopathicSubtype,
    activeIngredients,
    inactiveIngredients,
    activeSafetyFlag,
    verdict: value.verdict,
    honestNote,
    founderHonestNote,
    retailers,
    productImage,
    userPhotos,
    cleanAlternatives,
    sourcesGeneral,
    global_partner_url: globalPartnerUrl,
    is_sponsored: isSponsored,
    sponsor_id: sponsorId,
    click_tracker_count: clickTracker,
  };
}

function dollarQuote(value: string): string {
  let tag = 'r';
  while (value.includes(`$${tag}$`)) tag += 'r';
  return `$${tag}$${value}$${tag}$`;
}

function sqlJson(value: unknown): string {
  return `${dollarQuote(JSON.stringify(value))}::jsonb`;
}

function sqlText(value: string | null): string {
  if (value === null) return 'null';
  return dollarQuote(value);
}

function sqlValue(row: MappedRow, column: (typeof COLUMNS)[number]): string {
  switch (column) {
    case 'id':
      return dollarQuote(row.id);
    case '"productName"':
      return dollarQuote(row.productName);
    case 'brand':
      return dollarQuote(canonicalBrand(row.brand));
    case 'category':
      return dollarQuote(row.category);
    case 'barcode':
      return sqlText(row.barcode);
    case '"formulaId"':
      return sqlText(row.formulaId);
    case 'audience':
      return sqlText(row.audience);
    case '"minAge"':
      return row.minAge === null ? 'null' : JSON.stringify(row.minAge);
    case 'form':
      return sqlText(row.form);
    case '"recordStatus"':
      return sqlText(row.recordStatus);
    case '"productType"':
      return sqlText(row.productType);
    case '"productSubtype"':
      return sqlText(row.productSubtype);
    case '"homeopathicSubtype"':
      return sqlText(row.homeopathicSubtype);
    case '"activeIngredients"':
      return sqlJson(row.activeIngredients);
    case '"inactiveIngredients"':
      return sqlJson(row.inactiveIngredients);
    case '"activeSafetyFlag"':
      return row.activeSafetyFlag === null ? 'null' : sqlJson(row.activeSafetyFlag);
    case 'verdict':
      return dollarQuote(row.verdict);
    case '"honestNote"':
      return sqlText(row.honestNote);
    case '"founderHonestNote"':
      return sqlText(row.founderHonestNote);
    case 'retailers':
      return sqlJson(row.retailers);
    case '"productImage"':
      return row.productImage === null ? 'null' : sqlJson(row.productImage);
    case '"userPhotos"':
      return row.userPhotos === null ? 'null' : sqlJson(row.userPhotos);
    case '"cleanAlternatives"':
      return row.cleanAlternatives === null ? 'null' : sqlJson(row.cleanAlternatives);
    case '"sourcesGeneral"':
      return row.sourcesGeneral === null ? 'null' : sqlJson(row.sourcesGeneral);
    case 'global_partner_url':
      return sqlText(row.global_partner_url);
    case 'is_sponsored':
      if (row.is_sponsored === undefined) return 'default';
      if (row.is_sponsored === null) return 'null';
      return row.is_sponsored ? 'true' : 'false';
    case 'sponsor_id':
      return sqlText(row.sponsor_id);
    case 'click_tracker_count':
      if (row.click_tracker_count === undefined) return 'default';
      if (row.click_tracker_count === null) return 'null';
      return String(row.click_tracker_count);
    default:
      return 'null';
  }
}

function rowTuple(row: MappedRow): string {
  return `  (${COLUMNS.map((column) => sqlValue(row, column)).join(', ')})`;
}

function insertStatement(tuples: string[]): string {
  return `insert into public.rating_records (\n  ${COLUMNS.join(',\n  ')}\n) values\n${tuples.join(',\n')}\non conflict (id) do nothing;\n`;
}

function toInsertPayload(row: MappedRow): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: row.id,
    productName: row.productName,
    brand: canonicalBrand(row.brand),
    category: row.category,
    barcode: row.barcode,
    formulaId: row.formulaId,
    audience: row.audience,
    minAge: row.minAge,
    form: row.form,
    recordStatus: row.recordStatus,
    productType: row.productType,
    productSubtype: row.productSubtype,
    homeopathicSubtype: row.homeopathicSubtype,
    activeIngredients: row.activeIngredients,
    inactiveIngredients: row.inactiveIngredients,
    activeSafetyFlag: row.activeSafetyFlag,
    verdict: row.verdict,
    honestNote: row.honestNote,
    founderHonestNote: row.founderHonestNote,
    retailers: row.retailers,
    productImage: row.productImage,
    userPhotos: row.userPhotos,
    cleanAlternatives: row.cleanAlternatives,
    sourcesGeneral: row.sourcesGeneral,
    global_partner_url: row.global_partner_url,
    sponsor_id: row.sponsor_id,
  };
  if (row.is_sponsored !== undefined) payload.is_sponsored = row.is_sponsored;
  if (row.click_tracker_count !== undefined) payload.click_tracker_count = row.click_tracker_count;
  return payload;
}

async function loadDrafts(): Promise<{
  rows: LoadedRow[];
  invalid: InvalidRow[];
  skipped: SkippedExport[];
  perBatchFile: Record<string, { records: number; emitted: number; invalid: number }>;
  unmappedKeyCounts: Record<string, number>;
  loadErrors: { file: string; message: string }[];
}> {
  const files = fs
    .readdirSync(DRAFT_DIR)
    .filter((name) => name.endsWith('.ts') && name !== 'index.ts')
    .sort((a, b) => a.localeCompare(b));
  const rows: LoadedRow[] = [];
  const invalid: InvalidRow[] = [];
  const skipped: SkippedExport[] = [
    {
      file: 'index.ts',
      exportName: '*',
      reason: 'Re-export barrel. The batch files are loaded directly so each record is counted once.',
    },
  ];
  const perBatchFile: Record<string, { records: number; emitted: number; invalid: number }> = {};
  const unmappedKeyCounts: Record<string, number> = {};
  const loadErrors: { file: string; message: string }[] = [];

  for (const file of files) {
    const fullPath = path.join(DRAFT_DIR, file);
    const source = fs.readFileSync(fullPath, 'utf8');
    const annotated = annotatedRecordExports(source);
    let imported: Record<string, unknown>;
    try {
      imported = (await import(fullPath)) as Record<string, unknown>;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      loadErrors.push({ file, message });
      continue;
    }
    const counts = { records: 0, emitted: 0, invalid: 0 };
    for (const exportName of Object.keys(imported).sort((a, b) => a.localeCompare(b))) {
      const value = imported[exportName];
      const isCandidate =
        annotated.has(exportName) ||
        (Array.isArray(value) && value.length > 0 && value.every(looksLikeRecord));
      if (!isCandidate) {
        skipped.push({ file, exportName, reason: describeValue(value) });
        continue;
      }
      if (!Array.isArray(value)) {
        skipped.push({ file, exportName, reason: `Annotated RatingRecord[] but runtime value is ${describeValue(value)}` });
        continue;
      }
      value.forEach((item, index) => {
        counts.records += 1;
        const where = { file, exportName, index };
        if (!isRecord(item)) {
          counts.invalid += 1;
          invalid.push({ ...where, id: null, reasons: ['row is not an object'] });
          return;
        }
        for (const key of Object.keys(item)) {
          if (!RECORD_KEYS.has(key)) unmappedKeyCounts[key] = (unmappedKeyCounts[key] ?? 0) + 1;
        }
        const reasons: string[] = [];
        const mapped = mapRecord(item, reasons);
        if (!mapped || reasons.length > 0) {
          counts.invalid += 1;
          invalid.push({
            ...where,
            id: typeof item.id === 'string' ? item.id : null,
            reasons: reasons.length > 0 ? reasons : ['row failed validation'],
          });
          return;
        }
        counts.emitted += 1;
        rows.push({ where, row: mapped });
      });
    }
    perBatchFile[file] = counts;
    if ((files.indexOf(file) + 1) % 50 === 0) {
      console.error(`loaded ${files.indexOf(file) + 1}/${files.length} files, ${rows.length} rows`);
    }
  }
  return { rows, invalid, skipped, perBatchFile, unmappedKeyCounts, loadErrors };
}

function duplicateReport(rows: LoadedRow[]): { id: string; occurrences: Occurrence[] }[] {
  const byId = new Map<string, Occurrence[]>();
  for (const loaded of rows) {
    const list = byId.get(loaded.row.id) ?? [];
    list.push(loaded.where);
    byId.set(loaded.row.id, list);
  }
  return [...byId.entries()]
    .filter(([, occurrences]) => occurrences.length > 1)
    .map(([id, occurrences]) => ({ id, occurrences }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

function emitSql(dir: string, rows: LoadedRow[]): { file: string; rows: number; bytes: number }[] {
  fs.mkdirSync(dir, { recursive: true });
  const header =
    '-- Generated by scripts/import-rating-drafts.ts\n' +
    '-- public.rating_records from lib/rating-drafts. No Clean Picks rows.\n' +
    '-- ON CONFLICT (id) DO NOTHING. Apply chunk files in numeric order.\n' +
    '-- Omitted is_sponsored and click_tracker_count use the table defaults.\n\n';
  const chunks: { file: string; rows: number; bytes: number }[] = [];
  let chunkRows: LoadedRow[] = [];
  let chunkSql = header;
  let statementRows: string[] = [];
  let statementSql = '';

  const flushStatement = () => {
    if (statementRows.length === 0) return;
    statementSql = insertStatement(statementRows);
    chunkSql += statementSql;
    statementRows = [];
    statementSql = '';
  };

  const flushChunk = () => {
    flushStatement();
    if (chunkRows.length === 0) return;
    const file = `chunk-${String(chunks.length + 1).padStart(4, '0')}.sql`;
    fs.writeFileSync(path.join(dir, file), chunkSql);
    chunks.push({ file, rows: chunkRows.length, bytes: Buffer.byteLength(chunkSql) });
    chunkRows = [];
    chunkSql = header;
  };

  for (const loaded of rows) {
    const tuple = rowTuple(loaded.row);
    const nextStatement = insertStatement([...statementRows, tuple]);
    if (Buffer.byteLength(chunkSql) + Buffer.byteLength(nextStatement) > CHUNK_BYTES && chunkRows.length > 0) {
      flushChunk();
    }
    if (Buffer.byteLength(header) + Buffer.byteLength(insertStatement([tuple])) > CHUNK_BYTES) {
      flushStatement();
      const alone = header + insertStatement([tuple]);
      const file = `chunk-${String(chunks.length + 1).padStart(4, '0')}.sql`;
      fs.writeFileSync(path.join(dir, file), alone);
      chunks.push({ file, rows: 1, bytes: Buffer.byteLength(alone) });
      continue;
    }
    if (Buffer.byteLength(chunkSql) + Buffer.byteLength(nextStatement) > CHUNK_BYTES && statementRows.length > 0) {
      flushStatement();
    }
    statementRows.push(tuple);
    chunkRows.push(loaded);
  }
  flushChunk();
  return chunks;
}

async function insertRows(rows: LoadedRow[]): Promise<void> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for --insert');
  }
  const supabase = createClient(url, key, { auth: { persistSession: false } });
  for (let start = 0; start < rows.length; start += INSERT_BATCH) {
    const batch = rows.slice(start, start + INSERT_BATCH).map((loaded) => toInsertPayload(loaded.row));
    const { error } = await supabase.from('rating_records').upsert(batch, {
      onConflict: 'id',
      ignoreDuplicates: true,
    });
    if (error) throw new Error(`insert failed at row ${start}: ${error.message}`);
    console.error(`inserted ${Math.min(start + INSERT_BATCH, rows.length)}/${rows.length}`);
  }
}

function usage(): void {
  console.error('Usage: npx tsx scripts/import-rating-drafts.ts --emit-sql <dir>');
  console.error('       SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/import-rating-drafts.ts --insert');
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const emitIndex = args.indexOf('--emit-sql');
  const insert = args.includes('--insert');
  if ((emitIndex === -1 && !insert) || (emitIndex !== -1 && insert)) {
    usage();
    process.exit(1);
  }
  const emitDir = emitIndex === -1 ? null : args[emitIndex + 1];
  if (emitIndex !== -1 && (!emitDir || emitDir.startsWith('--'))) {
    usage();
    process.exit(1);
  }
  if (!fs.existsSync(DRAFT_DIR)) {
    throw new Error(`Missing ${DRAFT_DIR}. Run from the repository root.`);
  }

  const loaded = await loadDrafts();
  const duplicates = duplicateReport(loaded.rows);
  const chunks = emitDir ? emitSql(emitDir, loaded.rows) : [];
  if (!emitDir) await insertRows(loaded.rows);

  const manifest = {
    totalRowsEmitted: loaded.rows.length,
    uniqueIds: new Set(loaded.rows.map((loadedRow) => loadedRow.row.id)).size,
    invalidRowCount: loaded.invalid.length,
    duplicateIdCount: duplicates.length,
    chunks,
    perBatchFile: loaded.perBatchFile,
    duplicateIds: duplicates,
    invalidRows: loaded.invalid,
    skippedExports: loaded.skipped,
    unmappedKeyCounts: loaded.unmappedKeyCounts,
    loadErrors: loaded.loadErrors,
    notes:
      'PROJECT_NOTES has per-brand written-row figures and no single catalog-wide total. ' +
      'Duplicate ids are present in the SQL. ON CONFLICT (id) DO NOTHING keeps the earliest chunk row. ' +
      'index.ts was not loaded.',
  };

  if (emitDir) {
    fs.writeFileSync(path.join(emitDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  }
  console.log(
    JSON.stringify(
      {
        totalRowsEmitted: manifest.totalRowsEmitted,
        uniqueIds: manifest.uniqueIds,
        invalidRowCount: manifest.invalidRowCount,
        duplicateIdCount: manifest.duplicateIdCount,
        chunks: chunks.map((chunk) => ({ file: chunk.file, rows: chunk.rows, bytes: chunk.bytes })),
        loadErrors: loaded.loadErrors.length,
        skippedExports: loaded.skipped.length,
      },
      null,
      2,
    ),
  );
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exit(1);
});
