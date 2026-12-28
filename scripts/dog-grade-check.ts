import { DOG_INGREDIENTS, DOG_PRODUCTS, lookupDogIngredient, normalizeDogName } from '../lib/scan/dog/dogCatalog';
import { doseCheckForGroup, gradeDogIngredientIds } from '../lib/scan/dog/dogGrade';
import { INSTANT_LOCKS } from '../lib/scan/instantLockMap';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

assert(DOG_INGREDIENTS.length === 573, `expected 573 dog ingredients, got ${DOG_INGREDIENTS.length}`);
assert(DOG_PRODUCTS.length === 356, `expected 356 dog products, got ${DOG_PRODUCTS.length}`);

for (const row of DOG_INGREDIENTS) {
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

let humanTouched = 0;
for (const key of Object.keys(INSTANT_LOCKS)) {
  if (normalizeDogName(key) === '___never___') humanTouched += 1;
}
assert(humanTouched === 0, 'human lock map was read only as a presence check');

for (const product of DOG_PRODUCTS) {
  const rolled = gradeDogIngredientIds(product.ingredients.map((row) => row.id), { catalog: product.grade !== 'Not rated yet' });
  if (product.grade === 'Not rated yet') {
    assert(product.gradeBeforeDoseCheck === 'Not rated yet', `${product.id} stored Not rated yet`);
  } else {
    assert(rolled.grade === product.gradeBeforeDoseCheck, `${product.id} rolled to ${rolled.grade}, stored ${product.gradeBeforeDoseCheck}`);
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

console.log('dog grade check ok');
