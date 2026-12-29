/**
 * Dog label junk drops must not hide real ingredients.
 */
import { bindDogCatalogFromFiles } from '../lib/scan/dog/dogCatalogData';
import { dogProductById, dogProducts, lookupDogIngredient } from '../lib/scan/dog/dogCatalog';
import { gradeDogLabelLines } from '../lib/scan/dog/dogGrade';
import { parseDogLabelLines } from '../lib/scan/dog/dogParse';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

bindDogCatalogFromFiles();

const senior = dogProductById('nutramax-dasuquin-dasuquin-soft-chews-for-senior-dogs-see-url-multiple-sizes-301');
assert(senior, 'Dasuquin Senior missing');
const seniorIngredients = 'Dasuquin Senior Soft Chews. Glucosamine Hydrochloride, Chondroitin Sulfate, Avocado/Soybean Unsaponifiables (ASU), Methylsulfonylmethane (MSM), ALA, Glycerin.';
const seniorNamed = seniorIngredients.replace('ALA', 'Alpha Lipoic Acid');
assert(gradeDogLabelLines([seniorIngredients]).grade === 'Not clean', `Senior ALA label graded ${gradeDogLabelLines([seniorIngredients]).grade}`);
assert(gradeDogLabelLines([seniorNamed]).grade === 'Not clean', `Senior Alpha Lipoic Acid label graded ${gradeDogLabelLines([seniorNamed]).grade}`);
const storedSenior = gradeDogLabelLines([senior!.ingredientsVerbatim]);
assert(storedSenior.grade !== 'Clean' && storedSenior.grade !== 'Usable', `stored Senior label graded ${storedSenior.grade}`);

const omegaAla = gradeDogLabelLines(['Salmon oil, mixed tocopherols, rosemary extract, ALA']);
assert(omegaAla.grade !== 'Clean' && omegaAla.blocked, 'omega ALA was treated as a known ingredient or dropped');
assert(parseDogLabelLines(['Salmon oil, ALA']).some((line) => /^ala$/i.test(line)), 'ambiguous ALA was dropped');

const blue = gradeDogLabelLines(['Glycerin, FD&C Blue No. 2']);
assert(parseDogLabelLines(['FD&C Blue No. 2']).length > 0, 'FD&C Blue No. 2 was dropped');
assert(lookupDogIngredient('FD&C Blue No. 2')?.id === 'blue-2-indigo-carmine', 'FD&C Blue No. 2 did not resolve to the locked color');
assert(blue.grade !== 'Not rated yet' || blue.blocked, 'FD&C Blue No. 2 label did not grade');
const bareBlue = gradeDogLabelLines(['Glycerin, blue']);
assert(bareBlue.grade !== 'Clean' && bareBlue.blocked, 'bare blue was dropped and the scan came out Clean');
const bareColor = gradeDogLabelLines(['Glycerin, color']);
assert(bareColor.grade !== 'Clean' && bareColor.blocked, 'bare color was dropped and the scan came out Clean');

let resolved = 0;
let unrated = 0;
const unresolved: string[] = [];
for (const product of dogProducts()) {
  const result = gradeDogLabelLines([product.ingredientsVerbatim || '']);
  if (result.blocked || result.grade === 'Not rated yet') {
    unrated += 1;
    unresolved.push(product.id);
  } else {
    resolved += 1;
  }
}

console.log(JSON.stringify({
  seniorAla: gradeDogLabelLines([seniorIngredients]).grade,
  seniorNamed: gradeDogLabelLines([seniorNamed]).grade,
  blueLock: lookupDogIngredient('FD&C Blue No. 2')?.grade,
  blueLabel: blue.grade,
  products: dogProducts().length,
  resolved,
  notRatedYet: unrated,
  unresolvedSample: unresolved.slice(0, 12),
}, null, 2));
