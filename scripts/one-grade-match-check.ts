/**
 * Matched Instant Grade must equal the product page grade.
 * Does not write rating_records or change stored grades.
 */
import { loadCatalogRecords } from './page-grade-scan';
import { presentRatingRecord } from '../lib/ratings/useRatingCatalog';
import { instantGradeFromLines } from '../lib/scan/gradeRules';
import { bindDogCatalogFromFiles } from '../lib/scan/dog/dogCatalogData';
import { dogCatalogMatch, dogProductByBarcode, dogProducts } from '../lib/scan/dog/dogCatalog';
import { applyInstantDoseCheck, gradeDogLabelLines, gradeDogProduct, parseDogDoseFromLabel } from '../lib/scan/dog/dogGrade';
import { dogGradeToVerdict, dogProductRecord } from '../lib/scan/dog/dogRecord';
import { presentDogScan } from '../lib/scan/dog/dogScanGrade';
import type { PreviouslyScannedItem } from '../lib/scan-preview/previewStorage';

const WEIGHTS = [8, 20, 40, 70, 100];
const DOSE_IDS = [
  'vetriscience-healthy-spine-and-disc-for-dogs-184',
  'naturvet-vitapet-senior-daily-vitamin-chewable-tablets-60-ct-180-ct-365-ct-206',
  'vetriscience-ultimate-strength-healthy-hip-and-joint-for-small-dogs-157',
  'vetriscience-immunity-health-for-small-dogs-195',
];

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

async function main() {
  bindDogCatalogFromFiles();
  let dogChecked = 0;
  for (const product of dogProducts()) {
    const matched = (product.barcode ? dogProductByBarcode(product.barcode.split(/\s+/)[0] ?? '') : null)
      ?? dogCatalogMatch({
        barcode: product.barcode ?? undefined,
        brand: product.brand,
        productName: product.name,
        form: product.form ?? undefined,
        count: product.sizeOrCount ?? undefined,
      });
    assert(matched?.id === product.id, `dog match missed ${product.id}`);
    for (const weight of WEIGHTS) {
      const page = gradeDogProduct(product, weight);
      const shown = dogProductRecord(product, weight);
      const matchedGrade = gradeDogProduct(matched!, weight);
      assert(matchedGrade === page, `${product.id} at ${weight} lb matched ${matchedGrade} page ${page}`);
      if (page === 'Not rated yet') {
        assert(shown.honestNote === 'Not rated yet', `${product.id} page note is not Not rated yet`);
      }
      dogChecked += 1;
    }
  }

  const msmLarge = dogCatalogMatch({
    brand: 'Nutramax',
    productName: 'Nutramax Dasuquin with MSM Joint Health Supplement, For Large Dogs 60 lbs and over, 84 Soft Chews',
    form: 'soft chew',
    count: '84 soft chews',
  });
  assert(msmLarge, 'Dasuquin MSM Large retail title did not match');
  assert(!/senior|advanced/i.test(msmLarge!.name), `Dasuquin MSM Large matched ${msmLarge!.name}`);
  assert(/msm/i.test(msmLarge!.name) && /large/i.test(msmLarge!.name), `Dasuquin MSM Large matched the wrong row ${msmLarge!.name}`);

  for (const id of DOSE_IDS) {
    const product = dogProducts().find((row) => row.id === id);
    assert(product, `dose product missing ${id}`);
    const matched = dogCatalogMatch({ brand: product!.brand, productName: product!.name, form: product!.form ?? undefined, count: product!.sizeOrCount ?? undefined });
    assert(matched?.id === id, `dose product match missed ${id}`);
    for (const weight of WEIGHTS) {
      assert(gradeDogProduct(matched!, weight) === gradeDogProduct(product!, weight), `${id} matched dose grade drifted at ${weight}`);
    }
    const dose = parseDogDoseFromLabel([product!.ingredientsVerbatim, product!.name], 70);
    if (id !== 'naturvet-vitapet-senior-daily-vitamin-chewable-tablets-60-ct-180-ct-365-ct-206') {
      assert(dose && Object.keys(dose.amountsPerServing).length > 0, `${id} Instant Grade dose parse found no amounts`);
    }
    assert(gradeDogProduct(matched!, 70) === gradeDogProduct(product!, 70), `${id} matched page grade missing`);
  }

  const denosyl = dogProducts().find((row) => /denosyl/i.test(row.name) && /90 mg/i.test(row.name));
  assert(denosyl, 'Denosyl 90 mg missing');
  const denosylHit = dogCatalogMatch({ brand: denosyl!.brand, productName: denosyl!.name });
  assert(denosylHit?.id === denosyl!.id, 'Denosyl 90 mg did not match');
  assert(gradeDogProduct(denosylHit!, 40) === 'Not rated yet', 'matched Denosyl 90 mg is not Not rated yet');

  const loaded = await loadCatalogRecords();
  const records = loaded.records.filter((record) => record.inactiveIngredients.length > 0);
  let humanChecked = 0;
  for (const record of records) {
    const shown = presentRatingRecord(record);
    const names = shown.inactiveIngredients.map((ingredient) => ingredient.name);
    const scan = instantGradeFromLines(names, [], record.form, {
      productId: record.id,
      productName: record.productName,
      activeSafetyFlag: record.activeSafetyFlag,
    });
    const scanVerdict = scan.graded ? scan.verdict : null;
    assert(scanVerdict === shown.verdict, `${record.id} Instant Grade ${scanVerdict} page ${shown.verdict}`);
    humanChecked += 1;
  }

  const doseProduct = dogProducts().find((product) => gradeDogProduct(product, 20) !== gradeDogProduct(product, 60) && product.ingredientListStatus !== 'PARTIAL');
  assert(doseProduct, 'no dose-dependent dog product changes grade between 20 and 60 lb');
  const catalogScan: PreviouslyScannedItem = {
    id: `dog:${doseProduct!.id}`,
    upc: '',
    at: '2026-12-28T00:00:00.000Z',
    verdict: dogGradeToVerdict(gradeDogProduct(doseProduct!, 20) === 'Not rated yet' ? 'Clean' : gradeDogProduct(doseProduct!, 20)),
    front: '',
    ingredients: '',
    facts: null,
    honestNote: gradeDogProduct(doseProduct!, 20),
  };
  const unmatchedScan: PreviouslyScannedItem = {
    id: 'dog:-weight-check',
    upc: '',
    at: '2026-12-28T00:00:00.000Z',
    verdict: 'clean',
    front: '',
    ingredients: '',
    facts: null,
    dogLines: [doseProduct!.ingredientsVerbatim],
    dogDoseLines: [doseProduct!.ingredientsVerbatim, doseProduct!.name],
  };
  const at20 = {
    cabinet: presentDogScan(catalogScan, 20),
    history: presentDogScan(catalogScan, 20),
    previouslyScanned: presentDogScan(unmatchedScan, 20),
  };
  const at60 = {
    cabinet: presentDogScan(catalogScan, 60),
    history: presentDogScan(catalogScan, 60),
    previouslyScanned: presentDogScan(unmatchedScan, 60),
  };
  const page60 = gradeDogProduct(doseProduct!, 60);
  const pageVerdict60 = page60 === 'Not rated yet' ? null : dogGradeToVerdict(page60);
  assert(at20.cabinet.verdict !== at60.cabinet.verdict || at20.cabinet.honestNote !== at60.cabinet.honestNote, 'cabinet grade stayed frozen after the dog weight changed');
  assert(at60.cabinet.honestNote === page60 || (page60 === 'Not rated yet' && at60.cabinet.honestNote === 'Not rated yet'), `cabinet grade at 60 lb is ${at60.cabinet.honestNote}, page ${page60}`);
  assert(at60.history.verdict === pageVerdict60, `history grade at 60 lb is ${at60.history.verdict}`);
  assert(at60.previouslyScanned.gradeFrozen !== true, 'unmatched scan with stored lines was marked frozen');
  const unmatched60 = gradeDogLabelLines([doseProduct!.ingredientsVerbatim]);
  const unmatchedDose = parseDogDoseFromLabel([doseProduct!.ingredientsVerbatim, doseProduct!.name], 60);
  const unmatchedGrade = unmatched60.blocked ? 'Not rated yet' : applyInstantDoseCheck(unmatched60.grade, 60, unmatchedDose);
  const unmatchedVerdict = unmatchedGrade === 'Not rated yet' ? null : dogGradeToVerdict(unmatchedGrade);
  assert(at60.previouslyScanned.verdict === unmatchedVerdict, `previously scanned unmatched grade at 60 lb is ${at60.previouslyScanned.verdict}`);
  assert(dogProductRecord(doseProduct!, 60).verdict === (pageVerdict60 ?? 'clean'), 'product page grade did not follow the 60 lb weight');

  console.log(JSON.stringify({
    dogProducts: dogProducts().length,
    dogChecks: dogChecked,
    humanSource: loaded.source,
    humanRows: humanChecked,
    dasuquin: msmLarge!.id,
    denosyl: denosyl!.id,
  }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
