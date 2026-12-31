/**
 * KF-156 months migration check. Grades and verdicts stay untouched.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

function parseCsv(text: string): Record<string, string>[] {
  const records: string[][] = [];
  let field = '';
  let row: string[] = [];
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      records.push(row);
      row = [];
      field = '';
    } else if (ch !== '\r') field += ch;
  }
  if (field || row.length) {
    row.push(field);
    records.push(row);
  }
  const header = records.shift() ?? [];
  return records.filter((values) => values.some((value) => value !== '')).map((values) => {
    const item: Record<string, string> = {};
    header.forEach((key, index) => { item[key] = values[index] ?? ''; });
    return item;
  });
}

const csv = readFileSync(new URL('../data/kf156_label_ages.csv', import.meta.url), 'utf8');
const rows = parseCsv(csv);
const confirmed = rows.filter((row) => row.proposed_min_months && row.label_direction_text && row.source_url);
const unconfirmed = rows.filter((row) => !confirmed.includes(row));
assert(rows.length === 584, 'CSV still has every kids-audience row');
assert(confirmed.length === 351, '351 rows have confirmed label months');
assert(unconfirmed.length === 233, '233 rows stay unconfirmed');

const monthSql = readFileSync(new URL('../supabase/migrations/20261231060000_family_birth_month.sql', import.meta.url), 'utf8');
const schemaSql = readFileSync(new URL('../supabase/migrations/20261231070000_rating_age_months.sql', import.meta.url), 'utf8');
const dataSql = readFileSync(new URL('../supabase/migrations/20261231080000_kids_label_age_months.sql', import.meta.url), 'utf8');

assert(monthSql.includes('birth_month smallint'), 'birth_month is a nullable smallint');
assert(monthSql.includes('birth_month >= 1 and birth_month <= 12'), 'birth_month is checked 1-12');
assert(monthSql.includes('child_months >= 216'), 'month plus year cannot make a child 18 or older');
assert(monthSql.includes('Do not apply until reviewed'), 'birth month migration stays unapplied until review');
assert(schemaSql.includes('"minAgeMonths" integer'), 'minAgeMonths is a nullable int');
assert(schemaSql.includes('"maxAgeMonths" integer'), 'maxAgeMonths is a nullable int');
assert(!schemaSql.split('\n').some((line) => !line.startsWith('--') && /verdict|honestNote|founderHonestNote/.test(line)), 'schema migration does not touch grade fields');

const updates = dataSql.split('\n').filter((line) => line.startsWith('update '));
assert(updates.length === 351, 'data migration updates only the 351 confirmed rows');
assert(dataSql.includes('Do not apply until reviewed'), 'data migration stays unapplied until review');
for (const line of updates) {
  assert(line.includes('"minAgeMonths"') && line.includes('"maxAgeMonths"'), 'each update sets only the month columns');
  assert(!/verdict|honestNote/.test(line), 'data migration does not change grades');
  assert(!/"minAge"/.test(line), 'data migration does not rewrite minAge');
}
for (const row of confirmed) {
  assert(dataSql.includes(`where id = '${row.id.replace(/'/g, "''")}'`), `confirmed row ${row.id} is in the data migration`);
  assert(dataSql.includes(row.source_url), `confirmed row ${row.id} keeps its source URL comment`);
}
for (const row of unconfirmed) {
  assert(!updates.some((line) => line.includes(`id = '${row.id.replace(/'/g, "''")}'`)), `unconfirmed row ${row.id} stays null`);
}

const index = JSON.parse(readFileSync(new URL('../public/search-index.json', import.meta.url), 'utf8')) as { id: string; verdict: string }[];
const verdictById = new Map(index.map((row) => [row.id, row.verdict]));
for (const row of confirmed) {
  const verdict = verdictById.get(row.id);
  if (!verdict) continue;
  assert(verdict === 'clean' || verdict === 'caution' || verdict === 'avoid', `${row.id} still has a catalog verdict`);
}
assert(!updates.some((line) => /verdict/.test(line)), 'no verdict changed');

let baselineText = '';
try {
  baselineText = execFileSync('git', ['show', 'origin/main:public/search-index.json'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
} catch {
  baselineText = execFileSync('git', ['show', 'HEAD:public/search-index.json'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
}
const baseline = JSON.parse(baselineText) as { id: string; verdict: string }[];
const baselineVerdicts = new Map(baseline.map((row) => [row.id, row.verdict]));
assert(baseline.length === index.length, 'search index row count stayed the same');
for (const row of index) {
  assert(baselineVerdicts.get(row.id) === row.verdict, `verdict changed for ${row.id}`);
}
for (const row of baseline) {
  assert(verdictById.get(row.id) === row.verdict, `verdict missing or changed for ${row.id}`);
}

console.log('child-age-months-check: ok');
