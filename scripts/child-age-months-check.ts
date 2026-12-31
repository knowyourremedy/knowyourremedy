/**
 * KF-156 months schema check. Label-age data is not in this change.
 * Grades and verdicts stay untouched. Null month columns fall back to minAge * 12.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { labelAgeBounds, labelAgeMismatch, childAgeGuard } from '../lib/account/childAge';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

assert(!existsSync(new URL('../data/kf156_label_ages.csv', import.meta.url)), 'label-age CSV stays out of this change');
assert(!existsSync(new URL('../supabase/migrations/20261231080000_kids_label_age_months.sql', import.meta.url)), 'label-age data migration stays out of this change');

const monthSql = readFileSync(new URL('../supabase/migrations/20261231060000_family_birth_month.sql', import.meta.url), 'utf8');
const schemaSql = readFileSync(new URL('../supabase/migrations/20261231070000_rating_age_months.sql', import.meta.url), 'utf8');

assert(monthSql.includes('birth_month smallint'), 'birth_month is a nullable smallint');
assert(monthSql.includes('birth_month >= 1 and birth_month <= 12'), 'birth_month is checked 1-12');
assert(monthSql.includes('child_months >= 216'), 'month plus year cannot make a child 18 or older');
assert(monthSql.includes('Do not apply until reviewed'), 'birth month migration stays unapplied until review');
assert(schemaSql.includes('"minAgeMonths" integer'), 'minAgeMonths is a nullable int');
assert(schemaSql.includes('"maxAgeMonths" integer'), 'maxAgeMonths is a nullable int');
assert(!schemaSql.split('\n').some((line) => !line.startsWith('--') && /verdict|honestNote|founderHonestNote/.test(line)), 'schema migration does not touch grade fields');
assert(!/"minAge"/.test(schemaSql.split('\n').filter((line) => !line.startsWith('--')).join('\n')), 'schema migration does not rewrite minAge');

const fallback = labelAgeBounds({ minAge: 2 });
assert(fallback.minMonths === 24 && fallback.maxMonths == null, 'null month columns fall back to minAge times 12');
const amy = childAgeGuard({ name: 'Amy', relationship: 'child', birth_year: 2018 }, 2026);
assert(labelAgeMismatch(amy, { minAge: 12 }) === true, 'fallback still warns when minAge is older than the child');
assert(labelAgeMismatch(amy, { minAge: 2 }) === false, 'fallback fits when minAge times 12 is not older');

const index = JSON.parse(readFileSync(new URL('../public/search-index.json', import.meta.url), 'utf8')) as { id: string; verdict: string }[];
const verdictById = new Map(index.map((row) => [row.id, row.verdict]));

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
