import { bindDogCatalogFromFiles, dogCatalogPayload } from '../lib/scan/dog/dogCatalogData';
import { bindDogCatalog, dogIngredientById, dogIngredients, dogProductBarcodeCount, dogProductByBarcode, dogProductById, dogProducts, lookupDogIngredient, normalizeDogName } from '../lib/scan/dog/dogCatalog';
import { applyInstantDoseCheck, doseCheckForGroup, gradeDogLabelLines, gradeDogProduct, parseDogDoseFromLabel } from '../lib/scan/dog/dogGrade';
import { parseDogLabelLines } from '../lib/scan/dog/dogParse';
import { dogFlagsFromLabelLines, dogProductRecord } from '../lib/scan/dog/dogRecord';
import { presentRatingRecord } from '../lib/ratings/useRatingCatalog';
import { sniffImageType } from '../lib/scan/imageBytes';
import { INSTANT_LOCKS } from '../lib/scan/instantLockMap';
import { instantGradeFromLines } from '../lib/scan/gradeRules';

bindDogCatalogFromFiles();

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

const ingredients = dogIngredients();
const products = dogProducts();
assert(ingredients.length === 573, `expected 573 dog ingredients, got ${ingredients.length}`);
assert(products.length === 356, `expected 356 dog products, got ${products.length}`);

for (const row of ingredients) {
  for (const name of [row.canonicalName, ...row.aliases]) {
    const hit = lookupDogIngredient(name);
    assert(hit, `${name} did not resolve`);
    assert(hit?.grade === row.grade, `${name} grade drifted`);
    if (normalizeDogName(name) === normalizeDogName(row.canonicalName)) {
      assert(hit?.grade === row.grade, `${row.canonicalName} grade drifted`);
    }
  }
}

const sweetener = lookupDogIngredient('birch sugar');
assert(sweetener?.grade === 'Not clean', 'unnamed non-sugar sweetener standing rule');
assert(dogIngredientById('unnamed-non-sugar-sweetener')?.grade === 'Not clean', 'standing card is findable by id');
assert(lookupDogIngredient('sugar alcohol')?.canonicalName !== 'sugar', 'sugar alcohol must not resolve to sugar');
assert(lookupDogIngredient('sugar alcohols')?.canonicalName !== 'sugar', 'sugar alcohols must not resolve to sugar');
assert(lookupDogIngredient('flavor')?.id === 'natural-flavor-unspecified', 'bare flavor should use the unspecified natural flavor row');
assert(lookupDogIngredient('flavors')?.id === 'natural-flavor-unspecified', 'bare flavors should use the unspecified natural flavor row');
assert(lookupDogIngredient('powder')?.canonicalName !== 'peanut', 'bare powder must not resolve to peanut');

const birch = gradeDogLabelLines(['birch sugar']);
assert(birch.grade === 'Not clean' && !birch.blocked, `birch sugar graded ${birch.grade}`);
const unnamed = gradeDogLabelLines(['sweetener']);
assert(unnamed.grade === 'Not clean' && !unnamed.blocked, `sweetener graded ${unnamed.grade}`);

assert(INSTANT_LOCKS.glycerin === 'cleared', 'human glycerin lock changed');
assert(INSTANT_LOCKS.xylitol === 'limited', 'human xylitol lock changed');
assert(INSTANT_LOCKS['garlic powder'] === 'cleared', 'human garlic powder lock changed');
assert(INSTANT_LOCKS['microcrystalline cellulose'] === 'cleared', 'human cellulose lock changed');
const humanGlycerin = instantGradeFromLines(['glycerin']);
assert(humanGlycerin.graded && humanGlycerin.verdict === 'clean', `human glycerin graded ${humanGlycerin.verdict}`);
const humanXylitol = instantGradeFromLines(['xylitol']);
assert(humanXylitol.graded && humanXylitol.verdict === 'caution', `human xylitol graded ${humanXylitol.verdict}`);
const humanGarlic = instantGradeFromLines(['garlic powder']);
assert(humanGarlic.graded && humanGarlic.verdict === 'clean', `human garlic powder graded ${humanGarlic.verdict}`);

let catalogNotRatedInUi = 0;
for (const product of products) {
  const uiGrade = gradeDogProduct(product, null);
  if (product.grade !== 'Not rated yet' && uiGrade === 'Not rated yet') catalogNotRatedInUi += 1;
  if (product.grade === 'Not rated yet') {
    assert(product.gradeBeforeDoseCheck === 'Not rated yet', `${product.id} stored Not rated yet`);
    assert(uiGrade === 'Not rated yet', `${product.id} UI should stay Not rated yet`);
  } else {
    assert(uiGrade === product.gradeBeforeDoseCheck, `${product.id} UI rolled to ${uiGrade}, stored ${product.gradeBeforeDoseCheck}`);
  }
  assert(product.grade === product.gradeBeforeDoseCheck, `${product.id} stored grade should match the pre-dose grade`);
  if (!product.doseCheck) continue;
  for (const [group, stored] of Object.entries(product.doseCheck.previouslyComputedByWeightGroup)) {
    const got = doseCheckForGroup(product, group);
    assert(got, `${product.id} ${group} dose check missing`);
    assert(got!.grade === stored.gradeAfterDoseCheck, `${product.id} ${group} dose grade ${got!.grade} != ${stored.gradeAfterDoseCheck}`);
    assert(got!.worstNutrient === stored.worstNutrient, `${product.id} ${group} nutrient ${got!.worstNutrient} != ${stored.worstNutrient}`);
    assert(Math.abs(got!.percentOfLimit - stored.percentOfLimit) <= 0.15, `${product.id} ${group} percent ${got!.percentOfLimit} != ${stored.percentOfLimit}`);
    assert(got!.evaluatedAtLb === stored.evaluatedAtLb, `${product.id} ${group} evaluated at ${got!.evaluatedAtLb} != ${stored.evaluatedAtLb}`);
  }
}
assert(catalogNotRatedInUi === 0, `${catalogNotRatedInUi} stored graded products showed Not rated yet in the UI function`);

let reproduced = 0;
let compared = 0;
let namedReproduced = 0;
let namedCompared = 0;
const misses: string[] = [];
for (const product of products) {
  if (!product.ingredientsVerbatim.trim()) continue;
  compared += 1;
  const parsed = gradeDogLabelLines([product.ingredientsVerbatim]);
  const expected = product.gradeBeforeDoseCheck;
  if (parsed.grade === expected) reproduced += 1;
  else if (misses.length < 12) misses.push(`${product.id}: parsed ${parsed.grade} stored ${expected} unknown=${parsed.unknown.slice(0, 4).join(' | ')}`);
  const blockedByUnnamed = parsed.unknown.some((name) => /blend|proprietary|complex/i.test(name) || lookupDogIngredient(name)?.grade === 'Not rated yet');
  if (product.grade !== 'Not rated yet' && !blockedByUnnamed) {
    namedCompared += 1;
    if (parsed.grade === expected) namedReproduced += 1;
  }
}
console.log(`verbatim parse reproduced ${reproduced}/${compared} stored grades`);
console.log(`named-label parse reproduced ${namedReproduced}/${namedCompared} stored grades`);
if (misses.length) console.log(misses.join('\n'));
assert(namedReproduced / namedCompared >= 0.7, `named-label parse reproduced only ${namedReproduced}/${namedCompared}`);
assert(reproduced >= 235, `verbatim parse reproduced only ${reproduced}/${compared}`);
assert(reproduced / compared >= 0.6, `verbatim parse reproduced only ${reproduced}/${compared}`);

const rejoined = parseDogLabelLines('zinc | sulfate, citric | acid, glycerin');
assert(rejoined.includes('zinc'), `zinc | sulfate did not rejoin: ${rejoined.join(' | ')}`);
assert(rejoined.includes('citric acid'), `citric | acid did not rejoin: ${rejoined.join(' | ')}`);
assert(lookupDogIngredient('Vitamin B3 [Nicotinic Acid]')?.canonicalName === 'niacin / niacinamide (vitamin B3)', 'Vitamin B3 [Nicotinic Acid] should resolve');
assert(parseDogLabelLines('Vitamin B3 [Nicotinic Acid]').includes('niacin / niacinamide (vitamin B3)'), 'bracketed Vitamin B3 should stay intact until lookup');

assert(parseDogDoseFromLabel(['Manganese 2 mg. Give 3 chews for dogs over 80 lbs.'], 90)?.servingsPerDay === 3, 'over 80 lbs band missed');
assert(parseDogDoseFromLabel(['Manganese 2 mg. 80+ lbs: 3 chews'], 90)?.servingsPerDay === 3, '80+ lbs band missed');
assert(parseDogDoseFromLabel(['Manganese 2 mg. under 10 lbs give 2 chews'], 8)?.servingsPerDay === 2, 'under 10 lbs band missed');
assert(parseDogDoseFromLabel(['Manganese 2 mg. under 10 lbs give 2 chews'], 25)?.servingsPerDay !== 2, 'under 10 lbs should not apply at 25 lb');

const spine = dogProductById('vetriscience-healthy-spine-and-disc-for-dogs-184');
assert(spine, 'VetriScience Healthy Spine product missing');
assert(gradeDogProduct(spine!, 25) === 'Not clean', `Healthy Spine at 25 lb graded ${gradeDogProduct(spine!, 25)}`);
const spineRecord = dogProductRecord(spine!, 25);
assert(spineRecord.verdict === 'avoid', `Healthy Spine record verdict ${spineRecord.verdict}`);
assert(presentRatingRecord(spineRecord).verdict === 'avoid', `page overlay dropped Healthy Spine dose grade to ${presentRatingRecord(spineRecord).verdict}`);
assert(dogProductRecord(spine!, null).verdict === 'clean', 'Healthy Spine without weight should stay Clean');

const blockedFlags = dogFlagsFromLabelLines(['Chicken', 'Glycerin', 'Proprietary Mystery Blend']);
assert(blockedFlags[0]?.riskLevel === 'cleared' && blockedFlags[0]?.source !== 'Not rated yet', 'known Chicken should keep its real grade');
assert(blockedFlags[1]?.riskLevel === 'cleared' && blockedFlags[1]?.source !== 'Not rated yet', 'known Glycerin should keep its real grade');
assert(blockedFlags[2]?.source === 'Not rated yet', 'unknown blend should be Not rated yet');

assert(sniffImageType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])) === 'image/jpeg', 'jpeg magic missed');
assert(sniffImageType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) === 'image/png', 'png magic missed');
assert(sniffImageType(Uint8Array.from([0x00, 0x01, 0x02, 0x03])) == null, 'non-image bytes should fail');

const payload = dogCatalogPayload();
const fixtureProduct = {
  ...payload.products[0],
  id: 'fixture-multi-barcode',
  barcode: '012345678905 012345678912',
  barcodeCounts: { '012345678905': 30, '012345678912': 60 },
};
bindDogCatalog({ ...payload, products: [...payload.products, fixtureProduct] });
assert(dogProductByBarcode('012345678905')?.id === 'fixture-multi-barcode', 'first space-separated barcode missed');
assert(dogProductByBarcode('012345678912')?.id === 'fixture-multi-barcode', 'second space-separated barcode missed');
assert(dogProductBarcodeCount(dogProductByBarcode('012345678912')!, '012345678912') === 60, 'barcodeCounts map missed');
bindDogCatalogFromFiles();

let doseCompared = 0;
let doseMatched = 0;
let servingsFound = 0;
for (const product of products) {
  if (!product.doseCheck) continue;
  const parsed = parseDogDoseFromLabel([product.ingredientsVerbatim, product.name], 42);
  if (parsed) servingsFound += 1;
  for (const [group, stored] of Object.entries(product.doseCheck.previouslyComputedByWeightGroup)) {
    doseCompared += 1;
    const weight = group === '90+ lb' ? 90 : Number(group.split('-')[0]);
    const labelDose = parseDogDoseFromLabel([product.ingredientsVerbatim], weight);
    const base = gradeDogLabelLines([product.ingredientsVerbatim]);
    const graded = applyInstantDoseCheck(base.blocked ? product.gradeBeforeDoseCheck : base.grade, weight, labelDose);
    if (graded === stored.gradeAfterDoseCheck) doseMatched += 1;
  }
}
console.log(`catalog labels with a parsed daily serving: ${servingsFound}/${products.filter((product) => product.doseCheck).length}`);
console.log(`catalog label dose checks matched stored grades: ${doseMatched}/${doseCompared}`);
console.log(`verbatim parse reproduced ${reproduced}/${compared} stored grades`);

console.log('dog grade check ok');
