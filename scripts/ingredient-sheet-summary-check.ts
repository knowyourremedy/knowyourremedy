/**
 * KF-153 summary lines must come from existing ingredient copy.
 * Does not change grades or write rating_records.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ingredientDetail } from '../lib/scan-preview/ingredientDetail';
import { summarizeIngredientSheet, summaryUsesOnlyExistingText } from '../lib/scan-preview/ingredientSheetSummary';
import { lookupLibraryEntry } from '../lib/scan-preview/ingredientLibrary';

const sheet = readFileSync('components/scan/IngredientDetailSheet.tsx', 'utf8');
assert.match(sheet, /WHY THIS GRADE/);
assert.match(sheet, /POSSIBLE CONCERNS/);
assert.match(sheet, /Read the full details/);
assert.match(sheet, /Hide the full details/);
assert.match(sheet, /summarizeIngredientSheet/);

function existingOf(detail: ReturnType<typeof ingredientDetail>, extra: string[] = []) {
  return [detail.whatItIs, detail.whyBody, ...detail.risks, ...extra].join(' ');
}

const samples = [
  { name: 'Rice flour', riskLevel: 'cleared' as const },
  { name: 'Sunflower oil', riskLevel: 'moderate' as const },
  { name: 'Natural flavors', riskLevel: 'limited' as const },
  { name: 'Titanium dioxide', riskLevel: 'high' as const },
];

for (const sample of samples) {
  const detail = ingredientDetail(sample);
  const summary = summarizeIngredientSheet({
    whatItIs: detail.whatItIs,
    whyBody: detail.whyBody,
    risks: detail.risks,
  });
  assert.equal(detail.grade, sample.riskLevel === 'cleared' ? 'Clean' : sample.riskLevel === 'moderate' ? 'Usable' : sample.riskLevel === 'limited' ? 'Limited' : 'Not clean');
  assert.ok(summary.takeaway, `${sample.name} missing takeaway`);
  assert.ok(!summary.whyBullets.some((bullet) => bullet === 'The U.S.' || bullet.endsWith('U.S.')), `${sample.name} split a U.S. abbreviation`);
  assert.ok(summary.whyBullets.length > 0 || summary.takeaway || summary.whyFallback, `${sample.name} missing why text`);
  assert.ok(summaryUsesOnlyExistingText(summary, existingOf(detail)), `${sample.name} summary invented text`);
  assert.ok(lookupLibraryEntry(sample.name, sample.riskLevel) || detail.whyBody, `${sample.name} has no source copy`);
}

const dogs = JSON.parse(readFileSync('data/dog/dog-ingredients.json', 'utf8')) as {
  ingredients?: Array<{ displayName: string; grade: string; card: { whatItIs: string; why: string; risks: string[]; doseNote: string | null; opacityNote: string | null } }>;
} | Array<{ displayName: string; grade: string; card: { whatItIs: string; why: string; risks: string[]; doseNote: string | null; opacityNote: string | null } }>;
const dogRows = Array.isArray(dogs) ? dogs : (dogs.ingredients ?? []);
assert.ok(dogRows.length > 0, 'dog ingredients missing');
for (const row of dogRows) {
  const extra = [row.card.doseNote, row.card.opacityNote].filter((note): note is string => Boolean(note));
  const summary = summarizeIngredientSheet({
    whatItIs: row.card.whatItIs,
    whyBody: row.card.why,
    risks: row.card.risks,
    extraNotes: extra,
  });
  const existing = [row.card.whatItIs, row.card.why, ...row.card.risks, ...extra].join(' ');
  assert.ok(summaryUsesOnlyExistingText(summary, existing), `${row.displayName} dog summary invented text`);
}

const empty = summarizeIngredientSheet({ whatItIs: '', whyBody: '', risks: [] });
assert.equal(empty.takeaway, null);
assert.equal(empty.whyFallback, null);

console.log('ingredient sheet summary check ok');
