/**
 * Compare each inactive ingredient badge on the product page with Instant Grade.
 *
 * Uses live rating_records when the public Supabase env is set, --snapshot
 * <json> when that flag is passed, and the repo catalog otherwise.
 * A mismatch is a different risk level, or two Limited badges that disagree
 * on whether they count toward the 3+ stack.
 * scripts/ingredient-badge-drift-allowlist.json may name an approved exception.
 * The check fails when an unlisted mismatch remains, or when a listed
 * exception no longer mismatches.
 */
import { readFileSync } from 'node:fs';
import { loadCatalogRecords } from './page-grade-scan';
import { ingredientCountsTowardLimitedStack } from '../lib/scan-preview/limitedStackEligibility';
import type { IngredientFlag, RiskLevel } from '../lib/ratingRecord';

type Allow = {
  id: string;
  ingredientKey: string;
  kind: 'tier' | 'counting';
  reason: string;
  approvedBy: string;
};

type Hit = {
  id: string;
  ingredientKey: string;
  kind: 'tier' | 'counting';
  page?: string;
  scan?: string;
  pageCounts?: boolean;
  scanCounts?: boolean;
};

function normalizeIngredient(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[*†‡•§]+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function counts(ingredient: IngredientFlag): boolean {
  return ingredientCountsTowardLimitedStack(ingredient);
}

function asFlag(name: string, riskLevel: RiskLevel, stackCountExempt: boolean | undefined, source?: string): IngredientFlag {
  return { name, riskLevel, stackCountExempt, source };
}

async function main() {
  const [{ presentRatingRecord }, { instantGradeFromLines }] = await Promise.all([
    import('../lib/ratings/useRatingCatalog'),
    import('../lib/scan/gradeRules'),
  ]);
  const loaded = await loadCatalogRecords();
  const allow = JSON.parse(readFileSync('scripts/ingredient-badge-drift-allowlist.json', 'utf8')) as Allow[];
  if (!Array.isArray(allow)) throw new Error('ingredient badge allowlist must be an array');
  const allowKey = (row: { id: string; ingredientKey: string; kind: string }) => `${row.id}\t${row.ingredientKey}\t${row.kind}`;
  const allowed = new Set(allow.map(allowKey));
  const seen = new Set<string>();
  const mismatches: Hit[] = [];

  for (const record of loaded.records) {
    if (record.inactiveIngredients.length === 0) continue;
    const shown = presentRatingRecord(record);
    const names = shown.inactiveIngredients.map((ingredient) => ingredient.name);
    const scan = instantGradeFromLines(names, [], record.form, {
      productId: record.id,
      productName: record.productName,
      activeSafetyFlag: record.activeSafetyFlag,
    });
    const pageFlags = shown.inactiveIngredients.map((ingredient) => asFlag(
      ingredient.name,
      ingredient.riskLevel,
      ingredient.stackCountExempt,
      ingredient.source,
    ));
    const scanFlags = scan.flags.map((flag) => asFlag(flag.name, flag.riskLevel, flag.stackCountExempt, flag.source));
    const pairs: Array<{ page?: IngredientFlag; scan?: IngredientFlag; key: string }> = [];
    if (pageFlags.length === scanFlags.length) {
      for (let index = 0; index < pageFlags.length; index += 1) {
        pairs.push({
          page: pageFlags[index],
          scan: scanFlags[index],
          key: normalizeIngredient(pageFlags[index].name),
        });
      }
    } else {
      const used = new Set<number>();
      for (const page of pageFlags) {
        const key = normalizeIngredient(page.name);
        const index = scanFlags.findIndex((flag, flagIndex) => !used.has(flagIndex) && normalizeIngredient(flag.name) === key);
        if (index >= 0) used.add(index);
        pairs.push({ page, scan: index >= 0 ? scanFlags[index] : undefined, key });
      }
      scanFlags.forEach((flag, index) => {
        if (used.has(index)) return;
        pairs.push({ scan: flag, key: normalizeIngredient(flag.name) });
      });
    }
    for (const pair of pairs) {
      if (!pair.page || !pair.scan) {
        const hit: Hit = {
          id: record.id,
          ingredientKey: pair.key,
          kind: 'tier',
          page: pair.page?.riskLevel,
          scan: pair.scan?.riskLevel,
        };
        mismatches.push(hit);
        seen.add(allowKey(hit));
        continue;
      }
      if (pair.page.riskLevel !== pair.scan.riskLevel) {
        const hit: Hit = {
          id: record.id,
          ingredientKey: pair.key,
          kind: 'tier',
          page: pair.page.riskLevel,
          scan: pair.scan.riskLevel,
        };
        mismatches.push(hit);
        seen.add(allowKey(hit));
      }
      if (pair.page.riskLevel === 'limited' && pair.scan.riskLevel === 'limited' && counts(pair.page) !== counts(pair.scan)) {
        const hit: Hit = {
          id: record.id,
          ingredientKey: pair.key,
          kind: 'counting',
          pageCounts: counts(pair.page),
          scanCounts: counts(pair.scan),
        };
        mismatches.push(hit);
        seen.add(allowKey(hit));
      }
    }
  }

  const unlisted = mismatches.filter((hit) => !allowed.has(allowKey(hit)));
  const stale = allow.filter((row) => !seen.has(allowKey(row)));
  const byKind = {
    tier: mismatches.filter((hit) => hit.kind === 'tier').length,
    counting: mismatches.filter((hit) => hit.kind === 'counting').length,
  };
  console.log(JSON.stringify({
    source: loaded.source,
    rows: loaded.records.filter((record) => record.inactiveIngredients.length > 0).length,
    mismatches: mismatches.length,
    tier: byKind.tier,
    counting: byKind.counting,
    unlisted: unlisted.length,
    stale: stale.length,
    sample: process.env.BADGE_DRIFT_ALL === '1' ? unlisted : unlisted.slice(0, 40),
    staleSample: stale.slice(0, 10),
  }, null, 2));
  if (unlisted.length > 0 || stale.length > 0) {
    throw new Error(`ingredient badge drift ${unlisted.length} unlisted, ${stale.length} stale`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
