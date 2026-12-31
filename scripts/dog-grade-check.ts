import { existsSync } from 'node:fs';
import { bindDogCatalogFromFiles, dogCatalogPayload } from '../lib/scan/dog/dogCatalogData';
import { bindDogCatalog, dogIngredientById, dogIngredients, dogProductBarcodeCount, dogProductByBarcode, dogProductById, dogProducts, lookupDogIngredient, normalizeDogName } from '../lib/scan/dog/dogCatalog';
import { applyInstantDoseCheck, doseCheckForGroup, doseNoteForProduct, dogProductStaysUnrated, formatDogDoseNote, gradeDogLabelLines, gradeDogProduct, parseDogDoseFromLabel } from '../lib/scan/dog/dogGrade';
import { parseDogLabelLines } from '../lib/scan/dog/dogParse';
import { dogCardsForFlags, dogFlagNote, dogFlagsFromLabelLines, dogProductRecord, dogRecordForBarcode, dogRecordNotRated, dogScanLines, dogScanPhotoNote, dogScanRecord } from '../lib/scan/dog/dogRecord';
import { cabinetVerdictStyle } from '../lib/scan/cabinetShelves';
import { presentRatingRecord } from '../lib/ratings/useRatingCatalog';
import { unratedDogIngredientDetail } from '../lib/scan-preview/ingredientDetail';
import { cabinetFromRows, scannedItemFromRemotePayload } from '../lib/account/syncCabinetHistory';
import { withoutSameScan } from '../lib/scan/historyDedupe';
import { parseCabinetKey } from '../lib/account/familyCabinet';
import { itemInCabinet } from '../lib/account/cabinetLinks';
import { sniffImageType } from '../lib/scan/imageBytes';
import { dogDealProduct, dogDealProducts } from '../lib/deals/loadDogDeals';
import { INSTANT_LOCKS } from '../lib/scan/instantLockMap';
import { instantGradeFromLines } from '../lib/scan/gradeRules';

bindDogCatalogFromFiles();

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

const ingredients = dogIngredients();
const products = dogProducts();
assert(ingredients.length === 649, `expected 649 dog ingredients, got ${ingredients.length}`);
assert(products.length === 497, `expected 497 dog products, got ${products.length}`);
assert(ingredients.filter((row) => row.grade === 'Clean').length === 615, 'expected 615 Clean dog ingredients');
assert(ingredients.filter((row) => row.grade === 'Usable').length === 27, 'expected 27 Usable dog ingredients');
assert(ingredients.filter((row) => row.grade === 'Not clean').length === 5, 'expected 5 Not clean dog ingredients');
assert(ingredients.filter((row) => row.grade === 'Not rated yet').length === 2, 'expected 2 Not rated yet dog ingredients');
assert(products.filter((row) => row.grade === 'Clean').length === 189, 'expected 189 Clean dog products');
assert(products.filter((row) => row.grade === 'Usable').length === 282, 'expected 282 Usable dog products');
assert(products.filter((row) => row.grade === 'Not clean').length === 25, 'expected 25 Not clean dog products');
assert(products.filter((row) => row.grade === 'Not rated yet').length === 1, 'expected 1 Not rated yet dog product');
assert(products.filter((row) => row.barcode).length === 493, 'expected 493 barcoded dog products');
assert(products.every((row) => row.imageUrl), 'every dog product should have an image');
assert(new Set(ingredients.map((row) => row.id)).size === ingredients.length, 'duplicate dog ingredient ids');
assert(new Set(products.map((row) => row.id)).size === products.length, 'duplicate dog product ids');
const dogBarcodes = products.flatMap((row) => (row.barcode ?? '').split(/\s+/).filter(Boolean));
assert(dogBarcodes.length === 710, `expected 710 dog barcodes, got ${dogBarcodes.length}`);
assert(new Set(dogBarcodes).size === dogBarcodes.length, 'duplicate dog barcodes');
assert(products.filter((row) => !row.barcode).length === 4, 'expected 4 dog products without a barcode');
assert(products.every((row) => {
  const url = row.imageUrl ?? '';
  if (!url.startsWith('/')) return true;
  return existsSync(`public${url}`);
}), 'a local dog photo is missing on disk');
assert(products.slice(384).every((row) => (row.imageUrl ?? '').startsWith('/dog-photos/') && existsSync(`public${row.imageUrl}`)), 'a treat photo file is missing on disk');
assert(products.slice(384).every((row) => row.ingredients.every((item) => dogIngredientById(item.id))), 'a treat ingredient id is missing from the dog catalog');
assert(products.slice(384).every((row) => row.grade === row.gradeBeforeDoseCheck), 'a treat stored grade contradicts its pre-dose grade');
const treatCategories = new Set(products.slice(384).map((row) => row.category));
assert(['Dog Treats — Dental chews', 'Dog Treats — Soft & chewy', 'Dog Treats — Freeze-dried', 'Dog Treats — Biscuits', 'Dog Treats — Training treats', 'Dog Treats — Jerky'].every((name) => treatCategories.has(name)), 'a treat category is missing');
assert(dogProductByBarcode('850063385053')?.id.endsWith('-78'), '60 serving dental powder barcode missed');
assert(dogProductByBarcode('850063385091')?.id.endsWith('-78'), '30 serving dental powder barcode missed');
assert(dogProductByBarcode('0850063385091')?.id.endsWith('-78'), 'leading-zero dental powder barcode missed');
assert(dogProductByBarcode('755970460735')?.id.endsWith('-300'), 'Dasuquin all-sizes barcode missed');
assert(dogProductByBarcode('5060073040049')?.id.endsWith('-234'), 'PlaqueOff EAN-13 barcode missed');
assert(dogProductByBarcode('079100536443')?.id === 'milk-bone-marosnacks-treats-large-40-oz-1', 'treat barcode missed');
assert(dogProductByBarcode('0079100536443')?.id === 'milk-bone-marosnacks-treats-large-40-oz-1', 'leading-zero treat barcode missed');
const aliasOwners = new Map<string, string>();
for (const row of ingredients) {
  for (const alias of row.aliases) {
    const key = alias.trim().toLowerCase();
    if (!key) continue;
    const owner = aliasOwners.get(key);
    assert(!owner || owner === row.id, `duplicate dog alias ${alias}`);
    aliasOwners.set(key, row.id);
  }
}
assert(lookupDogIngredient('Manganous Oxide')?.id === 'manganese', 'Manganous Oxide should map to manganese');
assert(lookupDogIngredient('Dried Skim Milk')?.id === 'non-fat-milk-solids', 'Dried Skim Milk should map to non-fat milk solids');
assert(lookupDogIngredient('Corn Starch')?.id === 'cornstarch', 'Corn Starch should map to cornstarch');
assert(lookupDogIngredient('organic brown rice')?.id === 'brown-rice', 'organic brown rice should map to brown rice');
assert(lookupDogIngredient('ORGANIC BROWN RICE')?.grade === 'Clean', 'organic brown rice should be Clean');
assert(lookupDogIngredient('brown rice')?.id === 'brown-rice', 'brown rice should resolve');
assert(lookupDogIngredient('organic brown rice flour')?.id === 'brown-rice-flour-meal', 'organic brown rice flour should stay on brown rice flour');
assert(lookupDogIngredient('ground brown rice')?.id === 'ground-brown-rice', 'ground brown rice should stay its own lock');
const jerkyLines = ['ORGANIC CHICKEN', 'ORGANIC OAT FLOUR', 'ORGANIC BARLEY', 'ORGANIC MOLASSES', 'ORGANIC GLYCERIN', 'ORGANIC BROWN RICE', 'NATURAL FLAVOR', 'SALT', 'ORGANIC APPLE CIDER VINEGAR', 'MIXED TOCOPHEROLS (A PRESERVATIVE)'];
const jerkyGrade = gradeDogLabelLines(jerkyLines);
assert(jerkyGrade.unknown.length === 0, `jerky sticks left unknown: ${jerkyGrade.unknown.join(' | ')}`);
assert(jerkyGrade.grade === 'Usable', `jerky sticks should grade Usable from unspecified natural flavor, got ${jerkyGrade.grade}`);
let treatScans = 0;
for (const product of products.slice(384)) {
  const parsed = gradeDogLabelLines([product.ingredientsVerbatim]);
  assert(parsed.unknown.length === 0, `${product.id} treat label left unknown: ${parsed.unknown.join(' | ')}`);
  assert(parsed.grade === product.grade, `${product.id} treat label scan ${parsed.grade} != stored ${product.grade}`);
  treatScans += 1;
}
assert(treatScans === 113, `expected 113 treat label scans, got ${treatScans}`);
assert(!products.some((row) => row.id === 'pethonesty-fresh-breath-dental-powder-for-dogs-30-servings-30-servings-82' || row.id === 'nutramax-dasuquin-dasuquin-with-omega-3s-see-url-multiple-sizes-large-dogs-366'), 'merged dog rows should be gone');
const usableDog = products.find((row) => row.grade === 'Usable' && row.category);
assert(usableDog, 'need a Usable dog product for alternatives');
const dogAlts = dogProductRecord(usableDog!, 25).cleanAlternatives ?? [];
assert(dogAlts.length > 0, 'Usable dog product should have Clean alternatives');
for (const alt of dogAlts) {
  const other = dogProductById(alt.productId.replace(/^dog:/, ''));
  assert(other, `alternative ${alt.productId} missing`);
  assert(other!.category === usableDog!.category, 'dog alternative left its category');
  assert(gradeDogProduct(other!, 25) === 'Clean', `dog alternative ${other!.id} is not Clean at 25 lb`);
}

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
assert(lookupDogIngredient('brown sugar')?.canonicalName === 'sugar (sucrose)', 'brown sugar should resolve to sugar');
assert(lookupDogIngredient('cane sugar')?.canonicalName === 'sugar (sucrose)', 'cane sugar should resolve to sugar');
assert(lookupDogIngredient('xylitol')?.grade === 'Not clean', 'xylitol should be Not clean');
assert(lookupDogIngredient('artificial beef flavor')?.canonicalName === 'artificial flavor', 'artificial beef flavor should resolve to artificial flavor');
assert(lookupDogIngredient('artificial flavor')?.canonicalName === 'artificial flavor', 'artificial flavor should use its own row');
assert(lookupDogIngredient('artificial beef flavor')?.grade === 'Usable', 'artificial flavor should be Usable');
assert(lookupDogIngredient('artificial flavor')?.marker == null, 'Usable artificial flavor should not carry the Clean marker');
assert(dogProductById('nutramax-proviable-proviable-forte-kits-see-url-multiple-sizes-307')?.why.includes('artificial flavor (Usable)'), 'Proviable-Forte Kits should list artificial flavor as Usable');
assert(dogProductById('nutramax-proviable-proviable-kits-see-url-multiple-sizes-310')?.why.includes('artificial flavor (Usable)'), 'Proviable Kits should list artificial flavor as Usable');
assert(lookupDogIngredient('sucralose')?.grade === 'Usable', 'sucralose should be Usable');
assert(lookupDogIngredient('sucralose')?.marker == null, 'Usable sucralose should not carry the Clean marker');
assert(dogProductById('nutramax-crananidin-crananidin-urinary-tract-health-chewable-tablets-see-url-multiple-sizes-324')?.grade === 'Usable', 'Crananidin should be Usable');
assert(lookupDogIngredient('aloe barbadensis leaf juice')?.grade === 'Not clean', 'aloe vera leaf juice should be Not clean');
assert(dogProductById('zesty-paws-daily-dental-water-additive-for-dogs-8-oz-chicken-16-oz-chicken-4')?.grade === 'Not clean', 'Daily Dental Water Additive should be Not clean');
assert(dogIngredientById('flaxseed')?.card.risks.length === 0, 'flaxseed flag should stay on the flag note only');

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
  const staysUnrated = dogProductStaysUnrated(product);
  if (!staysUnrated && product.grade !== 'Not rated yet' && uiGrade === 'Not rated yet') catalogNotRatedInUi += 1;
  if (staysUnrated) {
    assert(uiGrade === 'Not rated yet', `${product.id} UI should stay Not rated yet`);
    assert(dogProductRecord(product, 40).honestNote === 'Not rated yet', `${product.id} record should stay Not rated yet`);
    assert(dogRecordNotRated(dogProductRecord(product, 40)), `${product.id} list row should stay Not rated yet`);
  } else if (product.grade === 'Not rated yet') {
    assert(product.gradeBeforeDoseCheck === 'Not rated yet', `${product.id} stored Not rated yet`);
    assert(uiGrade === 'Not rated yet', `${product.id} UI should stay Not rated yet`);
  } else {
    assert(uiGrade === product.gradeBeforeDoseCheck, `${product.id} UI rolled to ${uiGrade}, stored ${product.gradeBeforeDoseCheck}`);
  }
  assert(uiGrade === product.grade || (product.doseCheck && uiGrade === product.gradeBeforeDoseCheck), `${product.id} computed ${uiGrade} != stored ${product.grade}`);
  assert(gradeDogProduct(product, null) === product.grade, `${product.id} computed grade ${gradeDogProduct(product, null)} != stored ${product.grade}`);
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
assert(namedCompared === 0 || namedReproduced / namedCompared >= 0.7, `named-label parse reproduced only ${namedReproduced}/${namedCompared}`);
assert(reproduced >= 310, `verbatim parse reproduced only ${reproduced}/${compared}`);
assert(lookupDogIngredient('Omega-6s')?.id === 'omega-6-omega-9-fatty-acids', 'Omega-6s should map to the omega-6 row');
assert(lookupDogIngredient('Omega-3s')?.id === 'omega-3-fatty-acids-epa-dha', 'Omega-3s should map to the omega-3 row');
assert(lookupDogIngredient('Total Omega-3s')?.id === 'omega-3-fatty-acids-epa-dha', 'Total Omega-3s should map to the omega-3 row');
assert(lookupDogIngredient('EPA')?.id === 'omega-3-fatty-acids-epa-dha', 'EPA should map to the omega-3 row');
assert(lookupDogIngredient('DHA')?.id === 'omega-3-fatty-acids-epa-dha', 'DHA should map to the omega-3 row');
const toothArmor = parseDogLabelLines('Proprietary ToothArmor Blend, [Brown Kelp, Parsley]');
assert(!toothArmor.some((line) => /tootharmor blend/i.test(line)), `named blend stayed blocked: ${toothArmor.join(' | ')}`);
const calmingAnd = gradeDogLabelLines(['Calming Blend (Chamomile & Xylitol)']);
assert(calmingAnd.grade === 'Not clean', `Chamomile & Xylitol graded ${calmingAnd.grade}`);
const calmingWord = gradeDogLabelLines(['Calming Blend (Chamomile and Xylitol)']);
assert(calmingWord.grade === 'Not clean', `Chamomile and Xylitol graded ${calmingWord.grade}`);
const mushroomOnion = gradeDogLabelLines(['Mushroom Blend (Turkey Tail and Onion)']);
assert(mushroomOnion.blocked && mushroomOnion.grade === 'Not rated yet', `unknown onion was dropped: ${mushroomOnion.grade}`);
const chickenXylitol = gradeDogLabelLines(['Chicken & Xylitol']);
assert(chickenXylitol.grade === 'Not clean', `Chicken & Xylitol graded ${chickenXylitol.grade}`);
const attachedBlend = parseDogLabelLines(['Proprietary Mystery Blend', '(Chicken, Glycerin)']);
assert(attachedBlend.some((line) => /chicken/i.test(line)) && attachedBlend.some((line) => /glycerin/i.test(line)), `following paren group was not attached: ${attachedBlend.join(' | ')}`);
assert(!gradeDogLabelLines(['Proprietary Mystery Blend', '(Chicken, Glycerin)']).blocked, 'attached blend components should grade');
assert(lookupDogIngredient('natural and artificial flavor')?.canonicalName === 'natural and artificial flavors', 'natural and artificial flavor should stay one lock');
assert(lookupDogIngredient('natural & artificial flavor')?.id === 'natural-and-artificial-flavors', 'natural & artificial flavor should resolve');
assert(lookupDogIngredient('avocado/soybean unsaponifiables')?.canonicalName?.includes('avocado/soybean'), 'avocado/soybean unsaponifiables should resolve');
assert(lookupDogIngredient('Avocado/Soybean Unsaponifiables ▲ (ASU) Powder') != null, 'ASU powder should resolve');
assert(lookupDogIngredient('NMX1000 Avocado/Soybean Unsaponifiables') != null, 'NMX1000 ASU should resolve');
assert(lookupDogIngredient('Decaffeinated Green Tea')?.id === 'decaffeinated-green-tea-extract', 'Decaffeinated Green Tea should map to the extract row');
assert(lookupDogIngredient('Pediococcus pentosaceus and Bacillus subtilis')?.id === 'pediococcus-pentosaceus-and-bacillus-subtils', 'probiotic pair should map to the stored row');
assert(lookupDogIngredient('Chamomile & Xylitol') == null, 'joined chamomile and xylitol must not fuzzy-match one side');
assert(lookupDogIngredient('Chicken / Glycerin') == null, 'slash join must not fuzzy-match one side');
assert(lookupDogIngredient('Chicken with Glycerin') == null, 'with join must not fuzzy-match one side');
const postbiotic = parseDogLabelLines('Canine Oral Health Postbiotic (Pediococcus pentosaceus and Bacillus subtilis)');
assert(!postbiotic.some((line) => /pediococcus pentosaceus$/i.test(line) || /^bacillus subtilis\)?$/i.test(line)), `postbiotic split inside parentheses: ${postbiotic.join(' | ')}`);
const oligonol = parseDogLabelLines('Oligonol (low-molecular weight Lychee (fruit) and Green tea (leaf) extract)');
assert(oligonol.some((line) => /lychee fruit extract/i.test(line)) && oligonol.some((line) => /green tea extract/i.test(line)), `Oligonol split inside parentheses: ${oligonol.join(' | ')}`);
const glucan = parseDogLabelLines('Yeast Extract (A source of beta (1,3)/(1,6) glucan)');
assert(glucan.some((line) => /yeast extract \/ beta-glucan/i.test(line)), `chemical slash broke yeast extract: ${glucan.join(' | ')}`);
assert(parseDogLabelLines('Hip & Joint Health Bacon').length === 0, 'Hip & Joint Health Bacon should stay ignored');
assert(parseDogLabelLines('Wild Alaskan Omega-3 & Salmon Oil:').length === 0, 'Wild Alaskan Omega-3 & Salmon Oil: should stay ignored');
assert(parseDogLabelLines('Denamarin Coated Tablets for Cats and Small Dogs (up to 12 lbs):').length === 0, 'Denamarin cat header should stay ignored');
assert(parseDogLabelLines('Denamarin Coated Tablets for Large Dogs (35 lbs and over):').length === 0, 'Denamarin large-dog header should stay ignored');
assert(parseDogLabelLines('Hip & Joint Health Bacon with Xylitol').some((line) => /xylitol/i.test(line)), 'a title fragment with xylitol must not be ignored');
const deduped = dogScanLines({ identity: { actives: ['Glucosamine HCl'] }, blocked: ['Glucosamine HCl', 'Proprietary Mystery Blend'] });
assert(deduped.filter((line) => /glucosamine hcl/i.test(line)).length === 1, `glucosamine listed twice: ${deduped.join(' | ')}`);
assert(dogScanPhotoNote({ blocked: ['Proprietary Mystery Blend'] }).includes('Graded from your label photo'), 'blocked dog scan used the legacy photo note');
const freshBreath = parseDogLabelLines('Fresh Breath Blend (Decaffeinated Green Tea & Parsley)');
assert(freshBreath.some((line) => /green tea|parsley/i.test(line)), `blend components missed: ${freshBreath.join(' | ')}`);
const unnamedBlend = gradeDogLabelLines(['Proprietary Mystery Blend']);
assert(unnamedBlend.blocked && unnamedBlend.grade === 'Not rated yet', 'unnamed blend should still block');
const spineNote = doseNoteForProduct(dogProductById('vetriscience-healthy-spine-and-disc-for-dogs-184')!, 42);
assert(spineNote?.includes('25 to 50 lb'), `dose note missing weight range: ${spineNote}`);
assert(spineNote?.includes('176%') || spineNote?.includes('about 176%'), `dose note percent not whole: ${spineNote}`);
assert(!spineNote?.includes('25 lb.'), `dose note still uses the evaluated end weight: ${spineNote}`);
assert(formatDogDoseNote({ weightLbs: 42, grade: 'Not clean', nutrient: 'Manganese', percent: 175.7, onceADayAssumed: true }).includes('Assuming one serving a day'), 'once-a-day assumption missing');
const reopened = dogScanRecord({
  id: 'dog:-99',
  upc: '',
  verdict: null,
  front: 'front',
  title: 'Blocked dog scan',
  identity: { productName: 'Blocked dog scan', category: 'Dog', actives: ['Garlic Powder'] },
  blocked: ['Garlic Powder', 'Proprietary Mystery Blend'],
  honestNote: 'Not rated yet',
});
assert(reopened.inactiveIngredients.some((flag) => /garlic/i.test(flag.name)), 'blocked dog scan dropped actives');
assert(reopened.honestNote === 'Not rated yet', 'blocked dog scan lost Not rated yet');
assert(dogProductRecord(dogProductById('pethonesty-flea-tick-support-for-dogs-bacon-flavor-98')!, 25).sizeOrCount, 'dog product size missing');
assert(compared === 497, `expected 497 catalog labels, compared ${compared}`);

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
  barcodeCountNumbers: { '012345678905': 30, '012345678912': 60 },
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

const barcodePayload = dogCatalogPayload();
const barcodeProduct = dogProductById('vetriscience-healthy-spine-and-disc-for-dogs-184');
assert(barcodeProduct, 'Healthy Spine product missing for barcode link');
bindDogCatalog({
  ...barcodePayload,
  products: barcodePayload.products.map((product) => (
    product.id === barcodeProduct!.id ? { ...product, barcode: '012345678905' } : product
  )),
});
const linkedDog = dogRecordForBarcode('012345678905', 25);
assert(linkedDog?.id === `dog:${barcodeProduct!.id}`, `?barcode= dog lookup missed ${linkedDog?.id}`);
assert(gradeDogProduct(dogProductById(barcodeProduct!.id)!, 25) === 'Not clean', 'barcode fixture should keep the dose-checked grade');
assert(linkedDog?.verdict === 'avoid', `?barcode= dog grade ${linkedDog?.verdict}`);
assert(presentRatingRecord(linkedDog!).verdict === 'avoid', 'page overlay dropped the dose-checked barcode grade');
assert(dogRecordForBarcode('012345678905', null)?.verdict === 'clean', 'barcode lookup without weight should stay on the pre-dose grade');
bindDogCatalogFromFiles();

const unknownCards = dogCardsForFlags(dogFlagsFromLabelLines(['Chicken', 'Proprietary Mystery Blend']));
assert(unknownCards.Chicken?.grade === 'Clean', `known Chicken card graded ${unknownCards.Chicken?.grade}`);
assert(unknownCards['Proprietary Mystery Blend']?.grade === 'Not rated yet', 'unknown dog ingredient card should be Not rated yet');
assert(unknownCards['Proprietary Mystery Blend']?.sources.length === 0, 'unknown dog ingredient card should have no sources');
const unknownCopy = `${unknownCards['Proprietary Mystery Blend']?.role} ${unknownCards['Proprietary Mystery Blend']?.whatItIs} ${unknownCards['Proprietary Mystery Blend']?.why}`;
assert(!/\bClean\b/.test(unknownCopy), `unknown dog card used Clean wording: ${unknownCopy}`);
assert(!/\bFDA\b|\bEFSA\b/.test(unknownCopy), `unknown dog card used unrelated sources: ${unknownCopy}`);
const unratedSheet = unratedDogIngredientDetail('Proprietary Mystery Blend');
assert(unratedSheet.grade === 'Not rated yet', `unrated sheet graded ${unratedSheet.grade}`);
assert(unratedSheet.sources.length === 0, 'unrated sheet should have no sources');
assert(!/\bClean\b|\bFDA\b|\bEFSA\b/.test(`${unratedSheet.role} ${unratedSheet.whatItIs} ${unratedSheet.whyHeading} ${unratedSheet.whyBody}`), 'unrated sheet used Clean wording or unrelated sources');

const dogScan = {
  id: 'dog:-1798444526643',
  upc: '',
  at: '2026-12-28T08:00:00.000Z',
  verdict: 'caution' as const,
  front: 'front',
  ingredients: 'ingredients',
  facts: null,
  title: 'Dog Instant Grade',
  honestNote: 'Not rated yet',
};
const restoredScan = scannedItemFromRemotePayload(dogScan);
assert(restoredScan?.id === dogScan.id, 'empty-upc dog scan id was dropped');
assert(restoredScan?.upc === '', 'empty-upc dog scan upc was dropped');
assert(restoredScan?.verdict === 'caution', `restored dog scan grade ${restoredScan?.verdict}`);
assert(restoredScan?.honestNote === 'Not rated yet', 'restored dog scan lost Not rated yet');
const restoredCabinet = cabinetFromRows(
  [{ item_key: 'dog-profile::dog:-1798444526643', kind: 'scan', payload: dogScan }],
  { profileId: 'dog-profile', legacyOwner: false },
);
assert(restoredCabinet.savedScanIds.includes(dogScan.id), 'dog scan id missing after cabinet restore');
assert(restoredCabinet.starred[0]?.id === dogScan.id, 'dog scan payload missing after cabinet restore');
assert(restoredCabinet.starred[0]?.honestNote === 'Not rated yet', 'restored cabinet scan lost its grade note');
assert(parseCabinetKey('dog-profile::dog:-1798444526643').rawKey === dogScan.id, 'namespaced dog scan key lost the dog id');
assert(itemInCabinet(dogScan.id, 'dog-profile', 'owner', { [dogScan.id]: ['dog-profile'] }), 'restored dog scan lost its dog profile link');
assert(scannedItemFromRemotePayload({ ...dogScan, upc: '012345678905' })?.upc === '012345678905', 'human-style upc restore changed');

const denosyl = dogProductById('nutramax-denosyl-denosyl-see-url-multiple-sizes-coated-cats-small-dogs-381');
assert(denosyl?.name.includes('90 mg'), 'Denosyl 90 mg product missing');
assert(denosyl?.ingredientListStatus === 'PARTIAL' || denosyl?.grade === 'Not rated yet', 'Denosyl 90 mg should stay Not rated yet');
assert(gradeDogProduct(denosyl!, 40) === 'Not rated yet', `Denosyl 90 mg graded ${gradeDogProduct(denosyl!, 40)}`);
assert(dogProductRecord(denosyl!, 40).honestNote === 'Not rated yet', 'Denosyl 90 mg record recomputed a grade');
assert(dogRecordNotRated(presentRatingRecord(dogProductRecord(denosyl!, 40))), 'Denosyl 90 mg list row left Not rated yet');
assert(cabinetVerdictStyle(dogProductRecord(denosyl!, 40).verdict, true).label === 'Not rated yet', 'Cabinet row should say Not rated yet');
const storedUnrated = products.find((product) => product.grade === 'Not rated yet');
assert(storedUnrated, 'catalog should still have a stored Not rated yet product');
assert(gradeDogProduct(storedUnrated!, 25) === 'Not rated yet', `${storedUnrated!.id} stored Not rated yet was recomputed`);

const flax = lookupDogIngredient('flaxseed');
assert(flax?.card.flagNote, 'flaxseed should carry a flag note');
const flaxNote = dogFlagNote(flax!.card.flagNote);
assert(flaxNote?.text, 'flagNote.text missing');
assert((flaxNote?.sources.length ?? 0) > 0, 'flagNote sources missing');
const flaxCard = dogCardsForFlags([{ name: 'flaxseed' }]).flaxseed;
assert(flaxCard?.flagNote?.text === flaxNote?.text, 'ingredient card dropped flagNote.text');
assert(!flaxCard?.risks.includes(flaxNote!.text), 'flag note sentence was repeated in the risks list');

const blockedA = `dog:-${Date.now()}`;
const blockedB = `dog:-${Date.now() + 1}`;
assert(blockedA !== blockedB, 'blocked dog scans need unique ids');
assert(blockedA !== 'dog:blocked-scan', 'blocked dog scan kept the shared id');
const blockedScan = {
  id: blockedA,
  upc: '',
  at: '2026-12-28T09:00:00.000Z',
  verdict: null,
  front: 'front',
  ingredients: 'ingredients',
  facts: null,
  title: 'Blocked dog scan',
  honestNote: 'Not rated yet',
  blocked: ['mushroom blend'],
};
const restoredBlocked = scannedItemFromRemotePayload(blockedScan);
assert(restoredBlocked?.id === blockedA, 'blocked dog scan id was dropped');
assert(restoredBlocked?.honestNote === 'Not rated yet', 'blocked dog scan lost Not rated yet');
assert(restoredBlocked?.blocked?.[0] === 'mushroom blend', 'blocked dog scan lost its details');
const restoredBlockedCabinet = cabinetFromRows(
  [{ item_key: `dog-profile::${blockedA}`, kind: 'scan', payload: blockedScan }],
  { profileId: 'dog-profile', legacyOwner: false },
);
assert(restoredBlockedCabinet.savedScanIds.includes(blockedA), 'blocked dog scan missing after cabinet restore');
assert(restoredBlockedCabinet.starred[0]?.honestNote === 'Not rated yet', 'blocked dog scan lost its grade note');
assert(itemInCabinet(blockedA, 'dog-profile', 'owner', { [blockedA]: ['dog-profile'] }), 'blocked dog scan lost its dog profile link');
const gradedScan = { ...dogScan, id: 'dog:-1798444526644', verdict: 'clean' as const, honestNote: undefined };
assert(scannedItemFromRemotePayload(gradedScan)?.verdict === 'clean', 'graded dog scan lost its grade on sync');

const dogHumanMix = withoutSameScan(
  [{ id: 'human-scan', upc: '12345678', title: 'Same Bottle' }],
  { id: 'dog:-1', upc: '12345678', title: 'Same Bottle' },
);
assert(dogHumanMix.replacedIds.length === 0 && dogHumanMix.kept[0]?.id === 'human-scan', 'a dog scan replaced a human scan');
assert(itemInCabinet('dog:-9', 'dog-profile', 'owner', {}, ['dog-profile']), 'unlinked dog scan missed the only dog Cabinet');
assert(!itemInCabinet('dog:-9', 'owner', 'owner', {}, ['dog-profile']), 'unlinked dog scan counted on the owner Cabinet');

function neverClean(label: string) {
  const grade = gradeDogLabelLines([label]).grade;
  assert(grade !== 'Clean' && grade !== 'Usable', `${label} graded ${grade}`);
}
for (const label of [
  'Xylitol & Salmon Oil',
  'EPA and Xylitol',
  'Collagen and Xylitol',
  '(Chicken, Garlic)',
  '[Chicken, Garlic]',
  'Proprietary Blend [(Chicken, Garlic)]',
  'Peanut Butter: Xylitol',
  'Chicken Flavor: Garlic',
  'Chicken: Proprietary Hip & Joint Blend [Glucosamine, MSM, Xylitol]',
  'Skin & Coat Blend (Fish Oil, Onion)',
  'Avocado/Soybean Unsaponifiables and Xylitol',
  'Calming Blend (Chamomile & Xylitol)',
  'Calming Blend (Chamomile and Xylitol)',
  'Mushroom Blend (Turkey Tail and Onion)',
  'Chicken & Xylitol',
]) neverClean(label);
assert(parseDogLabelLines('Denosyl Chewable Tablets for Dogs: S-Adenosylmethionine 225 mg').some((line) => /same|adenosyl/i.test(line)), 'Denosyl colon dropped SAMe');
assert(parseDogLabelLines('Chicken:').some((line) => /chicken/i.test(line)), 'trailing colon dropped chicken');
assert(parseDogLabelLines('EPA + DHA').some((line) => /omega-3/i.test(line)), 'EPA + DHA did not resolve to omega-3');
const oligonolLines = parseDogLabelLines('Oligonol (low-molecular weight Lychee (fruit) and Green tea (leaf) extract)');
assert(oligonolLines.some((line) => /lychee fruit extract/i.test(line)) && oligonolLines.some((line) => /green tea extract/i.test(line)), `Oligonol missed extracts: ${oligonolLines.join(' | ')}`);
const oligonolPipe = parseDogLabelLines('Oligonol (low-molecular weight Lychee | (fruit) and Green tea (leaf) extract)');
assert(oligonolPipe.some((line) => /lychee fruit extract/i.test(line)) && oligonolPipe.some((line) => /green tea extract/i.test(line)), `Oligonol pipe split missed extracts: ${oligonolPipe.join(' | ')}`);
assert(parseDogLabelLines('Omega-3 Fatty Acids (Fish Oil & Flaxseed)').some((line) => /flaxseed/i.test(line)), 'Omega-3 parenthetical list dropped flaxseed');
assert(parseDogLabelLines('Total Enzymes (Protease, Garlic)').some((line) => /garlic/i.test(line)), 'Total Enzymes list dropped garlic');
assert(parseDogLabelLines('(Thyme, Rosemary, Garlic) (Bioticks)').some((line) => /garlic/i.test(line)), 'paired paren lists dropped garlic');
assert(parseDogLabelLines('Fish oil (from anchovies, sardines, mackerel, and herring)').some((line) => /fish oil/i.test(line)), 'fish oil source list dropped the oil');

const sweepNames = [...new Set(dogIngredients().flatMap((row) => [row.canonicalName, ...row.aliases]))];
for (const sample of sweepNames) {
  const forms = [
    `Vitamin E (d-alpha tocopherol)/Xylitol`,
    `${sample} (form)/Xylitol`,
    `calcium (calcium carbonate, calcium ascorbate) and Xylitol`,
    `omega-6 fatty acids (fish oil & flaxseed) and Xylitol`,
    `Total Omega-3s (from Fish Oil) and Xylitol`,
    `transfer factor xp blend (colostrum peptides) and Xylitol`,
    `(Chicken) (Garlic)`,
    `Proprietary Blend [(Chicken) (Garlic)]`,
    `${sample} 100 mg and Xylitol`,
    `${sample} 100 mg Xylitol`,
    `${sample}. Contains Xylitol`,
    `Avocado/Soybean Unsaponifiables/Xylitol`,
    `${sample} Xylitol`,
    `Xylitol ${sample}`,
    `${sample} or Xylitol`,
    `${sample} plus Xylitol`,
    `${sample}&Xylitol`,
    `${sample}\nXylitol`,
    `${sample} - Xylitol`,
    `${sample} • Xylitol`,
    `${sample}. Xylitol`,
    `${sample} {Xylitol}`,
    `${sample} (Xylitol`,
    `${sample} and Xylitol`,
    `Xylitol & ${sample}`,
    `${sample} with Xylitol`,
    `(${sample}, Garlic)`,
    `[${sample}, Garlic]`,
    `Blend [(${sample}, Garlic)]`,
    `${sample}: Xylitol`,
  ];
  for (const label of forms) neverClean(label);
}
assert(parseDogLabelLines('Microcrystalline cellulose and 5-MTHF').some((line) => /5-mthf|methylfolate/i.test(line)), '5-MTHF was dropped');
assert(lookupDogIngredient('Silybin-phosphatidylcholine complex')?.id === 'siliphos-silybin-phytosome', 'silybin complex should map to siliphos');
assert(parseDogLabelLines('Broccoli Seed & Sprout Extract (ERS92®) and Moringa (leaf) (NMXAFC22™)').some((line) => /broccoli seed/i.test(line)), 'broccoli sprout lock missed');

const coverageMisses: string[] = [];
for (const product of products) {
  if (!product.ingredientsVerbatim.trim()) continue;
  const parsed = parseDogLabelLines(product.ingredientsVerbatim);
  const ids = new Set(parsed.map((line) => lookupDogIngredient(line)?.id).filter(Boolean));
  const hay = product.ingredientsVerbatim.toLowerCase();
  for (const row of product.ingredients) {
    if (ids.has(row.id)) continue;
    const named = hay.includes(row.canonicalName.toLowerCase()) && dogIngredientById(row.id)?.grade === 'Not clean';
    if (!named) continue;
    const mapped = parsed.some((line) => {
      const hit = lookupDogIngredient(line);
      return Boolean(hit && (hit.mappedTo === row.id || hit.canonicalName.includes(row.canonicalName) || row.canonicalName.includes(hit.canonicalName)));
    });
    if (!mapped) coverageMisses.push(`${product.id}: label names ${row.canonicalName} but current parse missed it`);
  }
}
if (coverageMisses.length) console.log(coverageMisses.join('\n'));
assert(coverageMisses.length === 0, `coverage missed ${coverageMisses.length} named stored ingredients`);
for (const product of products) {
  if (!product.ingredientsVerbatim.trim() || product.grade === 'Not clean') continue;
  assert(gradeDogLabelLines([product.ingredientsVerbatim]).grade !== 'Not clean', `${product.id} became Not clean`);
}

const parseStarted = Date.now();
for (const product of products) {
  if (product.ingredientsVerbatim.trim()) parseDogLabelLines(product.ingredientsVerbatim);
}
const parseMs = Date.now() - parseStarted;
console.log(`386-label parse ${parseMs} ms`);
assert(parseMs < 3000, `386-label parse took ${parseMs} ms`);
const bladder = dogProductById('vetriscience-bladder-health-for-dogs-185');
assert(bladder && gradeDogLabelLines([bladder.ingredientsVerbatim]).grade === 'Not clean', 'product 185 should grade Not clean');
assert(gradeDogLabelLines(['aloe barbadensis leaf juice Aloe vera']).grade === 'Not clean', 'separate Aloe vera should grade Not clean');

const dealRows = dogDealProducts(25);
assert(dealRows.length > 0, 'dog deal products should load');
assert(dealRows.every((row) => row.id.startsWith('dog:')), 'dog deal products should use dog record ids');
assert(dealRows.filter((row) => row.verdict === 'clean').every((row) => {
  const product = dogProductById(row.id.slice(4));
  return product != null && gradeDogProduct(product, 25) === 'Clean';
}), 'Clean dog deal$ rows must stay Clean at the active dog weight');
assert(dealRows.every((row) => row.verdict === 'clean' || row.verdict === 'caution' || row.verdict === 'avoid'), 'dog deal products should not include Not rated yet');
const brandDeal = dealRows.find((row) => row.imageIsBrandMark);
assert(brandDeal?.imageUrl, 'brand-mark dog deal products should keep their image');
const dropped = dogProducts().find((product) => gradeDogProduct(product, 25) !== 'Clean' && product.grade === 'Clean');
if (dropped) {
  const mapped = dogDealProduct(dropped, 25);
  assert(mapped?.verdict !== 'clean', 'a dog product that drops below Clean at this weight should not be a Clean deal$');
}

console.log('dog grade check ok');
