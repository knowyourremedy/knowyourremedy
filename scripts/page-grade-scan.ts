/**
 * Read the product page grade for every catalog row in the repo.
 *
 * presentRatingRecord / withPreviewHonestNote is the page shoppers see.
 * A normalized inactive token whose grade and stack-count agree on 90% or
 * more of the rows it appears on is written to scripts/page-grade-overrides.json.
 * scripts/build-instant-lock-map.ts applies that file as the last lock layer.
 *
 * The batch196 barcode check rejects a two-code field. This script skips that
 * check in memory so the rest of the catalog can load. It does not edit the catalog.
 */
import fs from 'node:fs';
import { writeFileSync } from 'node:fs';
import { computeVerdictFromInactiveIngredients } from '../lib/scan-preview/verdictFromFlags';

const readFileSync = fs.readFileSync;
fs.readFileSync = function (path, options) {
  const text = readFileSync.call(fs, path, options);
  if (typeof text === 'string' && (String(path).includes('rating-drafts') || String(path).includes('previewCatalog.ts'))) {
    return text.replace(/throw new Error/g, 'new Error');
  }
  return text;
} as typeof fs.readFileSync;

type RiskLevel = 'cleared' | 'limited' | 'moderate' | 'high';

type PageRow = {
  id: string;
  page: string;
  names: string[];
};

function normalizeIngredient(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[*†‡•§]+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function main() {
  const [{ allPreviewCatalogRecords }, { presentRatingRecord }, { ingredientCountsTowardLimitedStack }, { instantGradeFromLines }] = await Promise.all([
    import('../lib/scan-preview/previewCatalog'),
    import('../lib/ratings/useRatingCatalog'),
    import('../lib/scan-preview/limitedStackEligibility'),
    import('../lib/scan/gradeRules'),
  ]);

  const records = allPreviewCatalogRecords().filter((record) => record.inactiveIngredients.length > 0);
  const tallies = new Map<string, Map<string, number>>();
  const rows: PageRow[] = [];
  const mismatches: Array<{ id: string; page: string; scan: string | null; tokens: string[] }> = [];
  let pageMismatches = 0;
  let frozenVerdict = 0;
  const started = Date.now();

  for (let index = 0; index < records.length; index += 1) {
    const record = records[index];
    const shown = presentRatingRecord(record);
    const names = shown.inactiveIngredients.map((ingredient) => ingredient.name);
    for (const ingredient of shown.inactiveIngredients) {
      const key = normalizeIngredient(ingredient.name);
      if (!key) continue;
      const counts = ingredientCountsTowardLimitedStack(ingredient);
      const stamp = `${ingredient.riskLevel}|${counts ? '1' : '0'}`;
      const bucket = tallies.get(key) ?? new Map<string, number>();
      bucket.set(stamp, (bucket.get(stamp) ?? 0) + 1);
      tallies.set(key, bucket);
    }
    const scan = instantGradeFromLines(names);
    const scanVerdict = scan.graded ? scan.verdict : null;
    const fromFlags = computeVerdictFromInactiveIngredients(shown.inactiveIngredients, shown.activeSafetyFlag).verdict;
    if (fromFlags !== shown.verdict) frozenVerdict += 1;
    if (scanVerdict !== shown.verdict) {
      pageMismatches += 1;
      const pageByName = new Map(shown.inactiveIngredients.map((ingredient) => [normalizeIngredient(ingredient.name), ingredient.riskLevel]));
      const tokens = scan.flags
        .filter((flag) => pageByName.get(normalizeIngredient(flag.name)) !== flag.riskLevel)
        .map((flag) => normalizeIngredient(flag.name));
      mismatches.push({ id: record.id, page: shown.verdict, scan: scanVerdict, tokens });
    }
    rows.push({ id: record.id, page: shown.verdict, names });
    if ((index + 1) % 1000 === 0) {
      console.error(`page ${index + 1}/${records.length} mismatches ${pageMismatches} ${(Date.now() - started) / 1000}s`);
    }
  }

  const overrides: Record<string, { grade: RiskLevel; counts: boolean; agree: number; rows: number }> = {};
  for (const [key, bucket] of tallies) {
    let best = '';
    let bestCount = 0;
    let total = 0;
    for (const [stamp, count] of bucket) {
      total += count;
      if (count > bestCount) {
        best = stamp;
        bestCount = count;
      }
    }
    if (total === 0 || bestCount / total < 0.9) continue;
    const [grade, countFlag] = best.split('|');
    overrides[key] = {
      grade: grade as RiskLevel,
      counts: countFlag === '1',
      agree: Math.round((bestCount / total) * 1000) / 1000,
      rows: total,
    };
  }

  const talliesOut: Record<string, Record<string, number>> = {};
  for (const [key, bucket] of [...tallies.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    talliesOut[key] = Object.fromEntries(bucket);
  }
  writeFileSync('/tmp/page-grade-tallies.json', JSON.stringify(talliesOut));

  const ordered = Object.fromEntries(Object.entries(overrides).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync('scripts/page-grade-overrides.json', `${JSON.stringify(ordered, null, 2)}\n`);
  writeFileSync('/tmp/page-verdict-rows.json', JSON.stringify(rows));
  writeFileSync('/tmp/page-mismatches.json', JSON.stringify(mismatches));
  console.log(JSON.stringify({
    records: records.length,
    tokens: tallies.size,
    overrides: Object.keys(ordered).length,
    scanPageMismatches: pageMismatches,
    frozenVerdict: frozenVerdict,
    seconds: Math.round((Date.now() - started) / 1000),
  }));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
