/**
 * KF-164 sheet copy must stay on existing ingredient text, except the approved
 * Silica and dog Silicon Dioxide lines. Does not change grades or write rating_records.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ingredientDetail } from '../lib/scan-preview/ingredientDetail';
import { presentIngredientSheet } from '../lib/scan-preview/ingredientSheetSummary';
import { lookupLibraryEntry } from '../lib/scan-preview/ingredientLibrary';

const sheet = readFileSync('components/scan/IngredientDetailSheet.tsx', 'utf8');
assert.match(sheet, /WHAT IT IS & WHY IT/);
assert.match(sheet, /POSSIBLE CONCERNS/);
assert.match(sheet, /Independent sources/);
assert.match(sheet, /Hide independent sources/);
assert.match(sheet, /presentIngredientSheet/);
assert.match(sheet, /fontWeight: 400/);
assert.match(sheet, /#F3FAF5/);
assert.match(sheet, /#FDF9E6/);
assert.match(sheet, /#FDF2F1/);
assert.match(sheet, /#F6EDE0/);
assert.match(sheet, /#E3F3E9/);
assert.match(sheet, /#FDF5CF/);
assert.match(sheet, /#f4f7fa/);
assert.match(sheet, /#e6edf2/);
assert.match(sheet, /#c9d6e0/);
assert.doesNotMatch(sheet, /Read the full details/);
assert.doesNotMatch(sheet, /WHY THIS GRADE/);

const samples = [
  { name: 'Rice flour', riskLevel: 'cleared' as const },
  { name: 'Sunflower oil', riskLevel: 'moderate' as const },
  { name: 'Natural flavors', riskLevel: 'limited' as const },
  { name: 'Titanium dioxide', riskLevel: 'high' as const },
];

for (const sample of samples) {
  const detail = ingredientDetail(sample);
  const presented = presentIngredientSheet({
    name: detail.name,
    grade: detail.grade,
    whatItIs: detail.whatItIs,
    whyBody: detail.whyBody,
    risks: detail.risks,
  });
  const existing = [detail.whatItIs, detail.whyBody, ...detail.risks].join(' ');
  assert.equal(detail.grade, sample.riskLevel === 'cleared' ? 'Clean' : sample.riskLevel === 'moderate' ? 'Usable' : sample.riskLevel === 'limited' ? 'Limited' : 'Not clean');
  assert.ok(presented.reason, `${sample.name} missing reason`);
  assert.ok(presented.whatItIs, `${sample.name} missing what-it-is`);
  assert.ok(existing.includes(presented.reason!.split('. ')[0]!.replace(/\.$/, '')) || existing.includes(presented.reason!), `${sample.name} reason invented text`);
  assert.ok(presented.concerns.every((line) => existing.includes(line)), `${sample.name} concern invented text`);
  assert.ok(!presented.concerns.some((line) => /no (dog )?safety concerns/i.test(line)), `${sample.name} showed a no-concern line`);
  assert.ok(lookupLibraryEntry(sample.name, sample.riskLevel) || detail.whyBody, `${sample.name} has no source copy`);
}

const silicaUsable = presentIngredientSheet({
  name: 'Silica',
  grade: 'Usable',
  whatItIs: 'old',
  whyBody: 'old',
  risks: ['A mineral powder, not a nutrient'],
});
const silicaLimited = presentIngredientSheet({
  name: 'Silicon dioxide',
  grade: 'Limited',
  whatItIs: 'old',
  whyBody: 'old',
  risks: ['old'],
});
assert.equal(silicaUsable.reason, silicaLimited.reason);
assert.match(silicaUsable.reason || '', /couldn't fully confirm its safety in 2018/);
assert.equal(silicaUsable.concerns.length, 1);
assert.match(silicaUsable.concerns[0] || '', /particle size to be listed/);
assert.equal(silicaUsable.sources?.[0]?.href, 'https://efsa.onlinelibrary.wiley.com/doi/10.2903/j.efsa.2018.5088');
assert.equal(silicaUsable.sources?.[1]?.chip, 'EFSA food additives');

const dogs = JSON.parse(readFileSync('data/dog/dog-ingredients.json', 'utf8')) as {
  ingredients?: Array<{ displayName: string; grade: string; card: { whatItIs: string; why: string; risks: string[] } }>;
} | Array<{ displayName: string; grade: string; card: { whatItIs: string; why: string; risks: string[] } }>;
const dogRows = Array.isArray(dogs) ? dogs : (dogs.ingredients ?? []);
assert.ok(dogRows.length > 0, 'dog ingredients missing');
for (const row of dogRows) {
  const presented = presentIngredientSheet({
    name: row.displayName,
    grade: row.grade,
    whatItIs: row.card.whatItIs,
    whyBody: row.card.why,
    risks: row.card.risks,
    dogMode: true,
  });
  if (row.displayName === 'Silicon Dioxide') {
    assert.match(presented.reason || '', /none of them report harm to dogs/);
    assert.equal(presented.concerns.length, 0);
    continue;
  }
  const existing = [row.card.whatItIs, row.card.why, ...row.card.risks].join(' ');
  if (presented.reason) assert.ok(existing.includes(presented.reason.split('. ')[0]!.replace(/\.$/, '')) || existing.includes(presented.reason), `${row.displayName} dog reason invented text`);
  assert.ok(!presented.concerns.some((line) => /no dog safety concerns/i.test(line)), `${row.displayName} still shows the no-concern line`);
}

const empty = presentIngredientSheet({ name: 'Unknown', grade: 'Clean', whatItIs: '', whyBody: '', risks: [] });
assert.equal(empty.reason, null);
assert.equal(empty.whatItIs, '');

console.log('ingredient sheet summary check ok');
