/**
 * Compare Instant Grade with the product page.
 *
 * Uses live rating_records when the public Supabase env is set, --snapshot
 * <json> when that flag is passed, and the repo catalog otherwise.
 * Fails when the mismatch count is above scripts/scan-page-drift-baseline.json.
 */
import { readFileSync } from 'node:fs';
import { loadCatalogRecords } from './page-grade-scan';

function normalizeIngredient(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[*†‡•§]+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function main() {
  const [{ presentRatingRecord }, { instantGradeFromLines }] = await Promise.all([
    import('../lib/ratings/useRatingCatalog'),
    import('../lib/scan/gradeRules'),
  ]);
  const loaded = await loadCatalogRecords();
  const records = loaded.records.filter((record) => record.inactiveIngredients.length > 0);
  const byToken = new Map<string, number>();
  let mismatches = 0;
  for (const record of records) {
    const shown = presentRatingRecord(record);
    const names = shown.inactiveIngredients.map((ingredient) => ingredient.name);
    const scan = instantGradeFromLines(names, [], record.form, {
      productId: record.id,
      productName: record.productName,
      activeSafetyFlag: record.activeSafetyFlag,
    });
    const scanVerdict = scan.graded ? scan.verdict : null;
    if (scanVerdict === shown.verdict) continue;
    mismatches += 1;
    const pageByName = new Map(shown.inactiveIngredients.map((ingredient) => [normalizeIngredient(ingredient.name), ingredient.riskLevel]));
    const tokens = scan.flags
      .filter((flag) => pageByName.get(normalizeIngredient(flag.name)) !== flag.riskLevel)
      .map((flag) => normalizeIngredient(flag.name));
    const labels = tokens.length > 0 ? tokens : [scanVerdict == null ? '(ungraded)' : '(counting)'];
    for (const token of new Set(labels)) byToken.set(token, (byToken.get(token) ?? 0) + 1);
  }
  const ranked = [...byToken.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const baseline = JSON.parse(readFileSync('scripts/scan-page-drift-baseline.json', 'utf8')) as { mismatches: number };
  console.log(JSON.stringify({
    source: loaded.source,
    rows: records.length,
    mismatches,
    baseline: baseline.mismatches,
    tokens: ranked.slice(0, 25),
  }, null, 2));
  if (mismatches > baseline.mismatches) {
    throw new Error(`scan-vs-page mismatches ${mismatches} exceed baseline ${baseline.mismatches}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
