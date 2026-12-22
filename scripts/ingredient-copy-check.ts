/**
 * Copy check. Every live Not clean, Limited, and Usable ingredient on the
 * product page and on a photo-scan grade must match the shared library, cite a
 * verified source, and stay in shopper language.
 */
import { loadCatalogRecords } from './page-grade-scan';
import { librarySources, lookupLibraryEntry } from '../lib/scan-preview/ingredientLibrary';
import { SOURCE_REGISTRY } from '../lib/scan-preview/sourceRegistry';

const LEAK = /\b(Caution|Cleared|Avoid|Methodology|rating_records|catalog|misspelling)\b|founder lock|t\d+u/i;
const LABEL_DB = /dailymed|nih dsls|dietary supplement label database/i;

function keyOf(name: string): string {
  return name.toLowerCase().replace(/[*†‡•§]+/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

async function main() {
  const [{ presentRatingRecord }, { instantGradeFromLines }] = await Promise.all([
    import('../lib/ratings/useRatingCatalog'),
    import('../lib/scan/gradeRules'),
  ]);
  const loaded = await loadCatalogRecords();
  const misses: string[] = [];
  const leaks: string[] = [];
  const badSources: string[] = [];
  const unique = { high: new Set<string>(), limited: new Set<string>(), moderate: new Set<string>() };
  const appearances = { high: 0, limited: 0, moderate: 0 };

  const consider = (pipeline: string, id: string, name: string, level: string) => {
    if (level !== 'high' && level !== 'limited' && level !== 'moderate') return;
    appearances[level] += 1;
    unique[level].add(keyOf(name));
    const entry = lookupLibraryEntry(name, level);
    if (!entry) {
      misses.push(`${pipeline} ${id} ${name}`);
      return;
    }
    if ((level === 'limited' || level === 'moderate') && (!entry.risks || entry.risks.length === 0)) {
      misses.push(`${pipeline} ${id} ${name} missing risks`);
    }
    const sources = librarySources(entry);
    if (sources.length === 0 || sources.length !== entry.sourceIds.length) {
      badSources.push(`${entry.id} ${name}`);
    }
    for (const sourceId of entry.sourceIds) {
      const source = SOURCE_REGISTRY[sourceId];
      if (!source || !/^https:\/\//.test(source.href)) badSources.push(`${entry.id} missing ${sourceId}`);
      if (source && LABEL_DB.test(`${source.name} ${source.href} ${source.chip}`)) {
        badSources.push(`${entry.id} cites a label database`);
      }
    }
    const copy = `${entry.role} ${entry.whatItIs} ${entry.why} ${(entry.risks ?? []).join(' ')}`;
    if (LEAK.test(copy)) leaks.push(`${entry.id} ${name}`);
    if (LABEL_DB.test(copy)) badSources.push(`${entry.id} copy cites a label database`);
  };

  for (const record of loaded.records) {
    if (record.inactiveIngredients.length === 0) continue;
    const shown = presentRatingRecord(record);
    for (const ingredient of shown.inactiveIngredients) {
      consider('page', record.id, ingredient.name, ingredient.riskLevel);
    }
    const scan = instantGradeFromLines(
      shown.inactiveIngredients.map((ingredient) => ingredient.name),
      [],
      record.form,
      { productId: record.id, productName: record.productName, activeSafetyFlag: record.activeSafetyFlag },
    );
    for (const flag of scan.flags) consider('scan', record.id, flag.name, flag.riskLevel);
  }

  const report = {
    source: loaded.source,
    rows: loaded.records.filter((record) => record.inactiveIngredients.length > 0).length,
    appearances,
    unique: {
      notClean: unique.high.size,
      limited: unique.limited.size,
      usable: unique.moderate.size,
    },
    misses: misses.length,
    leaks: leaks.length,
    invalidSources: badSources.length,
    missSample: misses.slice(0, 20),
    leakSample: leaks.slice(0, 10),
    sourceSample: badSources.slice(0, 10),
  };
  console.log(JSON.stringify(report, null, 2));
  if (misses.length || leaks.length || badSources.length) {
    throw new Error(`ingredient copy check misses ${misses.length}, leaks ${leaks.length}, invalid sources ${badSources.length}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
