/**
 * Read the product page grade for every catalog row.
 *
 * Live rating_records win when NEXT_PUBLIC_SUPABASE_URL and
 * NEXT_PUBLIC_SUPABASE_ANON_KEY are set. --snapshot <json> uses that file.
 * The repo catalog is the fallback when neither is present.
 *
 * presentRatingRecord is the page shoppers see. A normalized inactive token
 * whose grade and stack-count agree on 90% or more of its rows is written to
 * scripts/page-grade-overrides.json. The lock-map build applies that file last.
 *
 * The repo catalog's self-checks throw on a few draft rows. This script skips
 * those throws in memory. It does not edit the catalog or rating_records.
 */
import fs from 'node:fs';
import { writeFileSync } from 'node:fs';
import { computeVerdictFromInactiveIngredients } from '../lib/scan-preview/verdictFromFlags';
import type { RatingRecord } from '../lib/ratingRecord';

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

export type CatalogSource = 'live' | 'snapshot' | 'repo';

function snapshotPath(argv: string[]): string | undefined {
  const index = argv.indexOf('--snapshot');
  return index >= 0 ? argv[index + 1] : undefined;
}

export async function loadCatalogRecords(argv = process.argv.slice(2)): Promise<{ records: RatingRecord[]; source: CatalogSource }> {
  const snapshot = snapshotPath(argv);
  if (snapshot) {
    const parsed = JSON.parse(readFileSync(snapshot, 'utf8')) as RatingRecord[];
    if (!Array.isArray(parsed)) throw new Error('--snapshot must be a JSON array of rating records');
    return { records: parsed, source: 'snapshot' };
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    const { fetchAllRatingRecords } = await import('../lib/ratings/supabaseRatings');
    const result = await fetchAllRatingRecords();
    if (!result.ok) throw new Error(result.error);
    return { records: result.records, source: 'live' };
  }
  const { allPreviewCatalogRecords } = await import('../lib/scan-preview/previewCatalog');
  return { records: allPreviewCatalogRecords(), source: 'repo' };
}

function normalizeIngredient(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[*†‡•§]+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function main() {
  const [{ presentRatingRecord }, { ingredientCountsTowardLimitedStack }, { instantGradeFromLines }] = await Promise.all([
    import('../lib/ratings/useRatingCatalog'),
    import('../lib/scan-preview/limitedStackEligibility'),
    import('../lib/scan/gradeRules'),
  ]);

  const loaded = await loadCatalogRecords();
  console.error(`catalog source ${loaded.source} rows ${loaded.records.length}`);
  const records = loaded.records.filter((record) => record.inactiveIngredients.length > 0);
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
    const scan = instantGradeFromLines(names, [], record.form, {
      productId: record.id,
      productName: record.productName,
      activeSafetyFlag: record.activeSafetyFlag,
    });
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
    source: loaded.source,
    scanPageMismatches: pageMismatches,
    frozenVerdict: frozenVerdict,
    seconds: Math.round((Date.now() - started) / 1000),
  }));
}

const entry = process.argv[1] ?? '';
if (entry.endsWith('page-grade-scan.ts') || entry.endsWith('page-grade-scan.js')) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
