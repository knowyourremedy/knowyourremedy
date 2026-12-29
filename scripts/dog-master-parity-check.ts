/**
 * Dog Master add-to-catalog checks. Does not write the database or change grades.
 */
import { bindDogCatalogFromFiles } from '../lib/scan/dog/dogCatalogData';
import { bindDogCatalog, dogProductByBarcode, dogProductById, dogProducts } from '../lib/scan/dog/dogCatalog';
import { gradeDogLabelLines, gradeDogProduct } from '../lib/scan/dog/dogGrade';
import { dogProductRecord } from '../lib/scan/dog/dogRecord';
import { dogProductFromPublish, dogPublishBlock, dogPublishMatch, mergeDogCatalogRows } from '../lib/scan/dog/dogCatalogStore';
import { dogCatalogPayload } from '../lib/scan/dog/dogCatalogData';
import { masterGradeLabel } from '../lib/master/gradeLabel';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

bindDogCatalogFromFiles();

const dasuquin = dogProductById('nutramax-dasuquin-dasuquin-with-msm-soft-chews-see-url-multiple-sizes-large-dogs-372');
assert(dasuquin, 'Dasuquin MSM Large row is missing');
const dasuquinMatch = dogPublishMatch({
  barcode: '755970460407',
  brand: dasuquin!.brand,
  name: dasuquin!.name,
  form: dasuquin!.form ?? '',
  sizeOrCount: '84 soft chews',
});
assert(dasuquinMatch?.id === dasuquin!.id, 'Dasuquin 84 ct barcode must match the existing Large row');

const duplicate = dogPublishBlock({
  brand: dasuquin!.brand,
  name: dasuquin!.name,
  barcode: '755970460407',
  form: dasuquin!.form ?? 'soft chew',
  sizeOrCount: '84 soft chews',
  category: dasuquin!.category ?? 'Joint / mobility',
  lines: ['Fish oil'],
  frontPath: 'dog/proof/front',
});
assert(duplicate?.includes('Add the barcode'), 'a matching barcode or size must not create a duplicate');

const blocked = gradeDogLabelLines(['Definitely not a locked dog ingredient']);
assert(blocked.blocked && blocked.grade === 'Not rated yet', 'an unresolved ingredient must stay Not rated yet');
const blockedPublish = dogPublishBlock({
  brand: 'Proof Brand',
  name: 'Proof Dog Chew',
  barcode: '012345678905',
  form: 'soft chew',
  sizeOrCount: '30 chews',
  category: 'Other',
  lines: ['Definitely not a locked dog ingredient'],
  frontPath: 'dog/proof/front',
});
assert(blockedPublish?.includes('Not rated yet'), 'an unresolved ingredient must block Add');

const known = dogProducts().find((product) => product.ingredients.length > 0 && product.gradeBeforeDoseCheck !== 'Not rated yet');
assert(known, 'need one rated dog product for the publish preview');
const lines = known!.ingredients.map((row) => row.canonicalName);
const published = dogProductFromPublish({
  brand: 'Proof Brand',
  name: 'Proof New Dog Product',
  barcode: '012345678905',
  form: 'tablet',
  sizeOrCount: '30 tablets',
  category: 'Other',
  lines,
  frontPath: 'dog/proof/front',
}, 'dog-master-012345678905', 'https://example.test/front.jpg');
const merged = mergeDogCatalogRows(dogCatalogPayload(), [{
  id: published.id,
  published: true,
  overlay_of: null,
  brand: published.brand,
  name: published.name,
  form: published.form,
  size_or_count: published.sizeOrCount,
  category: published.category,
  barcode: published.barcode,
  barcode_counts: published.barcodeCounts ?? null,
  barcode_count_numbers: published.barcodeCountNumbers ?? null,
  image_url: published.imageUrl,
  ingredients_verbatim: published.ingredientsVerbatim,
  ingredients: published.ingredients,
  grade: published.grade,
  grade_before_dose_check: published.gradeBeforeDoseCheck,
  why: published.why,
  dose_check: published.doseCheck,
}]);
assert(merged.products.some((product) => product.id === published.id), 'merged catalog is missing the new row');
bindDogCatalog(merged);
const weight = 40;
const searchGrade = gradeDogProduct(dogProductByBarcode('012345678905')!, weight);
const pageGrade = dogProductRecord(dogProductById(published.id)!, weight);
const scanGrade = gradeDogProduct(dogProductById(published.id)!, weight);
assert(searchGrade === scanGrade, 'Search and scan grades differ');
assert(pageGrade.honestNote === 'Not rated yet' ? searchGrade === 'Not rated yet' : true, 'product page note mismatch');
assert(masterGradeLabel('caution') === 'Usable', 'caution must display as Usable');
assert(masterGradeLabel('avoid') === 'Not clean', 'avoid must display as Not clean');
assert(masterGradeLabel('clean') === 'Clean', 'clean must display as Clean');

console.log(JSON.stringify({
  dasuquin: dasuquinMatch?.id,
  blocked: blockedPublish,
  newProduct: published.id,
  gradeAt40: searchGrade,
}, null, 2));
