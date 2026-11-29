/**
 * Map lib/clean-picks into public.clean_picks rows.
 *
 *   npx tsx scripts/import-clean-picks.ts --emit-sql <dir>
 *
 * Decision (t428u): public.clean_picks is a separate table with the same
 * columns as public.rating_records. The original Pick files are not edited.
 * The app is not switched to this table.
 *
 * Nothing is invented. A missing required value blocks that row.
 * Editorial why text, honest notes, barcodes, and grades that are not
 * already on the pick are not written. A verdict that the pick itself
 * sets is kept. Id is the slug of the product name; a slug that matches
 * a rating_records id is reported and is not renamed.
 */

import fs from 'fs';
import path from 'path';
import { ALLERGY_PICKS } from '../lib/clean-picks/allergyPicks';
import { COLD_FLU_PICKS } from '../lib/clean-picks/coldFluPicks';
import { PAIN_FEVER_PICKS, type Pick } from '../lib/clean-picks/painFeverPicks';

const DRAFT_DIR = path.join(process.cwd(), 'lib', 'rating-drafts');

const VERDICTS = new Set(['clean', 'caution', 'avoid']);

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

type SourceList = {
  file: string;
  category: string;
  picks: Pick[];
};

type MappedRow = {
  id: string;
  productName: string;
  brand: string;
  category: string;
  barcode: null;
  formulaId: null;
  audience: null;
  minAge: null;
  form: string;
  recordStatus: null;
  productType: null;
  productSubtype: null;
  homeopathicSubtype: null;
  activeIngredients: { name: string }[];
  inactiveIngredients: [];
  activeSafetyFlag: null;
  verdict: string;
  honestNote: null;
  founderHonestNote: null;
  retailers: string[];
  productImage: null;
  userPhotos: null;
  cleanAlternatives: null;
  sourcesGeneral: null;
  global_partner_url: null;
  is_sponsored: undefined;
  sponsor_id: null;
  click_tracker_count: undefined;
};

type RowReport = {
  file: string;
  productName: string;
  id: string | null;
  verdict: string | null;
  barcode: null;
  blocked: string[];
  nulled: string[];
  collisions: string[];
};

const SOURCES: SourceList[] = [
  { file: 'lib/clean-picks/painFeverPicks.ts', category: 'Pain & Fever', picks: PAIN_FEVER_PICKS },
  { file: 'lib/clean-picks/coldFluPicks.ts', category: 'Cold & Flu', picks: COLD_FLU_PICKS },
  { file: 'lib/clean-picks/allergyPicks.ts', category: 'Allergies', picks: ALLERGY_PICKS },
];

function slugFromName(name: string): string {
  return name
    .replace(/['’]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function loadRatingIds(): Set<string> {
  const ids = new Set<string>();
  for (const file of fs.readdirSync(DRAFT_DIR)) {
    if (!file.endsWith('.ts') || file === 'index.ts') continue;
    const text = fs.readFileSync(path.join(DRAFT_DIR, file), 'utf8');
    for (const match of text.matchAll(/\bid:\s*['"]([^'"]+)['"]/g)) {
      ids.add(match[1]);
    }
  }
  return ids;
}

function dollarQuote(value: string): string {
  let tag = 'r';
  while (value.includes(`$${tag}$`)) tag += 'r';
  return `$${tag}$${value}$${tag}$`;
}

function sqlJson(value: unknown): string {
  return `${dollarQuote(JSON.stringify(value))}::jsonb`;
}

function sqlValue(row: MappedRow, column: (typeof COLUMNS)[number]): string {
  switch (column) {
    case 'id':
      return dollarQuote(row.id);
    case '"productName"':
      return dollarQuote(row.productName);
    case 'brand':
      return dollarQuote(row.brand);
    case 'category':
      return dollarQuote(row.category);
    case 'barcode':
    case '"formulaId"':
    case 'audience':
    case '"recordStatus"':
    case '"productType"':
    case '"productSubtype"':
    case '"homeopathicSubtype"':
    case '"activeSafetyFlag"':
    case '"honestNote"':
    case '"founderHonestNote"':
    case '"productImage"':
    case '"userPhotos"':
    case '"cleanAlternatives"':
    case '"sourcesGeneral"':
    case 'global_partner_url':
    case 'sponsor_id':
      return 'null';
    case '"minAge"':
      return 'null';
    case 'form':
      return dollarQuote(row.form);
    case '"activeIngredients"':
      return sqlJson(row.activeIngredients);
    case '"inactiveIngredients"':
      return sqlJson(row.inactiveIngredients);
    case 'verdict':
      return dollarQuote(row.verdict);
    case 'retailers':
      return sqlJson(row.retailers);
    case 'is_sponsored':
    case 'click_tracker_count':
      return 'default';
    default:
      return 'null';
  }
}

function insertStatement(rows: MappedRow[]): string {
  if (rows.length === 0) return '';
  const tuples = rows.map(
    (row) => `  (${COLUMNS.map((column) => sqlValue(row, column)).join(', ')})`,
  );
  return `insert into public.clean_picks (\n  ${COLUMNS.join(',\n  ')}\n) values\n${tuples.join(',\n')};\n`;
}

function convert(): { reports: RowReport[]; inserts: MappedRow[] } {
  const ratingIds = loadRatingIds();
  const seen = new Map<string, string>();
  const reports: RowReport[] = [];
  const inserts: MappedRow[] = [];

  for (const source of SOURCES) {
    source.picks.forEach((pick, index) => {
      const blocked: string[] = [];
      const nulled: string[] = [];
      const id = slugFromName(pick.name);
      if (!id) blocked.push('id: product name did not produce a slug');

      const verdict = pick.verdict ?? null;
      if (verdict === null) {
        blocked.push('verdict: pick has no verdict; clean was not assumed');
      } else if (!VERDICTS.has(verdict)) {
        blocked.push(`verdict: ${verdict} is not clean, caution, or avoid`);
      }

      blocked.push('brand: Pick has no brand field; the product name was not split');

      if (!pick.name.trim()) blocked.push('productName: name is empty');
      if (!pick.activeIngredient.trim()) {
        blocked.push('activeIngredients: activeIngredient is empty');
      }
      if (!Array.isArray(pick.retailers) || pick.retailers.some((item) => typeof item !== 'string')) {
        blocked.push('retailers: not an array of strings');
      }

      const collisions: string[] = [];
      if (id && ratingIds.has(id)) collisions.push(id);
      const prior = seen.get(id);
      if (id && prior) blocked.push(`id: duplicate of ${prior}`);
      if (id) seen.set(id, `${source.file}[${index}]`);

      nulled.push('barcode: no source');
      nulled.push(
        pick.honestNote
          ? 'honestNote: source text not copied'
          : 'honestNote: no source',
      );
      nulled.push('founderHonestNote: no source');
      nulled.push('formulaId: no source');
      nulled.push('audience: no source (age badge and top-pick flag were not parsed)');
      nulled.push('minAge: no source (age badge was not parsed)');
      nulled.push('recordStatus: no source');
      nulled.push('productType: no source');
      nulled.push('productSubtype: no source');
      nulled.push('homeopathicSubtype: no source');
      nulled.push('activeSafetyFlag: no source');
      nulled.push('productImage: no source');
      nulled.push('userPhotos: no source');
      nulled.push('cleanAlternatives: no source');
      nulled.push('sourcesGeneral: no source');
      nulled.push('why: editorial why was not copied');
      nulled.push('inactiveIngredients: empty array; the pick has no inactive list');
      nulled.push('is_sponsored: omitted (table default)');
      nulled.push('click_tracker_count: omitted (table default)');
      nulled.push('sponsor_id: no source');
      nulled.push('global_partner_url: no source');

      reports.push({
        file: source.file,
        productName: pick.name,
        id: id || null,
        verdict,
        barcode: null,
        blocked,
        nulled,
        collisions,
      });

      if (blocked.length > 0 || !id || !verdict) return;

      inserts.push({
        id,
        productName: pick.name,
        brand: '',
        category: source.category,
        barcode: null,
        formulaId: null,
        audience: null,
        minAge: null,
        form: pick.form,
        recordStatus: null,
        productType: null,
        productSubtype: null,
        homeopathicSubtype: null,
        activeIngredients: [{ name: pick.activeIngredient }],
        inactiveIngredients: [],
        activeSafetyFlag: null,
        verdict,
        honestNote: null,
        founderHonestNote: null,
        retailers: pick.retailers,
        productImage: null,
        userPhotos: null,
        cleanAlternatives: null,
        sourcesGeneral: null,
        global_partner_url: null,
        is_sponsored: undefined,
        sponsor_id: null,
        click_tracker_count: undefined,
      });
    });
  }

  return { reports, inserts };
}

function reportText(reports: RowReport[], inserts: MappedRow[]): string {
  const found = reports.length;
  const blocked = reports.filter((row) => row.blocked.length > 0);
  const collisions = reports.filter((row) => row.collisions.length > 0);
  const lines = [
    `# Clean Picks conversion (t428u)`,
    ``,
    `Found ${found} Clean Picks (Pain & Fever ${PAIN_FEVER_PICKS.length}, Cold & Flu ${COLD_FLU_PICKS.length}, Allergies ${ALLERGY_PICKS.length}).`,
    `Inserts: ${inserts.length}. Blocked: ${blocked.length}.`,
    `Id collisions with a rating-draft id: ${collisions.length}. Colliding ids were not renamed.`,
    `Category is the list the pick is in. The active ingredient string is the active name, with no strength split. Inactive ingredients are an empty array.`,
    ``,
  ];
  reports.forEach((row, index) => {
    lines.push(`## ${index + 1}. ${row.productName}`);
    lines.push(`- file: ${row.file}`);
    lines.push(`- id: ${row.id ?? 'null'}`);
    lines.push(`- verdict: ${row.verdict ?? 'null'}`);
    lines.push(`- barcode: null`);
    lines.push(`- id collision: ${row.collisions.length > 0 ? row.collisions.join(', ') : 'none'}`);
    lines.push(`- blocked: ${row.blocked.length > 0 ? row.blocked.join('; ') : 'none'}`);
    lines.push(`- nulled: ${row.nulled.join('; ')}`);
    lines.push('');
  });
  return lines.join('\n');
}

function emitDir(): string | null {
  const flag = process.argv.indexOf('--emit-sql');
  if (flag === -1) return null;
  const dir = process.argv[flag + 1];
  if (!dir) throw new Error('--emit-sql needs a directory');
  return dir;
}

function main() {
  const { reports, inserts } = convert();
  const text = reportText(reports, inserts);
  process.stdout.write(text);
  const dir = emitDir();
  if (!dir) return;
  fs.mkdirSync(dir, { recursive: true });
  const sql = insertStatement(inserts);
  fs.writeFileSync(path.join(dir, 't428u-clean-picks-inserts.sql'), sql);
  fs.writeFileSync(path.join(dir, 't428u-clean-picks-rows.md'), text);
}

main();
