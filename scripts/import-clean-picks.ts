/**
 * Emit INSERT SQL for the editorial public.clean_picks rows.
 *
 *   npx tsx scripts/import-clean-picks.ts --emit-sql <dir>
 *
 * Id is the slug of the product name. rating_record_id is set only for
 * the links below. The t430u links point at a different rating id.
 * Every other rating_record_id is null. why is copied verbatim. verdict
 * is copied only when the pick sets one. Nothing else is invented.
 */

import fs from 'fs';
import path from 'path';
import { ALLERGY_PICKS } from '../lib/clean-picks/allergyPicks';
import { COLD_FLU_PICKS } from '../lib/clean-picks/coldFluPicks';
import { PAIN_FEVER_PICKS, type Pick } from '../lib/clean-picks/painFeverPicks';

const RATING_LINKS: Record<string, string> = {
  'boiron-arnica-30c-pellets': 'boiron-arnica-30c-pellets',
  'umcka-cold-relief-syrup': 'umcka-cold-relief-syrup',
  'badger-aromatic-chest-rub': 'badger-aromatic-chest-rub',
  'genexa-allergy-care': 'genexa-allergy-care',
  'boiron-oscillococcinum': 'oscillococcinum',
  'boiron-allergycalm': 'boiron-allergycalm-meltaways',
  'sambucol-black-elderberry-original-syrup': 'sambucol-original-syrup',
};

const VERDICTS = new Set(['clean', 'caution', 'avoid']);

type SourceList = {
  category: string;
  picks: Pick[];
};

type Row = {
  id: string;
  name: string;
  category: string;
  rank: number;
  why: string;
  verdict: string | null;
  rating_record_id: string | null;
};

const SOURCES: SourceList[] = [
  { category: 'Pain & Fever', picks: PAIN_FEVER_PICKS },
  { category: 'Cold & Flu', picks: COLD_FLU_PICKS },
  { category: 'Allergies', picks: ALLERGY_PICKS },
];

function slugFromName(name: string): string {
  return name
    .replace(/['’]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function dollarQuote(value: string): string {
  let tag = 'r';
  while (value.includes(`$${tag}$`)) tag += 'r';
  return `$${tag}$${value}$${tag}$`;
}

function sqlText(value: string | null): string {
  if (value === null) return 'null';
  return dollarQuote(value);
}

function rowsFromPicks(): Row[] {
  const rows: Row[] = [];
  for (const source of SOURCES) {
    source.picks.forEach((pick, index) => {
      const id = slugFromName(pick.name);
      if (!id) throw new Error(`No id for ${pick.name}`);
      if (!pick.why) throw new Error(`No why for ${pick.name}`);
      const verdict = pick.verdict ?? null;
      if (verdict !== null && !VERDICTS.has(verdict)) {
        throw new Error(`Bad verdict on ${pick.name}`);
      }
      rows.push({
        id,
        name: pick.name,
        category: source.category,
        rank: index + 1,
        why: pick.why,
        verdict,
        rating_record_id: RATING_LINKS[id] ?? null,
      });
    });
  }
  return rows;
}

function insertSql(rows: Row[]): string {
  const tuples = rows.map((row) => [
    '  (',
    [
      dollarQuote(row.id),
      dollarQuote(row.name),
      dollarQuote(row.category),
      String(row.rank),
      dollarQuote(row.why),
      sqlText(row.verdict),
      sqlText(row.rating_record_id),
    ].join(', '),
    ')',
  ].join(''));
  return `insert into public.clean_picks (\n  id,\n  name,\n  category,\n  rank,\n  why,\n  verdict,\n  rating_record_id\n) values\n${tuples.join(',\n')};\n`;
}

function main() {
  const rows = rowsFromPicks();
  if (rows.length !== 24) throw new Error(`Expected 24 picks, found ${rows.length}`);
  const linked = rows.filter((row) => row.rating_record_id !== null);
  const unlinked = rows.filter((row) => row.rating_record_id === null).map((row) => row.id);
  if (linked.length !== 7) {
    throw new Error(`Expected 7 links, found ${linked.map((row) => row.id).join(', ')}`);
  }
  for (const [id, ratingId] of Object.entries(RATING_LINKS)) {
    const row = rows.find((item) => item.id === id);
    if (!row || row.rating_record_id !== ratingId) {
      throw new Error(`Missing link ${id} -> ${ratingId}`);
    }
  }
  const linkText = linked.map((row) => `${row.id} -> ${row.rating_record_id}`).join(', ');
  process.stdout.write(`rows ${rows.length}\nlinked ${linkText}\nunlinked ${unlinked.join(', ')}\n`);
  const flag = process.argv.indexOf('--emit-sql');
  if (flag === -1) return;
  const dir = process.argv[flag + 1];
  if (!dir) throw new Error('--emit-sql needs a directory');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 't429u-clean-picks-inserts.sql'), insertSql(rows));
}

main();
