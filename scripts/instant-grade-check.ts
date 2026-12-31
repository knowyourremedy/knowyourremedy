import { execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gradeWithConfirmedCandidate, instantGradeFromLines, normalizeIngredient, unsettledSentence, unknownSentence } from '../lib/scan/gradeRules';
import { instantGradeTitle } from '../lib/scan/labelTitle';
import { laplacianVariance } from '../lib/scan/sharpestFrame';
import { retargetStarredScanIds, withoutSameScan } from '../lib/scan/historyDedupe';
import { buildHistoryList } from '../lib/scan/historyList';
import { compareSearchCards, compareSearchResults, formBucket, groupSearchByBrand, orderBySearchRelevance, searchCardTitle, searchRowLines } from '../lib/scan-preview/searchDisplay';
import { activesStartOpen, cleanPassSummary, defaultOpenInactiveGroups, postScanInactiveBuckets } from '../lib/scan/productResult';
import {
  INSTANT_GRADE_LEGACY_NOTE,
  INSTANT_GRADE_PHOTO_NOTE,
  instantGradePanel,
  instantGradePhotoNote,
  instantGradeRecord,
} from '../lib/scan/instantGradeRecord';
import {
  APOTHECARY_BANDS,
  brandBandColor,
  buildCabinetShelves,
  cabinetDetailLine,
  cabinetJumpBarVisible,
  cabinetShelfRowCount,
  cabinetLabelParts,
  cabinetShelfLabels,
  pelletTubeLabel,
  cabinetTitleFontSize,
  containerShape,
  getBrandLabelColor,
  hydrateStarredScans,
} from '../lib/scan/cabinetShelves';
import type { RatingRecord } from '../lib/ratingRecord';
import { INSTANT_LOCKS, INSTANT_UNMATCHED } from '../lib/scan/instantLockMap';
import { ingredientCountsTowardLimitedStack } from '../lib/scan-preview/limitedStackEligibility';
import { plainIngredientWhy } from '../lib/scan-preview/plainLanguage';
import { ingredientWhy, withPreviewHonestNote } from '../lib/scan-preview/previewClient';
import { COLOR_WHY } from '../lib/scan-preview/t220uLocks';
import { presentRatingRecord } from '../lib/ratings/useRatingCatalog';
import { searchIndexEntryToRecord } from '../lib/search/searchIndex';
import { PUBLISHED_SOURCE_NAMES } from '../lib/scan-preview/consumerWhy';
import type { RiskLevel } from '../lib/ratingRecord';

function show(name: string, lines: string[]) {
  const result = instantGradeFromLines(lines);
  console.log(name, JSON.stringify({
    graded: result.graded,
    verdict: result.verdict,
    retake: result.retake,
    unknown: result.unknown,
    unsettled: result.unsettled,
  }));
  return result;
}

function expectGrade(name: string, verdict: string, tier?: string) {
  const result = show(name, [name]);
  const got = INSTANT_LOCKS[normalizeIngredient(name)];
  if (!result.graded || result.verdict !== verdict || result.retake || result.unknown.length || result.unsettled.length) {
    throw new Error(`${name} expected ${verdict}, got ${JSON.stringify(result)}`);
  }
  if (tier && got !== tier) throw new Error(`${name} tier ${got} expected ${tier}`);
}

expectGrade('carbomer', 'caution', 'moderate');
expectGrade('sodium hydroxide', 'clean', 'cleared');
expectGrade('carmine color', 'caution', 'limited');
expectGrade('polyvinylpyrrolidone', 'caution', 'limited');
expectGrade('brown rice protein', 'caution', 'limited');
for (const spelling of [
  'Beta Carotene (For Color)',
  'beta carotene (for color)',
  'beta-carotene (for color)',
  'Beta-Carotene (color)',
  'beta carotene (color)',
  'beta carotene color',
  'Beta Carotene (coloring)',
  'beta carotene coloring',
  'beta carotene as a color additive',
  'Beta-carotene (colour)',
  'beta carotene for colouring',
]) {
  expectGrade(spelling, 'clean', 'cleared');
}
expectGrade('beta carotene', 'caution', 'limited');
expectGrade('Beta-Carotene', 'caution', 'limited');
const colorStack = show('color-carotene-stack', [
  'natural flavors',
  'brown rice protein',
  'Beta Carotene (For Color)',
]);
if (!colorStack.graded || colorStack.verdict !== 'caution') {
  throw new Error(`color carotene stack ${JSON.stringify(colorStack)}`);
}
for (const colorName of ['Beta Carotene (For Color)', 'Beta-Carotene (color)', 'Beta Carotene (coloring)']) {
  const page = presentRatingRecord({
    id: 'color-carotene-page',
    productName: 'Color Carotene Test',
    brand: 'Test',
    category: 'Vitamins',
    form: 'gummy',
    verdict: 'avoid',
    activeIngredients: [],
    retailers: [],
    honestNote: 'This product is Not Clean because it contains three or more ingredients that are each graded Limited. When three or more Limited ingredients appear together, the product is downgraded to Not Clean.',
    inactiveIngredients: [
      { name: 'natural flavors', riskLevel: 'limited', source: 'Panel; Methodology §5 Limited (test).' },
      { name: 'sucralose', riskLevel: 'limited', source: 'Panel; Methodology §5 Limited (test).' },
      { name: colorName, riskLevel: 'limited', source: 'Panel; Methodology §5 Limited (test).', why: 'Beta-carotene is graded Limited and counts toward a 3+ Limited stack.' },
    ],
  });
  const flag = page.inactiveIngredients.find((item) => item.name === colorName);
  const note = `${page.honestNote ?? ''} ${page.founderHonestNote ?? ''}`;
  if (page.verdict !== 'caution') throw new Error(`${colorName} page verdict ${page.verdict} ${note}`);
  if (!flag || flag.riskLevel !== 'cleared' || flag.why !== COLOR_WHY || flag.stackCountExempt !== true) {
    throw new Error(`${colorName} page flag ${flag?.riskLevel} ${flag?.stackCountExempt} ${flag?.why}`);
  }
  if (ingredientWhy(flag).body !== COLOR_WHY) throw new Error(`${colorName} page why ${ingredientWhy(flag).body}`);
  if (/beta-?carotene/i.test(note)) throw new Error(`${colorName} note counts the color ${note}`);
}
expectGrade('grain alcohol (10%)', 'clean', 'cleared');
expectGrade('Grain alcohol (40-45%)', 'clean', 'cleared');
expectGrade('D-limonene oil', 'clean', 'cleared');
expectGrade('stearic acid', 'clean', 'cleared');
expectGrade('rice bran', 'clean', 'cleared');
expectGrade('talc', 'avoid', 'high');
expectGrade('caramel color', 'avoid', 'high');
expectGrade('caramel liquid', 'avoid', 'high');
expectGrade('Caramel Liquid', 'avoid', 'high');
const caramelLiquidWhy = ingredientWhy({ name: 'Caramel Liquid', riskLevel: 'limited', why: 'Caramel Liquid has its own line in the, old fallback.' });
if (caramelLiquidWhy.body !== 'This is caramel color with no class named. Some types of caramel color can contain 4-methylimidazole, which the International Agency for Research on Cancer (IARC) classifies as possibly carcinogenic to humans.') {
  throw new Error(`caramel liquid why ${caramelLiquidWhy.body}`);
}
if (caramelLiquidWhy.sourceName !== 'International Agency for Research on Cancer (IARC)' || caramelLiquidWhy.sourceHref !== 'https://monographs.iarc.who.int/list-of-classifications') {
  throw new Error(`caramel liquid source ${caramelLiquidWhy.sourceName} ${caramelLiquidWhy.sourceHref}`);
}
const caramelColorWhy = ingredientWhy({ name: 'caramel color', riskLevel: 'high' });
if (caramelColorWhy.body === caramelLiquidWhy.body) throw new Error('caramel color borrowed the caramel liquid sentence');
expectGrade('Caramel (Color)', 'avoid', 'high');
expectGrade('caramel', 'clean', 'cleared');
expectGrade('natural peppermint flavor', 'clean', 'cleared');
expectGrade('spearmint flavor', 'caution', 'moderate');
expectGrade('banana flavor', 'caution', 'moderate');
expectGrade('orange flavor', 'caution', 'moderate');
expectGrade('Natural orange flavor', 'clean', 'cleared');
expectGrade('hydrochloric acid and or sodium hydroxide', 'clean', 'cleared');
expectGrade('sodium hydroxide and or hydrochloric acid', 'clean', 'cleared');
expectGrade('spirulina for color', 'caution', 'limited');
expectGrade('methacrylic acid and ethyl acrylate copolymer dispersion', 'caution', 'moderate');
expectGrade('natural caramel color', 'avoid', 'high');
expectGrade('natural flavor', 'caution', 'limited');
for (const id of ['plant-people-wonder-day', 'plant-people-wonder-greens', 'plant-people-wonder-greens-kids']) {
  const flavor = id === 'plant-people-wonder-day' ? 'Organic raspberry flavor' : 'Organic apple flavor';
  const shown = presentRatingRecord({
    id,
    productName: id,
    brand: 'Plant People',
    category: 'Vitamins',
    form: 'gummy',
    verdict: 'caution',
    honestNote: '',
    retailers: [],
    activeIngredients: [],
    inactiveIngredients: [
      { name: 'Maltitol', riskLevel: 'limited', source: 'Panel' },
      { name: 'Isomalt', riskLevel: 'limited', source: 'Panel' },
      { name: flavor, riskLevel: 'limited', source: 'Panel' },
      { name: 'Water', riskLevel: 'cleared', source: 'Panel' },
    ],
  });
  const flavorFlag = shown.inactiveIngredients.find((item) => item.name === flavor);
  if (shown.verdict !== 'caution' || flavorFlag?.riskLevel !== 'cleared') {
    throw new Error(`${id} page ${shown.verdict} ${flavorFlag?.riskLevel}`);
  }
}
for (const sample of [
  { id: 'barleans-b417-joint-remedy-30-softgel-s', name: 'Caramel color' },
  { id: 'barleans-b418-cbd-more-25-mg-30-softgel-s', name: 'Caramel color' },
  { id: 'renew-life-b444-critical-omega-120', name: 'Caramel (color)' },
]) {
  const shown = presentRatingRecord({
    id: sample.id,
    productName: sample.id,
    brand: sample.id.startsWith('barleans') ? "Barlean's" : 'Renew Life',
    category: 'Vitamins',
    form: 'softgel',
    verdict: 'avoid',
    retailers: [],
    activeIngredients: [],
    inactiveIngredients: [
      { name: sample.name, riskLevel: 'high', source: 'Panel' },
      { name: 'Gelatin', riskLevel: 'cleared', source: 'Panel' },
    ],
  });
  const caramel = shown.inactiveIngredients.find((item) => item.name === sample.name);
  if (shown.verdict !== 'avoid' || caramel?.riskLevel !== 'high') {
    throw new Error(`${sample.id} caramel ${shown.verdict} ${caramel?.riskLevel}`);
  }
}
expectGrade('titanium dioxide', 'avoid', 'high');
expectGrade('sugar', 'clean', 'cleared');
expectGrade('natural flavors', 'caution', 'limited');
expectGrade('flavor', 'caution', 'limited');
expectGrade('flavors', 'caution', 'limited');
expectGrade('cassava syrup', 'caution', 'limited');
expectGrade('coconut glycerin', 'caution', 'limited');
expectGrade('cassava starch', 'caution', 'limited');
expectGrade('vegetable waxes', 'caution', 'limited');
expectGrade('celtic sea salt', 'clean', 'cleared');
expectGrade('vanilla powder', 'clean', 'cleared');
expectGrade('lychee flavor', 'clean', 'cleared');
expectGrade('residual alcohol from extraction', 'caution', 'limited');
expectGrade('ethyl alcohol USP', 'clean', 'cleared');
expectGrade('soy lecithin and/or sunflower lecithin', 'caution', 'moderate');
expectGrade('Marine gelatin capsule', 'clean', 'cleared');
expectGrade('beet root juice (color)', 'clean', 'cleared');
expectGrade('fruit & vegetable juice (color)', 'clean', 'cleared');
expectGrade('Non-GMO Vegan Capsule', 'clean', 'cleared');
expectGrade('Non-GMO Vegetarian capsule', 'clean', 'cleared');
expectGrade('Organic Vegetarian Capsule', 'clean', 'cleared');
expectGrade('Organic Cassava Syrup', 'caution', 'limited');
expectGrade('Organic Coconut Glycerin', 'caution', 'limited');
expectGrade('Organic Coconut Nectar', 'caution', 'limited');
if (INSTANT_LOCKS['creatine monohydrate'] || INSTANT_LOCKS['soybean oil'] || INSTANT_LOCKS['sunflower oil']) {
  throw new Error('an active or single-form oil was added to inactive grading');
}

if (INSTANT_LOCKS['magnesium oxide'] || INSTANT_LOCKS['caramel colour']) {
  throw new Error('active-only magnesium oxide or caramel colour is in the inactive map');
}
const oxide = show('magnesium oxide', ['magnesium oxide']);
if (!oxide.graded || oxide.verdict !== 'caution' || oxide.flags[0]?.riskLevel !== 'moderate') {
  throw new Error(`magnesium oxide ${JSON.stringify(oxide)}`);
}
if (!unsettledSentence('magnesium oxide').startsWith('This ingredient doesn’t have a settled grade yet:')) {
  throw new Error('settled sentence');
}

for (const name of ['sorbitol', 'sodium benzoate', 'mannitol']) {
  const generic = ingredientCountsTowardLimitedStack({
    name,
    riskLevel: 'limited',
    stackCountExempt: false,
    source: 'Methodology §5 Limited (instant grade lock map)',
  });
  if (generic) throw new Error(`${name} generic source counted`);
}
expectGrade('sucrose', 'clean', 'cleared');
const sucroseStack = show('sucrose-stack', ['sucrose', 'sorbitol', 'sodium benzoate']);
if (!sucroseStack.graded || sucroseStack.verdict !== 'caution') {
  throw new Error(`sucrose stack ${JSON.stringify(sucroseStack)}`);
}
for (const name of ['tapioca syrup', 'crospovidone', 'lactic acid', 'cane sugar', 'cellulose coating', 'oat fiber', 'organic sugar', 'croscarmellose', 'ethylcellulose', 'tapioca fiber', 'fumaric acid']) {
  expectGrade(name, 'clean', 'cleared');
  const stacked = show(`${name}-stack`, [name, 'sorbitol', 'sodium benzoate']);
  if (!stacked.graded || stacked.verdict !== 'caution') {
    throw new Error(`${name} stack ${JSON.stringify(stacked)}`);
  }
}
expectGrade('stevia rebaudiana leaf extract', 'caution', 'moderate');
const orajelStack = show('orajel-stevia', ['sorbitol', 'stevia rebaudiana leaf extract', 'natural flavor']);
if (!orajelStack.graded || orajelStack.verdict !== 'caution') {
  throw new Error(`orajel stevia stack ${JSON.stringify(orajelStack)}`);
}
expectGrade('xylitol', 'caution', 'limited');
const xylitolStack = show('xylitol-stack', ['xylitol', 'sorbitol', 'sodium benzoate']);
if (!xylitolStack.graded || xylitolStack.verdict !== 'avoid' || xylitolStack.flags[0]?.stackCountExempt) {
  throw new Error(`xylitol stacked ${JSON.stringify(xylitolStack)}`);
}
for (const usable of ['potassium sorbate', 'pea starch']) {
  expectGrade(usable, 'caution', 'moderate');
  const stacked = show(`${usable}-stack`, [usable, usable, usable]);
  if (!stacked.graded || stacked.verdict !== 'caution' || stacked.flags.some((flag) => !flag.stackCountExempt)) {
    throw new Error(`${usable} stack ${JSON.stringify(stacked)}`);
  }
}
for (const counted of ['stevia leaf extract', 'sorbic acid']) {
  const stacked = show(`${counted}-stack`, [counted, 'sorbitol', 'sodium benzoate']);
  if (!stacked.graded || stacked.verdict !== 'avoid') {
    throw new Error(`${counted} did not stack ${JSON.stringify(stacked)}`);
  }
}
expectGrade('coconut oil', 'clean', 'cleared');
const namedLemon = instantGradeFromLines(['Natural Lemon Flavor', 'Glycerin']);
if (!namedLemon.graded || namedLemon.verdict !== 'clean') {
  throw new Error(`named lemon flavor ${JSON.stringify(namedLemon)}`);
}
if (namedLemon.flags.some((flag) => flag.riskLevel !== 'cleared')) {
  throw new Error(`named lemon flavor flags ${JSON.stringify(namedLemon.flags)}`);
}
const namedWithCarrier = instantGradeFromLines(['Natural Lemon Flavor', 'Maltodextrin']);
const lemonFlag = namedWithCarrier.flags.find((flag) => /lemon/i.test(flag.name));
const maltFlag = namedWithCarrier.flags.find((flag) => /maltodextrin/i.test(flag.name));
if (!namedWithCarrier.graded || namedWithCarrier.verdict !== 'caution' || lemonFlag?.riskLevel !== 'cleared' || maltFlag?.riskLevel !== 'limited') {
  throw new Error(`named lemon plus maltodextrin ${JSON.stringify(namedWithCarrier.flags)} ${namedWithCarrier.verdict}`);
}
const namedParen = instantGradeFromLines(['Natural Lemon Flavor (maltodextrin)']);
const parenFlavor = namedParen.flags.find((flag) => /lemon/i.test(flag.name));
const parenCarrier = namedParen.flags.find((flag) => /maltodextrin/i.test(flag.name));
if (!namedParen.graded || namedParen.verdict !== 'caution' || parenFlavor?.riskLevel !== 'cleared' || parenCarrier?.riskLevel !== 'limited') {
  throw new Error(`named lemon paren ${JSON.stringify(namedParen.flags)} ${namedParen.verdict}`);
}
expectGrade('Natural Mixed Berry Flavor', 'clean', 'cleared');
const safflowerSoftgel = instantGradeFromLines(['organic safflower oil'], [], 'softgel');
const safflowerPlain = instantGradeFromLines(['organic safflower oil']);
if (safflowerSoftgel.verdict !== safflowerPlain.verdict || safflowerSoftgel.flags[0]?.riskLevel !== safflowerPlain.flags[0]?.riskLevel) {
  throw new Error(`form changed safflower ${JSON.stringify(safflowerSoftgel)}`);
}
const sunflowerSoftgel = instantGradeFromLines(['sunflower oil'], [], 'softgel');
if (!sunflowerSoftgel.graded || sunflowerSoftgel.verdict !== 'caution' || sunflowerSoftgel.flags[0]?.riskLevel !== 'moderate') {
  throw new Error(`sunflower softgel ${JSON.stringify(sunflowerSoftgel)}`);
}
const sunflowerBare = instantGradeFromLines(['sunflower oil']);
if (sunflowerBare.graded) throw new Error(`blank form graded sunflower oil ${JSON.stringify(sunflowerBare)}`);
const sunflowerGummy = instantGradeFromLines(['sunflower oil'], [], 'gummy');
if (!sunflowerGummy.graded || sunflowerGummy.verdict !== 'avoid' || sunflowerGummy.flags[0]?.riskLevel !== 'high') {
  throw new Error(`sunflower gummy ${JSON.stringify(sunflowerGummy)}`);
}
function expectForm(name: string, form: string | undefined, verdict: string | null, tier?: string) {
  const result = instantGradeFromLines([name], [], form);
  const flag = result.flags[0];
  if (verdict == null) {
    if (result.graded) throw new Error(`${name} ${form ?? 'blank'} graded ${JSON.stringify(result)}`);
    return;
  }
  if (!result.graded || result.verdict !== verdict || flag?.riskLevel !== tier) {
    throw new Error(`${name} ${form ?? 'blank'} ${JSON.stringify(result)}`);
  }
  if (tier === 'moderate' && !flag?.stackCountExempt) throw new Error(`${name} ${form} counted`);
  if (tier === 'limited' && flag?.stackCountExempt) throw new Error(`${name} ${form} did not count`);
  if (tier === 'cleared' && !flag?.stackCountExempt) throw new Error(`${name} ${form} counted`);
}
for (const oil of ['flaxseed oil', 'organic flaxseed oil', 'linseed oil', 'flax seed oil', 'cold pressed organic flaxseed oil']) {
  expectForm(oil, 'softgel', 'caution', 'moderate');
  expectForm(oil, 'capsule', 'caution', 'moderate');
  expectForm(oil, 'liquid', 'caution', 'moderate');
  expectForm(oil, 'liquids', 'caution', 'moderate');
  expectForm(oil, 'powder', 'caution', 'moderate');
  expectForm(oil, 'topical spray', 'caution', 'moderate');
  expectForm(oil, 'gummy', 'avoid', 'high');
  expectForm(oil, 'cream', 'clean', 'cleared');
}
expectForm('flaxseed oil', undefined, null);
expectForm('linseed oil', 'mystery', null);
const flaxSprayClean = instantGradeFromLines(['linseed oil', 'glycerin'], [], 'spray');
if (!flaxSprayClean.graded || flaxSprayClean.verdict !== 'caution') {
  throw new Error(`flax spray product ${JSON.stringify(flaxSprayClean)}`);
}
const flaxSprayAvoid = instantGradeFromLines(['linseed oil', 'titanium dioxide'], [], 'topical spray');
if (!flaxSprayAvoid.graded || flaxSprayAvoid.verdict !== 'avoid') {
  throw new Error(`flax spray with avoid ${JSON.stringify(flaxSprayAvoid)}`);
}
const flaxSprayStack = instantGradeFromLines(['linseed oil', 'sorbitol', 'sodium benzoate', 'flavor'], [], 'spray');
if (!flaxSprayStack.graded || flaxSprayStack.verdict !== 'avoid') {
  throw new Error(`flax spray stack ${JSON.stringify(flaxSprayStack)}`);
}
for (const oil of ['sunflower oil', 'canola oil', 'palm oil', 'soybean oil', 'corn oil', 'sesame oil']) {
  expectForm(oil, 'drops', 'caution', 'moderate');
  expectForm(oil, 'liquid', 'avoid', 'high');
  expectForm(oil, 'liquid gel', 'caution', 'moderate');
  expectForm(oil, undefined, null);
}
expectForm('sunflower oil', 'cough drops', 'avoid', 'high');
expectForm('sunflower oil', 'powder', 'clean', 'cleared');
expectForm('organic sunflower oil', 'powders', 'clean', 'cleared');
expectForm('palm oil', 'powder', null);
expectForm('corn oil', 'powder', null);
expectForm('corn oil', 'wafer', 'clean', 'cleared');
expectForm('corn oil', 'wafers', 'clean', 'cleared');
expectForm('sunflower oil', 'wafer', null);
expectForm('sunflower oil', 'spray', null);
expectForm('evening primrose oil', 'liquid', 'clean', 'cleared');
expectForm('pumpkin seed oil', 'liquid', 'clean', 'cleared');
expectForm('safflower oil', 'softgel', 'caution', 'moderate');
expectForm('safflower oil', 'cream', 'clean', 'cleared');
expectForm('safflower oil', 'ointment', 'clean', 'cleared');
expectForm('organic safflower oil', 'softgel', 'caution', 'moderate');
expectGrade('safflower oil as softgel fill', 'caution', 'moderate');
expectGrade('safflower oil softgel fill', 'caution', 'moderate');
expectGrade('flax seed oil as fill oi', 'caution', 'moderate');
const magOx = instantGradeFromLines(['magnesium oxide'], [], 'capsule');
if (!magOx.graded || magOx.verdict !== 'caution' || magOx.flags[0]?.riskLevel !== 'moderate') {
  throw new Error(`magnesium oxide ${JSON.stringify(magOx)}`);
}
const sorbitolPair = instantGradeFromLines(['Sorbitol', 'Sorbitan']);
if (sorbitolPair.flags.length !== 2 || sorbitolPair.flags.some((flag) => normalizeIngredient(flag.name) === 'sorbitol sorbitan')) {
  throw new Error(`sorbitol joined ${sorbitolPair.flags.map((flag) => flag.name).join('|')}`);
}
const paraffinPair = instantGradeFromLines(['Paraffin', 'Petrolatum']);
if (paraffinPair.flags.length !== 2 || paraffinPair.flags.some((flag) => normalizeIngredient(flag.name) === 'paraffin petrolatum')) {
  throw new Error(`paraffin joined ${paraffinPair.flags.map((flag) => flag.name).join('|')}`);
}
const sorbitolSolution = instantGradeFromLines(['sorbitol sorbitan solution']);
if (sorbitolSolution.flags.length !== 1 || normalizeIngredient(sorbitolSolution.flags[0]?.name ?? '') !== 'sorbitol sorbitan solution') {
  throw new Error(`sorbitol solution split ${sorbitolSolution.flags.map((flag) => flag.name).join('|')}`);
}
const coconutGummy = instantGradeFromLines(['coconut oil'], [], 'gummy');
if (!coconutGummy.graded || coconutGummy.verdict !== 'clean' || coconutGummy.flags[0]?.riskLevel !== 'cleared') {
  throw new Error(`gummy form changed coconut oil ${JSON.stringify(coconutGummy)}`);
}
const twoLimited = show('two-counted-limited', ['sorbitol', 'sodium benzoate']);
if (!twoLimited.graded || twoLimited.verdict !== 'caution') {
  throw new Error(`two counted limited ${JSON.stringify(twoLimited)}`);
}
const flavorStack = show('sorbitol-benzoate-flavor', ['sorbitol', 'sodium benzoate', 'flavor']);
if (!flavorStack.graded || flavorStack.verdict !== 'avoid') {
  throw new Error(`sorbitol stack ${JSON.stringify(flavorStack)}`);
}
const zyrtecStyle = show('zyrtec-style-syrup', ['flavors', 'sorbitol', 'sodium benzoate']);
if (!zyrtecStyle.graded || zyrtecStyle.verdict !== 'avoid') {
  throw new Error(`zyrtec-style syrup ${JSON.stringify(zyrtecStyle)}`);
}
const spirulinaStack = show('blue-spirulina-stack', ['blue spirulina (for color)', 'natural flavors', 'sucralose']);
if (!spirulinaStack.graded || spirulinaStack.verdict !== 'avoid') {
  throw new Error(`blue spirulina stack ${JSON.stringify(spirulinaStack)}`);
}
const moreCounted = show('more-counted-limited', ['maltitol', 'sorbitol solution', 'sorbitol sorbitan solution']);
if (!moreCounted.graded || moreCounted.verdict !== 'avoid') {
  throw new Error(`maltitol stack ${JSON.stringify(moreCounted)}`);
}

const nine = show('major-nine', [
  'carnauba wax',
  'corn starch',
  'croscarmellose sodium',
  'hypromellose',
  'polyethylene glycol',
  'povidone',
  'pregelatinized starch',
  'sodium starch glycolate',
  'stearic acid',
]);
if (!nine.graded || nine.verdict !== 'caution') throw new Error(`major nine ${JSON.stringify(nine)}`);

const fragment = show('starch glycolate', ['starch glycolate']);
if (fragment.graded || !fragment.retake) throw new Error('fragment');
const dust = show('xylophone dust', ['xylophone dust']);
if (dust.graded || dust.unknown.join(' ') !== 'xylophone dust') throw new Error('dust');
if (!unknownSentence('xylophone dust').startsWith('This ingredient isn’t in our database yet:')) throw new Error('unknown sentence');
if (INSTANT_LOCKS['carnauba wax'] !== 'cleared' || INSTANT_LOCKS['carnuaba wax'] !== 'cleared') {
  throw new Error('carnauba wax locks are no longer the same cleared tier');
}
const sameTier = show('carnuba-wax', ['carnuba wax']);
if (!sameTier.graded || sameTier.verdict !== 'clean' || sameTier.retake) {
  throw new Error(`carnuba wax ${JSON.stringify(sameTier)}`);
}
const acetaminophen = show('major-acetaminophen-carnuba', [
  'carnuba wax',
  'corn starch',
  'croscarmellose sodium',
  'hypromellose',
  'polyethylene glycol',
  'povidone',
  'pregelatinized starch',
  'sodium starch glycolate',
  'stearic acid',
]);
if (!acetaminophen.graded || acetaminophen.verdict !== 'caution' || acetaminophen.retake || acetaminophen.confirmCandidate) {
  throw new Error(`major acetaminophen ${JSON.stringify(acetaminophen)}`);
}
const canaubaPanel = show('major-acetaminophen-canauba', [
  'Canauba wax',
  'corn starch',
  'croscarmellose sodium',
  'hypromellose',
  'polyethylene glycol',
  'povidone',
  'pregelatinized starch',
  'sodium starch glycolate',
  'stearic acid',
]);
if (!canaubaPanel.graded || canaubaPanel.verdict !== 'caution' || canaubaPanel.retake || canaubaPanel.confirmCandidate) {
  throw new Error(`canauba panel ${JSON.stringify(canaubaPanel)}`);
}
const cajeput = INSTANT_LOCKS['cajeput oil'];
const cajuput = INSTANT_LOCKS['cajuput oil'];
if (!cajeput || !cajuput) throw new Error('cajaput neighbors missing from the lock map');
const mixedTier = show('mixed-tier-close', ['cajaput oil']);
if (cajeput !== cajuput) {
  if (mixedTier.graded || !mixedTier.retake || mixedTier.confirmCandidate) {
    throw new Error(`mixed tier close ${JSON.stringify(mixedTier)}`);
  }
} else if (!mixedTier.graded || mixedTier.retake) {
  throw new Error(`same tier close ${JSON.stringify(mixedTier)}`);
}
const cherry = show('cherry-prefix', ['Natural Cherry Flavo']);
if (cherry.graded || !cherry.retake || !cherry.confirmCandidate || cherry.confirmCandidate.candidate !== 'Natural Cherry Flavor' || cherry.confirmCandidate.tier !== 'cleared') {
  throw new Error(`cherry prefix ${JSON.stringify(cherry)}`);
}
const cherryConfirmed = gradeWithConfirmedCandidate(['Natural Cherry Flavo'], [], cherry.confirmCandidate);
if (!cherryConfirmed.graded || cherryConfirmed.verdict !== 'clean' || cherryConfirmed.retake || cherryConfirmed.confirmCandidate) {
  throw new Error(`cherry confirmed ${JSON.stringify(cherryConfirmed)}`);
}
const unclearCherry = instantGradeFromLines(['corn starch'], ['natural cherry flavor']);
if (!unclearCherry.confirmCandidate || unclearCherry.confirmCandidate.candidate !== 'Natural Cherry Flavor' || unclearCherry.unknown.length || unclearCherry.unsettled.length) {
  throw new Error(`unclear cherry ${JSON.stringify(unclearCherry)}`);
}
const unclearConfirmed = gradeWithConfirmedCandidate(['corn starch'], ['natural cherry flavor'], unclearCherry.confirmCandidate);
if (!unclearConfirmed.graded || unclearConfirmed.verdict !== 'clean' || unclearConfirmed.confirmCandidate) {
  throw new Error(`unclear confirmed ${JSON.stringify(unclearConfirmed)}`);
}
const manyFailures = instantGradeFromLines(['Natural Cherry Flavo', 'starch glycolate']);
if (manyFailures.confirmCandidate || !manyFailures.retake) throw new Error(`many failures ${JSON.stringify(manyFailures)}`);
if (fragment.confirmCandidate) throw new Error(`fragment offered a confirm ${JSON.stringify(fragment)}`);
if (dust.confirmCandidate) throw new Error('unknown offered a confirm');
const avoided = instantGradeFromLines(['talc', 'Natural Cherry Flavo']);
if (!avoided.graded || avoided.verdict !== 'avoid' || avoided.confirmCandidate) {
  throw new Error(`high avoid confirm ${JSON.stringify(avoided)}`);
}
const one = show('one-candidate', ['Canauba wax']);
if (!one.graded || one.verdict !== 'clean') throw new Error('one candidate');

const titled = instantGradeTitle({
  brand: 'Major',
  productName: 'Extra Strength Acetaminophen',
  actives: ['Acetaminophen 500 mg'],
  form: 'caplet',
  count: '100',
});
if (titled !== 'Major Extra Strength Acetaminophen 500 mg caplet 100') throw new Error(`title ${titled}`);
const repeatedBrand = instantGradeTitle({
  brand: 'Major',
  productName: 'Major Extra Strength Acetaminophen',
  actives: ['Acetaminophen 500 mg'],
});
if (repeatedBrand !== 'Major Extra Strength Acetaminophen 500 mg') throw new Error(`repeated ${repeatedBrand}`);
if (instantGradeTitle({ brand: ' ', productName: '', actives: [] }) !== '') throw new Error('blank title');
function grayPixels(width: number, height: number, fill: (x: number) => number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const tone = fill(x);
      data[offset] = tone;
      data[offset + 1] = tone;
      data[offset + 2] = tone;
      data[offset + 3] = 255;
    }
  }
  return data;
}
const flatScore = laplacianVariance(grayPixels(8, 8, () => 40), 8, 8);
const edgeScore = laplacianVariance(grayPixels(8, 8, (x) => (x < 4 ? 0 : 255)), 8, 8);
if (!(edgeScore > flatScore)) throw new Error(`sharpness flat ${flatScore} edge ${edgeScore}`);

function storedScan(id: string, upc: string, at: string, title?: string) {
  return { id, upc, at, verdict: 'avoid' as const, front: `photo-${id}`, ingredients: '', facts: null, title };
}
let stored = [storedScan('a', '309046720591', '2026-11-30T19:00:00.000Z', 'MAJOR Acetaminophen')];
const replaced: string[] = [];
for (const id of ['b', 'c', 'd', 'e']) {
  const incoming = storedScan(id, '3090-467-20591', `2026-11-30T19:0${id.charCodeAt(0) - 97}:00.000Z`, 'MAJOR Acetaminophen');
  const step = withoutSameScan(stored, incoming);
  replaced.push(...step.replacedIds);
  stored = [incoming, ...step.kept];
}
if (stored.length !== 1 || stored[0].id !== 'e' || !replaced.includes('a')) {
  throw new Error(`upc dedupe ${stored.map((item) => item.id).join(',')} replaced ${replaced.join(',')}`);
}
const stars = retargetStarredScanIds(['a', 'other'], 'a', 'e');
if (stars.includes('a') || !stars.includes('e') || !stars.includes('other')) throw new Error(`stars ${stars.join(',')}`);
const titledScans = withoutSameScan(
  [storedScan('old', '', '2026-11-30T18:00:00.000Z', 'Same Bottle')],
  storedScan('new', '', '2026-11-30T19:00:00.000Z', 'same bottle'),
);
if (!titledScans.replacedIds.includes('old')) throw new Error('title dedupe');
const major = {
  id: 'major-acetaminophen',
  productName: 'Extra Strength Acetaminophen',
  brand: 'Major',
  category: 'Pain & Fever',
  barcode: '309046720591',
  activeIngredients: [],
  inactiveIngredients: [],
  verdict: 'avoid',
  retailers: [],
} as RatingRecord;
const history = buildHistoryList(
  [{ id: 'major-acetaminophen', at: '2026-11-30T18:00:00.000Z' }],
  [storedScan('scan-1', '309046720591', '2026-11-30T20:00:00.000Z', 'MAJOR Acetaminophen')],
  (id) => (id === 'major-acetaminophen' ? major : undefined),
  new Map(),
);
if (history.length !== 1 || history[0].kind !== 'product' || history[0].front !== 'photo-scan-1') {
  throw new Error(`history rows ${JSON.stringify(history.map((row) => row.kind))}`);
}
const cleaned = searchCardTitle({
  productName: 'Major Extra Strength Acetaminophen (Acetaminophen, Caffeine) 100 ct',
  brand: 'Major',
});
if (cleaned !== 'Extra Strength Acetaminophen') throw new Error(`search title ${cleaned}`);
if (searchCardTitle({ productName: 'Major', brand: 'Major' }) !== 'Major') throw new Error('search title fallback');
const capletRow = searchRowLines({ brand: 'A+Health', productName: 'A+Health Allergy Relief Caplets', form: 'caplet' });
if (/caplets\s·\s*caplets/i.test(`${capletRow.title} · ${capletRow.detail}`)) throw new Error(`caplet row ${capletRow.title} / ${capletRow.detail}`);
const chewRow = searchRowLines({ brand: 'Pepto', productName: 'Pepto Chewable Tablets', form: 'gummy' });
if (/gummies/i.test(chewRow.detail)) throw new Error(`chew row ${chewRow.detail}`);
const liquidRow = searchRowLines({ brand: 'Vicks', productName: 'Vicks NyQuil Liquid', form: 'liquid' });
if (/liquid\s·\s*liquid/i.test(`${liquidRow.title} · ${liquidRow.detail}`)) throw new Error(`liquid row ${liquidRow.title} / ${liquidRow.detail}`);
const allergySoftgels = searchCardTitle({
  brand: 'A+Health',
  productName: 'A+Health Allergy Relief Cetirizine HCl 10 mg Dye-Free, 65 Softgels',
  form: 'softgel',
});
if (!allergySoftgels.includes('Allergy Relief') || /[,.\-–—/·(]$/.test(allergySoftgels)) {
  throw new Error(`allergy softgels ${allergySoftgels}`);
}
const allergyTablets = searchCardTitle({
  brand: 'A+Health',
  productName: 'A+Health Allergy Relief Cetirizine HCl 10 mg, 400 Tablets',
  form: 'film-coated tablet',
});
if (!allergyTablets.includes('Allergy Relief') || /[,.\-–—/·(]$/.test(allergyTablets)) {
  throw new Error(`allergy tablets ${allergyTablets}`);
}
const wholeFoods = searchCardTitle({
  brand: '365 Whole Foods Market',
  productName: '365 Whole Foods Market Cetirizine HCl 10 mg Dye-Free Softgels',
  form: 'softgel',
});
if (wholeFoods.includes('365') || /[,.\-–—/·(]$/.test(wholeFoods) || /softgels?$/i.test(wholeFoods)) {
  throw new Error(`whole foods ${wholeFoods}`);
}
const afrin = searchCardTitle({
  brand: 'Afrin',
  productName: 'Afrin Saline Daily Care Nasal Mist (4.5 oz)',
  form: 'nasal mist',
});
if (afrin === '(4.5 oz)' || !afrin.toLowerCase().includes('saline')) throw new Error(`afrin title ${afrin}`);
const forms: Array<[string, string]> = [
  ['capsule', 'Capsules'],
  ['caplet', 'Caplets'],
  ['tablet', 'Tablets'],
  ['film-coated tablet', 'Tablets'],
  ['softgel', 'Softgels & Gels'],
  ['liquid gel', 'Softgels & Gels'],
  ['liquid', 'Liquid & Drops'],
  ['drops', 'Liquid & Drops'],
  ['gummy', 'Gummies & Chews'],
  ['chewable tablet', 'Gummies & Chews'],
  ['powder', 'Powder'],
  ['pellets', 'Other'],
];
for (const [raw, bucket] of forms) {
  if (formBucket(raw) !== bucket) throw new Error(`${raw} bucket ${formBucket(raw)} expected ${bucket}`);
}

function cabinetRecord(id: string, category: string): RatingRecord {
  return {
    id,
    productName: id,
    brand: 'Tylenol',
    category,
    activeIngredients: [],
    inactiveIngredients: [],
    verdict: 'clean',
    retailers: [],
  };
}
const favoriteOrder = buildCabinetShelves([
  cabinetRecord('allergy-1', 'Allergy'),
  cabinetRecord('pain-1', 'Pain & Fever'),
  cabinetRecord('vitamin-1', 'Vitamins'),
], []);
if (favoriteOrder.map((shelf) => shelf.label).join('|') !== 'Allergies|Pain & Fever|Vitamins') {
  throw new Error(`shelf order ${favoriteOrder.map((shelf) => shelf.label).join('|')}`);
}
const notAlphabetical = buildCabinetShelves([
  cabinetRecord('vitamin-1', 'Vitamins'),
  cabinetRecord('allergy-1', 'Allergy'),
  cabinetRecord('pain-1', 'Pain & Fever'),
], []);
if (notAlphabetical.map((shelf) => shelf.label).join('|') !== 'Vitamins|Allergies|Pain & Fever') {
  throw new Error(`shelf order not saved ${notAlphabetical.map((shelf) => shelf.label).join('|')}`);
}
const allergyShelf = buildCabinetShelves([
  cabinetRecord('a1', 'Allergy'),
  cabinetRecord('p1', 'Pain & Fever'),
  cabinetRecord('a2', 'Allergies'),
], []).find((shelf) => shelf.label === 'Allergies');
const allergyIds = allergyShelf?.items.map((item) => item.kind === 'product' ? item.record.id : item.scan.id) ?? [];
if (allergyIds.join('|') !== 'a1|a2') throw new Error(`allergy saved order ${allergyIds.join('|')}`);
if (cabinetJumpBarVisible(3) || !cabinetJumpBarVisible(4)) throw new Error('jump bar visibility');
const shelfRows = cabinetShelfRowCount([
  { items: [1, 2, 3, 4, 5] },
  { items: [1] },
]);
if (shelfRows !== 3) throw new Error(`shelf rows ${shelfRows}`);
if (cabinetDetailLine({ productName: 'Acetaminophen 500 mg caplets', form: 'caplet' }) !== '500 mg') {
  throw new Error('detail strength');
}
if (cabinetDetailLine({ productName: 'Pepto-Bismol Chewables', form: 'chewable' }) !== 'Chewables') {
  throw new Error('detail form');
}
const aloLabel = cabinetShelfLabels([{
  brand: 'Professional Formulas',
  productName: 'A-L-O Liquid Drops (2 FL. OZ. (59 mL))',
  form: 'drops',
}]);
if (aloLabel[0].brand !== 'Professional Formulas') throw new Error(`alo brand ${aloLabel[0].brand}`);
if (aloLabel[0].subtitle !== 'A-L-O Liquid Drops' || aloLabel[0].subtitle.includes(')')) {
  throw new Error(`alo line ${aloLabel[0].subtitle}`);
}
const codeLabels = cabinetShelfLabels([
  { brand: 'Solgar', productName: 'B-12 1000 mcg', form: 'tablet' },
  { brand: 'Solgar', productName: 'CoQ-10 100 mg', form: 'softgel' },
]);
if (!codeLabels[0].subtitle?.includes('B-12')) throw new Error(`b12 ${codeLabels[0].subtitle}`);
if (!codeLabels[1].subtitle?.includes('CoQ-10')) throw new Error(`coq ${codeLabels[1].subtitle}`);
const starredScan = {
  id: 'scan-allergy',
  upc: '111111111111',
  at: '2026-11-30T20:00:00.000Z',
  verdict: 'clean' as const,
  front: 'thumb',
  ingredients: '',
  facts: null,
  title: 'Zyrtec Allergy',
  identity: { productName: 'Zyrtec Allergy', category: 'Allergy', actives: ['cetirizine'] },
};
const survived = hydrateStarredScans([starredScan], ['scan-allergy'], []);
if (survived.length !== 1 || survived[0].id !== 'scan-allergy') throw new Error('starred scan dropped');
const starredShelf = buildCabinetShelves([], survived);
if (starredShelf.length !== 1 || starredShelf[0].label !== 'Allergies') {
  throw new Error(`starred shelf ${starredShelf.map((shelf) => shelf.label).join('|')}`);
}
const looseScan = { ...starredScan, id: 'scan-loose', identity: undefined, title: 'Mystery bottle' };
const loose = hydrateStarredScans([looseScan], ['scan-loose'], []);
const looseShelf = buildCabinetShelves([], loose);
if (looseShelf.length !== 1 || looseShelf[0].label !== 'My Scans') {
  throw new Error(`loose shelf ${looseShelf.map((shelf) => shelf.label).join('|')}`);
}
const migrated = hydrateStarredScans([], ['scan-allergy'], [starredScan]);
if (migrated.length !== 1) throw new Error('starred scan did not migrate from history');
const shapes: Array<[string, string]> = [
  ['liquid', 'liquid-amber'],
  ['drops', 'dropper'],
  ['nasal spray', 'spray'],
  ['gummy', 'jar'],
  ['powder', 'tub'],
  ['chewable tablet', 'blister'],
  ['capsule', 'bottle'],
  ['tablet', 'bottle'],
  ['caplet', 'bottle'],
  ['softgel', 'bottle'],
  ['liquid gel', 'bottle'],
  ['lozenge', 'blister'],
  ['packet', 'box'],
  ['Afrin Saline Burst Extra Strength Daily Nasal Mist (5 oz)', 'spray'],
  ["Phillips' Original Milk of Magnesia", 'liquid'],
  ["Phillips' Milk of Magnesia Caplets", 'bottle'],
  ['Pepto-Bismol Original Liquid', 'liquid-pink'],
  ['Pepto-Bismol Chewables', 'blister'],
  ['Pepto-Bismol Caplets', 'bottle'],
  ['Elderberry Syrup', 'liquid-amber'],
  ['Vitamin D3 Drops', 'dropper'],
  ['Magnesium Powder', 'tub'],
  ['Hydrocortisone Cream', 'tube'],
  ['365 Loratadine 10 mg Tablets', 'bottle'],
];
const phillips = cabinetLabelParts({
  brand: "Phillips'",
  productName: "Phillips' Original Milk of Magnesia",
  form: 'liquid',
});
if (phillips.title !== 'Milk of Magnesia' || phillips.footer !== 'Liquid' || phillips.title.includes('...')) {
  throw new Error(`phillips label ${phillips.title} / ${phillips.footer}`);
}
const afrinLabel = cabinetLabelParts({
  brand: 'Afrin',
  productName: 'Afrin Saline Burst Extra Strength Daily Nasal Mist (5 oz)',
  form: 'nasal mist',
});
if (afrinLabel.title !== 'Saline Burst' || afrinLabel.footer !== 'Nasal Mist' || afrinLabel.title.includes('...')) {
  throw new Error(`afrin label ${afrinLabel.title} / ${afrinLabel.footer}`);
}
const allergyLabel = cabinetLabelParts({
  brand: 'A+Health',
  productName: 'A+Health Allergy Relief Cetirizine HCl 10 mg Dye-Free, 65 Softgels',
  form: 'softgel',
});
if (allergyLabel.title !== 'Allergy Relief' || allergyLabel.footer !== 'Softgels' || allergyLabel.title.includes('...')) {
  throw new Error(`allergy label ${allergyLabel.title} / ${allergyLabel.footer}`);
}
const loratadine = cabinetLabelParts({
  brand: '365',
  productName: '365 Loratadine 10 mg, 100 Tablets',
  form: 'tablet',
});
if (loratadine.title !== 'Loratadine 10 mg' || loratadine.footer !== 'Tablets' || loratadine.title.includes('...')) {
  throw new Error(`loratadine label ${loratadine.title} / ${loratadine.footer}`);
}
if (cabinetTitleFontSize('Loratadine 10 mg', false) !== '7px') throw new Error('long word font');
if (cabinetTitleFontSize('Allergy Relief', false) !== '8px') throw new Error('short word font');
if (cabinetTitleFontSize('Saline Burst', true) !== '7px') throw new Error('narrow short font');
if (cabinetTitleFontSize('Loratadine', true) !== '6.5px') throw new Error('narrow long font');
const alone = cabinetShelfLabels([{
  brand: 'Afrin',
  productName: 'Afrin Saline Burst Extra Strength Daily Nasal Mist (5 oz)',
  form: 'nasal mist',
}]);
if (alone[0].brand !== 'Afrin' || !/saline/i.test(alone[0].subtitle ?? '')) {
  throw new Error(`single brand ${alone[0].brand} ${alone[0].subtitle}`);
}
const pair = cabinetShelfLabels([
  { brand: 'A+Health', productName: 'A+Health Allergy Relief Cetirizine HCl 10 mg Dye-Free, 65 Softgels', form: 'softgel' },
  { brand: 'A+Health', productName: 'A+Health Allergy Relief Diphenhydramine HCl 25 mg, 100 Tablets', form: 'tablet' },
]);
if (pair[0].brand !== 'A+Health' || pair[0].subtitle !== 'Cetirizine') throw new Error(`cetirizine ${pair[0].subtitle}`);
if (pair[1].brand !== 'A+Health' || pair[1].subtitle !== 'Diphenhydramine') throw new Error(`diphenhydramine ${pair[1].subtitle}`);
const shelfPair = cabinetShelfLabels([
  { brand: 'A+Health', productName: 'A+Health Allergy Relief Cetirizine HCl 10 mg Dye-Free, 65 Softgels', form: 'softgel' },
  { brand: 'A+Health', productName: 'A+Health Allergy Relief Diphenhydramine HCl 25 mg, 600 Tablets', form: 'tablet' },
]);
if (shelfPair[0].subtitle !== 'Cetirizine' || shelfPair[1].subtitle !== 'Diphenhydramine') {
  throw new Error(`shelf pair ${shelfPair.map((item) => item.subtitle).join(' / ')}`);
}
const wholeFoodsTitle = searchCardTitle({
  brand: '365 Whole Foods Market',
  productName: '365 / Whole Foods Market Health Ultra Strength Natural Antacid Peppermint',
  form: 'chewable tablet',
});
if (/^365\b/.test(wholeFoodsTitle) || wholeFoodsTitle.includes('/') || !wholeFoodsTitle.startsWith('Health Ultra Strength')) {
  throw new Error(`whole foods slash ${wholeFoodsTitle}`);
}
const byBrand = compareSearchCards(
  { brand: 'NOW', productName: 'NOW Zinc 50 mg', form: 'tablet' },
  { brand: 'A+Health', productName: 'A+Health Allergy Relief', form: 'tablet' },
);
if (byBrand <= 0) throw new Error('brand sort');
const withinBrand = compareSearchCards(
  { brand: 'A+Health', productName: 'A+Health Allergy Relief Diphenhydramine HCl 25 mg', form: 'tablet' },
  { brand: 'A+Health', productName: 'A+Health Allergy Relief Cetirizine HCl 10 mg', form: 'tablet' },
);
if (withinBrand <= 0) throw new Error('description sort');
if (containerShape({ brand: 'Boiron', productName: 'Boiron Arnica Montana 30C Pellets', form: 'pellets' }) !== 'pellet-tube') {
  throw new Error('boiron pellets');
}
if (containerShape({ brand: 'Vicks', productName: 'Vicks NyQuil Cold & Flu Nighttime Relief Liquid', form: 'liquid' }) !== 'liquid-green') {
  throw new Error('nyquil liquid');
}
if (containerShape({ brand: 'Vicks', productName: 'Vicks DayQuil Cold & Flu Liquid', form: 'liquid' }) !== 'liquid-amber') {
  throw new Error('dayquil liquid');
}
if (containerShape('Pepto-Bismol Chewables') !== 'blister') throw new Error('pepto chewables blister');
if (containerShape('packet') !== 'box') throw new Error('packet stays a box');
if (containerShape({ brand: 'Cymbiotika', productName: 'Golden Mind Vanilla Chai, 30 Pouches', form: 'liquid' }) !== 'pouch') {
  throw new Error('golden mind pouches');
}
if (containerShape({ brand: 'Merrick', productName: 'Merrick Power Bites', form: 'Training treats' }) !== 'pouch') {
  throw new Error('training treats pouch');
}
if (containerShape({ brand: 'Cadet', productName: 'Cadet Beef Sticks Jerky', form: 'jerky' }) !== 'pouch') {
  throw new Error('jerky pouch');
}
if (containerShape({ brand: 'Unknown', productName: 'Front photo item', photoShape: 'pouch' }) !== 'pouch') {
  throw new Error('front photo pouch');
}
if (containerShape({ brand: 'Culturelle', productName: 'Culturelle Kids Packets', form: 'packet' }) !== 'box') {
  throw new Error('packets stay boxes');
}
if (containerShape({ brand: 'Cadet', productName: 'Beef Sticks for Dogs', form: 'Jerky' }) !== 'pouch') {
  throw new Error('dog jerky pouch');
}
if (containerShape({ brand: 'Merrick', productName: 'Power Bites Real Chicken Recipe Dog Treats', form: 'Training treats' }) !== 'pouch') {
  throw new Error('dog training treats pouch');
}
const boironPellets = containerShape({ brand: 'Boiron', productName: 'Boiron Arnica Montana 30C Pellets', form: 'pellets' });
if (boironPellets !== 'pellet-tube') throw new Error(`boiron shape ${boironPellets}`);
const boironFace = pelletTubeLabel({ brand: 'Boiron', productName: 'Boiron Arnica Montana 30C Pellets' });
if (!boironFace || boironFace.eyebrow.toLowerCase() !== 'boiron' || !/arnica/i.test(boironFace.remedy)) {
  throw new Error(`boiron face ${boironFace?.eyebrow} ${boironFace?.remedy}`);
}
const oscillo = pelletTubeLabel({ brand: 'Boiron', productName: 'Boiron Oscillococcinum Pellets' });
if (!oscillo || !/oscillo/i.test(oscillo.remedy)) throw new Error(`oscillo ${oscillo?.remedy}`);
const typedRanks = [
  { brand: '21st Century', productName: '21st Century Peppermint Oil', form: 'softgel' },
  { brand: '365 Whole Foods Market', productName: '365 Peppermint', form: 'tablet' },
  { brand: 'Cymbiotika', productName: 'Cymbiotika Peptide', form: 'capsule' },
  { brand: 'Gas-X', productName: 'Gas-X Peppermint', form: 'chewable' },
  { brand: 'GoodSense', productName: 'GoodSense Peppermint', form: 'tablet' },
  { brand: 'Pepto-Bismol', productName: 'Pepto-Bismol Chewables', form: 'chewable' },
  { brand: 'Pepcid', productName: 'Pepcid AC', form: 'tablet' },
  { brand: 'Pedialyte', productName: 'Pedialyte Powder', form: 'powder' },
];
const behind = ['365 Whole Foods Market', 'Gas-X', 'GoodSense', '21st Century', 'Cymbiotika'];
for (const query of ['Pe', 'Pep']) {
  const ranked = [...typedRanks].sort((a, b) => compareSearchResults(a, b, query)).map((item) => item.brand);
  for (const brand of ['Pepto-Bismol', 'Pepcid']) {
    const at = ranked.indexOf(brand);
    if (behind.some((other) => ranked.indexOf(other) < at)) throw new Error(`${query} buried ${brand}: ${ranked.join('|')}`);
  }
}
const peRank = [...typedRanks].sort((a, b) => compareSearchResults(a, b, 'Pe')).map((item) => item.brand);
if (peRank.slice(0, 3).join('|') !== 'Pedialyte|Pepcid|Pepto-Bismol') throw new Error(`Pe rank ${peRank.join('|')}`);
const browsed = [...typedRanks].sort((a, b) => compareSearchResults(a, b, '')).map((item) => item.brand);
if (browsed[0] !== '21st Century') throw new Error(`empty search ${browsed.join('|')}`);
const phonePool = [
  { id: 'petites', brand: '21st Century', productName: '21st Century Petites', form: 'tablet' },
  { id: 'peach', brand: '21st Century', productName: '21st Century Peach-Apricot', form: 'gummy' },
  { id: 'mint', brand: '365 Whole Foods Market', productName: '365 Peppermint', form: 'tablet' },
  { id: 'peroxide', brand: 'A+Health', productName: 'A+Health Peroxide', form: 'liquid' },
  { id: 'pedialyte', brand: 'Pedialyte', productName: 'Pedialyte Powder', form: 'powder' },
  { id: 'pepcid', brand: 'Pepcid', productName: 'Pepcid AC', form: 'tablet' },
  { id: 'pepto', brand: 'Pepto-Bismol', productName: 'Pepto-Bismol Chewables', form: 'chewable' },
  ...Array.from({ length: 40 }, (_, index) => ({
    id: `fill-${index}`,
    brand: `Aardvark ${String(index).padStart(2, '0')}`,
    productName: `Aardvark ${index} Peppermint`,
    form: 'tablet',
  })),
];
function cappedBrands(query: string): string[] {
  const q = query.toLowerCase();
  const hits = phonePool.filter((item) => `${item.productName} ${item.brand}`.toLowerCase().includes(q));
  return orderBySearchRelevance(hits, query).slice(0, 35).map((item) => item.brand);
}
for (const query of ['P', 'Pe']) {
  const ranked = cappedBrands(query);
  const lead = ['Pedialyte', 'Pepcid', 'Pepto-Bismol'];
  if (ranked.slice(0, 3).join('|') !== lead.join('|')) throw new Error(`${query} cap ${ranked.slice(0, 8).join('|')}`);
  for (const brand of ['21st Century', '365 Whole Foods Market', 'A+Health']) {
    if (ranked.indexOf(lead[0]) > ranked.indexOf(brand)) throw new Error(`${query} buried ${ranked.slice(0, 6).join('|')}`);
  }
}
const pepRank = cappedBrands('Pep');
for (const brand of ['21st Century', '365 Whole Foods Market', 'A+Health', 'Aardvark 00']) {
  const at = pepRank.indexOf(brand);
  if (at >= 0 && (pepRank.indexOf('Pepcid') > at || pepRank.indexOf('Pepto-Bismol') > at)) {
    throw new Error(`Pep cap ${pepRank.slice(0, 8).join('|')}`);
  }
}
if (pepRank[0] !== 'Pepcid' || pepRank[1] !== 'Pepto-Bismol') throw new Error(`Pep lead ${pepRank.slice(0, 4).join('|')}`);
const herbRows = [
  ...Array.from({ length: 40 }, (_, index) => ({
    brand: 'Bach',
    productName: `Bach Rescue Remedy ${index}`,
    form: 'liquid',
  })),
  { brand: 'Gaia Herbs', productName: 'Gaia Herbs Elderberry', form: 'capsule' },
  { brand: 'Herb Pharm', productName: 'Herb Pharm Valerian', form: 'liquid' },
];
const herbGroups = groupSearchByBrand(herbRows);
if (herbGroups.map((group) => group.brand).join('|') !== 'Bach|Gaia Herbs|Herb Pharm') {
  throw new Error(`herb brands ${herbGroups.map((group) => group.brand).join('|')}`);
}
if (herbGroups[0].items.length !== 40 || herbGroups[1].items.length !== 1 || herbGroups[2].items.length !== 1) {
  throw new Error(`herb counts ${herbGroups.map((group) => group.items.length).join('|')}`);
}
const cetirizineTrio = cabinetShelfLabels([
  { brand: 'A+Health', productName: 'A+Health Allergy Relief Cetirizine HCl 10 mg Dye-Free, 65 Softgels', form: 'softgel' },
  { brand: 'A+Health', productName: 'A+Health Allergy Relief Cetirizine HCl 10 mg, 40 Softgels', form: 'softgel' },
  { brand: 'A+Health', productName: 'A+Health Allergy Relief Cetirizine HCl 10 mg, 100 Tablets', form: 'tablet' },
]);
const trioText = cetirizineTrio.map((item) => item.subtitle).join(' | ');
if (cetirizineTrio.some((item) => !item.subtitle || /\bct\b/i.test(item.subtitle))) {
  throw new Error(`cetirizine trio used a count ${trioText}`);
}
if (new Set(cetirizineTrio.map((item) => item.subtitle)).size !== 3) throw new Error(`cetirizine trio ${trioText}`);
if (!/dye-free/i.test(cetirizineTrio[0].subtitle ?? '')) throw new Error(`dye-free ${cetirizineTrio[0].subtitle}`);
if (!/softgel/i.test(cetirizineTrio[1].subtitle ?? '')) throw new Error(`softgels ${cetirizineTrio[1].subtitle}`);
if (!/tablet/i.test(cetirizineTrio[2].subtitle ?? '')) throw new Error(`tablets ${cetirizineTrio[2].subtitle}`);
if (cetirizineTrio.some((item) => !/cetirizine/i.test(item.subtitle ?? ''))) {
  throw new Error(`cetirizine missing from type ${trioText}`);
}
const loneNyquil = cabinetShelfLabels([{
  brand: 'Vicks',
  productName: 'Vicks NyQuil Cold & Flu Nighttime Relief Liquid, 12 fl oz',
  form: 'liquid',
}]);
if (loneNyquil[0].brand !== 'Vicks' || !/nyquil/i.test(loneNyquil[0].subtitle ?? '') || !loneNyquil[0].subtitle) {
  throw new Error(`lone nyquil ${loneNyquil[0].subtitle}`);
}
const vicksLines = cabinetShelfLabels([
  { brand: 'Vicks', productName: 'Vicks NyQuil Cold & Flu', form: 'liquid' },
  { brand: 'Vicks', productName: 'Vicks DayQuil Cold & Flu', form: 'liquid' },
]);
if (!/nyquil/i.test(vicksLines[0].subtitle ?? '') || !/dayquil/i.test(vicksLines[1].subtitle ?? '')) {
  throw new Error(`vicks lines ${vicksLines.map((item) => item.subtitle).join(' | ')}`);
}
if (vicksLines[0].subtitle === vicksLines[1].subtitle) throw new Error('nyquil and dayquil collided');
const nyquilVariants = cabinetShelfLabels([
  { brand: 'Vicks', productName: 'Vicks NyQuil Original', form: 'liquid' },
  { brand: 'Vicks', productName: 'Vicks NyQuil Severe', form: 'liquid' },
]);
if (!/nyquil/i.test(nyquilVariants[0].subtitle ?? '') || !/original/i.test(nyquilVariants[0].subtitle ?? '')) {
  throw new Error(`nyquil original ${nyquilVariants[0].subtitle}`);
}
if (!/nyquil/i.test(nyquilVariants[1].subtitle ?? '') || !/severe/i.test(nyquilVariants[1].subtitle ?? '')) {
  throw new Error(`nyquil severe ${nyquilVariants[1].subtitle}`);
}
const loneSevere = cabinetShelfLabels([{
  brand: 'Vicks',
  productName: 'Vicks NyQuil Severe',
  form: 'liquid',
}]);
if (!/nyquil/i.test(loneSevere[0].subtitle ?? '') || !/severe/i.test(loneSevere[0].subtitle ?? '')) {
  throw new Error(`lone severe ${loneSevere[0].subtitle}`);
}
const peptoChew = cabinetShelfLabels([{
  brand: 'Pepto-Bismol',
  productName: 'Pepto-Bismol Chewables',
  form: 'chewable',
}]);
if (!/chewable/i.test(peptoChew[0].subtitle ?? '')) throw new Error(`pepto type ${peptoChew[0].subtitle}`);
const colors: Array<[string, string]> = [
  ['365', '#00674b'],
  ['Whole Foods Market', '#00674b'],
  ["Phillips'", '#003da5'],
  ['Afrin', '#00529b'],
  ['Pepto-Bismol', '#c2185b'],
  ['A+Health', '#0f5c8e'],
  ['Tylenol', '#b91c1c'],
  ['Advil', '#1d4ed8'],
  ['Boiron', '#004b93'],
  ['Allegra', '#6d28d9'],
  ['Zyrtec', '#166534'],
  ['NOW', '#b45309'],
  ['Tums', '#0f766e'],
];
for (const [name, color] of colors) {
  if (getBrandLabelColor(name) !== color) throw new Error(`${name} color ${getBrandLabelColor(name)}`);
}
const acmeColor = getBrandLabelColor('Acme Bottle Co');
if (acmeColor !== getBrandLabelColor('Acme Bottle Co')) throw new Error('brand color not stable');
if (!['#1b4332', '#1e3a5f', '#7c2d12', '#581c87', '#991b1b', '#0f5132'].includes(acmeColor)) {
  throw new Error(`acme label color ${acmeColor}`);
}
for (const [raw, shape] of shapes) {
  if (containerShape(raw) !== shape) throw new Error(`${raw} shape ${containerShape(raw)} expected ${shape}`);
}
const cabinetCases: Array<{
  brand: string;
  productName: string;
  form?: string;
  shape?: string;
  subtitle?: string;
  detail?: string;
}> = [
  { brand: 'Sudafed', productName: 'Sudafed PE Sinus Congestion 10 mg', form: 'tablet', shape: 'blister', subtitle: 'PE Sinus Congestion', detail: '10 mg' },
  { brand: 'Advil', productName: 'Advil Dual Action (18 caplets)', form: 'caplet', shape: 'blister', subtitle: 'Dual Action' },
  { brand: 'NOW', productName: 'NOW L-Arginine 500 mg', form: 'capsule', subtitle: 'L-Arginine' },
  { brand: "Nature's Way", productName: "Nature's Way St. John's Wort", form: 'capsule', subtitle: "St. John's Wort" },
  { brand: 'NOW', productName: 'NOW 5-HTP 100 mg', form: 'capsule', subtitle: '5-HTP' },
  { brand: 'NOW', productName: 'NOW CoQ10 100 mg', form: 'softgel', subtitle: 'CoQ10' },
  { brand: 'Tylenol', productName: 'Tylenol 8 HR Arthritis', form: 'caplet', subtitle: '8 HR Arthritis' },
  { brand: 'Tums', productName: 'Tums Ultra 1000 (72 ct)', form: 'chewable tablet', shape: 'bottle' },
  { brand: 'Herb Pharm', productName: "Herb Pharm Cat's Claw (1 OZ.)", form: 'liquid', shape: 'dropper' },
  { brand: 'Charlotte\'s Web', productName: 'CBD Hemp Oil Chocolate Mint', form: 'liquid', shape: 'liquid-amber' },
  { brand: 'Vicks', productName: 'Vicks NyQuil Cold & Flu Nighttime Relief Liquid', form: 'liquid', shape: 'liquid-green' },
  { brand: 'Pepto-Bismol', productName: 'Pepto Kids Chewables', form: 'chewable', shape: 'blister' },
  { brand: 'HealthA2Z', productName: 'HealthA2Z Guaifenesin 400 mg', form: 'tablet', shape: 'bottle' },
  { brand: 'Boiron', productName: 'Boiron Abelmoschus 30C', form: 'pellets', shape: 'pellet-tube' },
];
for (const item of cabinetCases) {
  if (item.shape && containerShape(item) !== item.shape) {
    throw new Error(`${item.productName} shape ${containerShape(item)} expected ${item.shape}`);
  }
  if (item.subtitle) {
    const subtitle = cabinetShelfLabels([item])[0].subtitle ?? '';
    if (subtitle !== item.subtitle) throw new Error(`${item.productName} subtitle ${subtitle} expected ${item.subtitle}`);
  }
  if (item.detail && cabinetDetailLine(item) !== item.detail) {
    throw new Error(`${item.productName} detail ${cabinetDetailLine(item)} expected ${item.detail}`);
  }
}
if (containerShape({ brand: 'Store', productName: 'Cough Drops (2 fl oz)', form: 'liquid' }) !== 'dropper') {
  throw new Error('cough drops liquid is a dropper');
}
const claritinD = cabinetDetailLine({
  productName: 'Claritin-D 12 Hour',
  form: 'tablet',
  extra: 'loratadine 5 mg pseudoephedrine 120 mg',
});
if (claritinD === '5 mg' || claritinD === '120 mg') throw new Error(`claritin-d detail ${claritinD}`);
if (containerShape({ id: 'bach-b297-pastilles-lemon-50', brand: 'Bach', productName: 'Bach Rescue Pastilles Lemon', form: 'lozenge' }) !== 'box') {
  throw new Error('bach pastilles override');
}
if (containerShape({ brand: 'Bach', productName: 'Bach Rescue Pastilles Lemon 50 g', form: 'lozenge' }) !== 'box') {
  throw new Error('bach pastilles rule');
}
if (containerShape({ brand: 'NatureWise', productName: 'NatureWise Vitamin D3 5000 IU 30 softgels', form: 'softgel' }) !== 'bottle') {
  throw new Error('supplement small count stays a bottle');
}
const omegaXl = {
  brand: 'OmegaXL',
  productName: 'OmegaXL Joint & Muscle Support 60 Soft Gels',
  form: '',
};
if (containerShape(omegaXl) !== 'bottle') throw new Error(`omegaxl shape ${containerShape(omegaXl)}`);
const omegaLabel = cabinetLabelParts(omegaXl);
if (omegaLabel.footer !== 'Softgels' || /\bGel\b/.test(omegaLabel.title)) {
  throw new Error(`omegaxl gel label ${omegaLabel.title} / ${omegaLabel.footer}`);
}
if (cabinetDetailLine({ productName: omegaXl.productName, form: '' }) === 'Gel') {
  throw new Error('omegaxl detail is Gel');
}
if (containerShape({ brand: 'Store', productName: 'Fish Oil 60 liquid-gels', form: 'liquid gels' }) !== 'bottle') {
  throw new Error('liquid gels stay a bottle');
}
const tudcaStub = searchIndexEntryToRecord({
  id: 'cellcore-advanced-tudca',
  productName: 'CellCore Advanced TUDCA',
  brand: 'CellCore',
  category: 'Liver',
  verdict: 'caution',
});
if (presentRatingRecord(tudcaStub).verdict !== 'caution' || withPreviewHonestNote(tudcaStub).verdict !== 'caution') {
  throw new Error('search stub caution became clean');
}
const avoidStub = searchIndexEntryToRecord({
  id: 'stub-avoid',
  productName: 'Stub Avoid',
  brand: 'Brand',
  category: 'Pain',
  verdict: 'avoid',
});
if (presentRatingRecord(avoidStub).verdict !== 'avoid' || withPreviewHonestNote(avoidStub).verdict !== 'avoid') {
  throw new Error('search stub avoid became clean');
}
const stackLimited = (name: string) => ({
  name,
  riskLevel: 'limited' as const,
  source: 'Panel; Methodology §5 Limited (test stack).',
});
const flonaseStyle = {
  id: 'flonase-style-stack',
  productName: 'Flonase Allergy Relief',
  brand: 'Flonase',
  category: 'Allergies',
  form: 'spray',
  verdict: 'avoid' as const,
  activeIngredients: [],
  retailers: [],
  inactiveIngredients: [
    stackLimited('Benzalkonium chloride'),
    stackLimited('Polysorbate 80'),
    stackLimited('Phenylethyl alcohol'),
    stackLimited('Microcrystalline cellulose'),
  ],
} as RatingRecord;
if (withPreviewHonestNote(flonaseStyle).verdict !== 'avoid' || presentRatingRecord(flonaseStyle).verdict !== 'avoid') {
  throw new Error(`3+ limited stack softened ${withPreviewHonestNote(flonaseStyle).verdict}`);
}
const cautionStamp = (name: string) => ({
  name,
  riskLevel: 'limited' as const,
  source: `Panel; Methodology §5 Caution (${name} — exact token; locked Sept 24, 2026). Not Avoid.`,
});
const lidocainePatch = {
  id: 'aplushealth-b94-lidocaine-patch',
  productName: 'A+Health Lidocaine 4% Patch',
  brand: 'A+Health',
  category: 'Pain & Fever',
  form: 'patch',
  verdict: 'avoid' as const,
  activeIngredients: [{ name: 'Lidocaine', strength: '4%' }],
  retailers: [],
  inactiveIngredients: [
    cautionStamp('Alicyclic hydrocarbon resin'),
    cautionStamp('Styrene isoprene'),
    cautionStamp('Styrene block copolymer'),
    { name: 'Mineral oil', riskLevel: 'cleared' as const, source: 'Methodology §5 Cleared (paraffin + mineral oil as a topical ointment occlusive). Not an oral oil.' },
  ],
} as RatingRecord;
if (withPreviewHonestNote(lidocainePatch).verdict !== 'caution') {
  throw new Error(`lidocaine patch ${withPreviewHonestNote(lidocainePatch).verdict}`);
}
const oralMineralOil = {
  id: 'timecap-b106-apap-500-dyefree',
  productName: 'Timely Acetaminophen caplets 500 mg',
  brand: 'Timely',
  category: 'Pain & Fever',
  form: 'caplet',
  verdict: 'caution' as const,
  activeIngredients: [{ name: 'Acetaminophen', strength: '500 mg' }],
  retailers: [],
  inactiveIngredients: [
    { name: 'mineral oil', riskLevel: 'moderate' as const, source: 'Panel; Methodology §5 Caution (paraffin / mineral-oil). Not the topical ointment row.' },
    { name: 'povidone', riskLevel: 'cleared' as const },
    { name: 'stearic acid', riskLevel: 'cleared' as const },
  ],
} as RatingRecord;
if (withPreviewHonestNote(oralMineralOil).verdict !== 'caution') {
  throw new Error(`oral mineral oil ${withPreviewHonestNote(oralMineralOil).verdict}`);
}
const topicalMineralOil = {
  id: 'topical-mineral-oil',
  productName: 'Healing Ointment',
  brand: 'Test',
  category: 'First Aid',
  form: 'ointment',
  verdict: 'caution' as const,
  activeIngredients: [],
  retailers: [],
  inactiveIngredients: [{ name: 'Mineral oil', riskLevel: 'moderate' as const, source: 'Panel' }],
} as RatingRecord;
if (withPreviewHonestNote(topicalMineralOil).verdict !== 'clean') {
  throw new Error(`topical mineral oil ${withPreviewHonestNote(topicalMineralOil).verdict}`);
}
if (containerShape({ id: 'sudafed-pe-sinus', brand: 'Sudafed', productName: 'Sudafed PE Sinus Congestion', form: 'tablet' }) !== 'blister') {
  throw new Error('sudafed stays a blister');
}
if (brandBandColor('Tylenol') !== '#b91c1c') throw new Error(`tylenol band ${brandBandColor('Tylenol')}`);
if (brandBandColor('365 Whole Foods Market') !== brandBandColor('365')) throw new Error('365 band');
if (brandBandColor('A+Health') !== '#0f766e') throw new Error(`a health band ${brandBandColor('A+Health')}`);
if (brandBandColor('Pepto') !== '#be185d' || brandBandColor('Pepto-Bismol') !== '#be185d') {
  throw new Error(`pepto band ${brandBandColor('Pepto')}`);
}
if (brandBandColor('Sudafed') !== '#b91c1c') throw new Error(`sudafed band ${brandBandColor('Sudafed')}`);
if (brandBandColor('Allegra') !== '#6d28d9') throw new Error(`allegra band ${brandBandColor('Allegra')}`);
if (brandBandColor('Boiron') !== '#1d4ed8') throw new Error(`boiron band ${brandBandColor('Boiron')}`);
const phillipsShelf = cabinetShelfLabels([{
  brand: "Phillips'",
  productName: "Phillips' Original Milk of Magnesia",
  form: 'liquid',
}]);
if (/^['’"]/.test(phillipsShelf[0].subtitle ?? "'")) {
  throw new Error(`phillips apostrophe ${phillipsShelf[0].subtitle}`);
}
const acme = brandBandColor('Acme Remedies');
if (brandBandColor('Acme Remedies') !== acme) throw new Error('brand band not stable');
if (!APOTHECARY_BANDS.includes(acme as typeof APOTHECARY_BANDS[number])) throw new Error(`acme band ${acme}`);
const twoCleared = cleanPassSummary({ verdict: 'clean', inactiveCount: 2, clearedCount: 2 });
if (twoCleared !== 'All 2 inactive ingredients are Cleared — no Caution or Avoid additives found.') {
  throw new Error(`clean summary ${twoCleared}`);
}
const oneCleared = cleanPassSummary({ verdict: 'clean', inactiveCount: 1, clearedCount: 1 });
if (!oneCleared?.includes('ingredient is')) throw new Error(`clean one ${oneCleared}`);
const noneListed = cleanPassSummary({ verdict: 'clean', inactiveCount: 0, clearedCount: 0 });
if (noneListed !== 'No Caution or Avoid inactive additives listed.') throw new Error(`clean none ${noneListed}`);
if (cleanPassSummary({ verdict: 'clean', inactiveCount: 3, clearedCount: 2 }) !== null) throw new Error('mixed clean summary');
if (cleanPassSummary({ verdict: 'caution', inactiveCount: 2, clearedCount: 2 }) !== null) throw new Error('usable summary');
if (activesStartOpen()) throw new Error('actives should stay closed');
const onlyClearedOpen = defaultOpenInactiveGroups({ cleared: 2 });
if (onlyClearedOpen.join('|') !== 'cleared') throw new Error(`single cleared ${onlyClearedOpen.join('|')}`);
const twoGroups = defaultOpenInactiveGroups({ limited: 2, cleared: 3 });
if (twoGroups.length !== 0) throw new Error(`two groups opened ${twoGroups.join('|')}`);
const threeGroups = defaultOpenInactiveGroups({ high: 2, limited: 3, cleared: 3 });
if (threeGroups.length !== 0) throw new Error(`three groups opened ${threeGroups.join('|')}`);
if (defaultOpenInactiveGroups({ limited: 8 }).join('|') !== 'limited') throw new Error('lone limited stays closed');
if (defaultOpenInactiveGroups({ high: 8 }).join('|') !== 'high') throw new Error('lone high stays closed');

let lockedBad = 0;
for (const key of Object.keys(INSTANT_LOCKS)) {
  const result = instantGradeFromLines([key]);
  if (!result.graded || result.unknown.length || result.unsettled.length || result.retake) lockedBad += 1;
}
if (lockedBad) throw new Error(`${lockedBad} locked tokens did not grade`);
const lidlKids = instantGradeFromLines([
  'Glucose syrup',
  'Sucrose',
  'Glucose',
  'Pectin',
  'Citric acid',
  'Sodium citrate',
  'Natural cherry flavor',
  'Natural strawberry flavor',
  'Natural orange flavor',
  'Vegetable oil (with carnauba wax)',
  'Purple carrot juice concentrate (color)',
  'Beta-carotene (color)',
]);
if (!lidlKids.graded || lidlKids.unknown.length || lidlKids.readFailures.length || lidlKids.unsettled.length) {
  throw new Error(`lidl kids blocked ${lidlKids.unknown.join('|') || lidlKids.readFailures.join('|')}`);
}
if (lidlKids.verdict !== 'avoid') throw new Error(`lidl kids verdict ${lidlKids.verdict}`);
if (!lidlKids.flags.some((flag) => flag.name === 'Vegetable oil' && flag.riskLevel === 'high')) {
  throw new Error(`lidl oil ${lidlKids.flags.map((flag) => flag.name).join('|')}`);
}
if (!lidlKids.flags.some((flag) => flag.name === 'carnauba wax' && flag.riskLevel === 'cleared')) {
  throw new Error('lidl wax was dropped');
}
for (const flag of lidlKids.flags) {
  if (flag.riskLevel === 'cleared') continue;
  const why = ingredientWhy(flag);
  if (!why.body || !why.sourceName || !PUBLISHED_SOURCE_NAMES.has(why.sourceName)) {
    throw new Error(`${flag.name} explanation ${why.body} / ${why.sourceName}`);
  }
}
const commaClean = instantGradeFromLines(['Gelatin, Glycerin, Purified water']);
if (!commaClean.graded || commaClean.verdict !== 'clean' || commaClean.flags.length !== 3) {
  throw new Error(`comma clean ${commaClean.verdict} ${commaClean.flags.map((flag) => flag.name).join('|')}`);
}
const commaCompound = instantGradeFromLines(['Gelatin, Vegetable oil (with carnauba wax)']);
if (!commaCompound.graded || commaCompound.verdict !== 'avoid') {
  throw new Error(`comma compound ${commaCompound.verdict} ${commaCompound.unknown.join('|')}`);
}
if (!commaCompound.flags.some((flag) => flag.name === 'Vegetable oil' && flag.riskLevel === 'high')) {
  throw new Error('comma compound did not keep vegetable oil');
}
const namedColor = instantGradeFromLines(['Black Carrot, Concentrate (Color)']);
if (!namedColor.graded || namedColor.flags.length !== 1 || namedColor.flags[0].riskLevel !== 'cleared') {
  throw new Error(`named color split ${namedColor.flags.map((flag) => flag.name).join('|')}`);
}
const mysteryGlaze = instantGradeFromLines(['Vegetable oil (with mysterywax999)']);
if (mysteryGlaze.graded || !mysteryGlaze.unknown.some((token) => /mysterywax999/i.test(token))) {
  throw new Error(`mystery glaze graded ${mysteryGlaze.graded} unknown ${mysteryGlaze.unknown.join('|')}`);
}

let parsedPanels = 0;
let tierCompared = 0;
let tierMatch = 0;
let fullPanels = 0;
let verdictMatch = 0;
const tierMisses: string[] = [];
const verdictMisses: string[] = [];
const flagCall = /flag\(\s*(?:'[^']*'\s*,\s*)?'([^']+)'\s*,\s*'(cleared|limited|moderate|high)'/g;
const objectFlag = /name:\s*'([^']+)'[\s\S]{0,120}?riskLevel:\s*'(cleared|limited|moderate|high)'/g;
for (const file of readdirSync('lib/rating-drafts')) {
  if (!file.endsWith('.ts')) continue;
  const text = readFileSync(join('lib/rating-drafts', file), 'utf8');
  for (const chunk of text.split(/\n\s*id:\s*'/).slice(1)) {
    const id = chunk.slice(0, chunk.indexOf("'"));
    const verdict = /verdict:\s*'(clean|caution|avoid)'/.exec(chunk)?.[1];
    const block = /inactiveIngredients:\s*\[([\s\S]*?)\n\s*\],/.exec(chunk);
    if (!verdict || !block) continue;
    const flags = [...block[1].matchAll(flagCall)].map((match) => ({ name: match[1], tier: match[2] }));
    if (flags.length === 0) {
      flags.push(...[...block[1].matchAll(objectFlag)].map((match) => ({ name: match[1], tier: match[2] })));
    }
    if (flags.length === 0) {
      flags.push(...[...block[1].matchAll(/\[\s*'([^']+)'\s*,\s*'(cleared|limited|moderate|high)'/g)]
        .map((match) => ({ name: match[1], tier: match[2] })));
    }
    if (flags.length === 0) continue;
    parsedPanels += 1;
    let allLocked = true;
    let tiersOk = true;
    for (const flag of flags) {
      const lock = INSTANT_LOCKS[normalizeIngredient(flag.name)];
      if (!lock) {
        allLocked = false;
        continue;
      }
      tierCompared += 1;
      if (lock === flag.tier) tierMatch += 1;
      else {
        tiersOk = false;
        if (tierMisses.length < 12) tierMisses.push(`${id} ${flag.name} stored ${flag.tier} lock ${lock}`);
      }
    }
    if (!allLocked || !tiersOk) continue;
    fullPanels += 1;
    const instant = instantGradeFromLines(flags.map((flag) => flag.name));
    if (instant.graded && instant.verdict === verdict) verdictMatch += 1;
    else if (verdictMisses.length < 12) {
      verdictMisses.push(`${id} stored ${verdict} instant ${instant.verdict ?? 'ungraded'}`);
    }
  }
}
console.log(JSON.stringify({
  locks: Object.keys(INSTANT_LOCKS).length,
  unmatched: Object.keys(INSTANT_UNMATCHED).length,
  lockedSweep: Object.keys(INSTANT_LOCKS).length - lockedBad,
  parsedPanels,
  tierCompared,
  tierMatch,
  tierMismatch: tierCompared - tierMatch,
  fullLockedPanels: fullPanels,
  verdictMatch,
  verdictMismatch: fullPanels - verdictMatch,
  tierMisses,
  verdictMisses,
}, null, 2));

function screenOf(lines: string[], verdict: 'clean' | 'caution' | 'avoid') {
  const result = instantGradeFromLines(lines);
  if (!result.graded || result.verdict !== verdict) {
    throw new Error(`screen ${verdict} graded ${result.graded} verdict ${result.verdict}`);
  }
  const panel = instantGradePanel(result.flags);
  if (panel.some((line) => Object.keys(line).join() !== 'name,tier')) {
    throw new Error('panel stored more than a name and a tier');
  }
  const scan = {
    id: `map-${verdict}`,
    upc: '000000000000',
    verdict: result.verdict,
    front: 'data:image/jpeg;base64,abc',
    title: 'MAJOR Acetaminophen 500 mg',
    identity: {
      productName: 'Acetaminophen 500 mg',
      category: 'Pain & Fever',
      actives: ['Acetaminophen 500 mg'],
    },
    panel,
  };
  const record = instantGradeRecord(scan);
  if (!record) throw new Error(`screen ${verdict} record`);
  if (record.brand !== 'MAJOR') throw new Error(`screen ${verdict} brand ${record.brand}`);
  if (record.activeIngredients.map((active) => active.name).join() !== 'Acetaminophen 500 mg') {
    throw new Error(`screen ${verdict} actives`);
  }
  if (record.honestNote || record.founderHonestNote) throw new Error(`screen ${verdict} wrote a note`);
  if ((record.cleanAlternatives ?? []).length !== 0) throw new Error(`screen ${verdict} alternatives`);
  if (record.productImage?.source !== 'user' || record.productImage.verifiedSku) throw new Error(`screen ${verdict} photo`);
  if (instantGradePhotoNote(scan) !== INSTANT_GRADE_PHOTO_NOTE) throw new Error(`screen ${verdict} photo note`);
  if (/too many unrecognized/i.test(INSTANT_GRADE_PHOTO_NOTE)) throw new Error('photo note restored the old miss line');
  const buckets = postScanInactiveBuckets(record.inactiveIngredients);
  const open = defaultOpenInactiveGroups({
    high: buckets.high.length,
    limited: buckets.limited.length,
    cleared: buckets.cleared.length,
  });
  return { buckets, open };
}

const cleanScreen = screenOf(['stearic acid', 'rice bran'], 'clean');
if (cleanScreen.buckets.high.length !== 0 || cleanScreen.buckets.limited.length !== 0 || cleanScreen.buckets.cleared.length !== 2) {
  throw new Error(`clean buckets ${JSON.stringify(cleanScreen.buckets)}`);
}
if (cleanScreen.open.join() !== 'cleared') throw new Error(`clean open ${cleanScreen.open.join()}`);

const usableScreen = screenOf(['carmine color', 'stearic acid'], 'caution');
if (usableScreen.buckets.high.length !== 0 || usableScreen.buckets.limited.length !== 1 || usableScreen.buckets.cleared.length !== 1) {
  throw new Error(`usable buckets ${JSON.stringify(usableScreen.buckets)}`);
}
if (usableScreen.open.length !== 0) throw new Error(`usable open ${usableScreen.open.join()}`);

const usableLone = screenOf(['carmine color'], 'caution');
if (usableLone.buckets.limited.length !== 1 || usableLone.open.join() !== 'limited') {
  throw new Error(`lone usable ${usableLone.open.join()}`);
}

const avoidScreen = screenOf(['talc', 'carmine color', 'stearic acid'], 'avoid');
if (avoidScreen.buckets.high.length !== 1 || avoidScreen.buckets.limited.length !== 1 || avoidScreen.buckets.cleared.length !== 1) {
  throw new Error(`avoid buckets ${JSON.stringify(avoidScreen.buckets)}`);
}
if (avoidScreen.open.length !== 0) throw new Error(`avoid open ${avoidScreen.open.join()}`);

const avoidLone = screenOf(['talc'], 'avoid');
if (avoidLone.buckets.high.length !== 1 || avoidLone.open.join() !== 'high') {
  throw new Error(`lone avoid ${avoidLone.open.join()}`);
}

const legacyScan = {
  id: 'legacy-major',
  upc: '012345678905',
  verdict: 'caution' as const,
  front: 'data:image/jpeg;base64,old',
  title: 'MAJOR Acetaminophen 500 mg caplets 100',
};
const legacyRecord = instantGradeRecord(legacyScan);
if (!legacyRecord) throw new Error('legacy record');
if (legacyRecord.inactiveIngredients.length !== 0) throw new Error('legacy invented ingredients');
if (legacyRecord.productName !== legacyScan.title) throw new Error('legacy name');
if (legacyRecord.barcode !== legacyScan.upc) throw new Error('legacy upc');
if (legacyRecord.productImage?.url !== legacyScan.front) throw new Error('legacy photo');
if (legacyRecord.verdict !== 'caution') throw new Error('legacy verdict');
if ((legacyRecord.cleanAlternatives ?? []).length !== 0) throw new Error('legacy alternatives');
if (instantGradePhotoNote(legacyScan) !== INSTANT_GRADE_LEGACY_NOTE) throw new Error('legacy note');
if (/too many unrecognized/i.test(INSTANT_GRADE_LEGACY_NOTE)) throw new Error('legacy note restored the old miss line');
const legacyOpen = defaultOpenInactiveGroups({ high: 0, limited: 0, cleared: 0 });
if (legacyOpen.length !== 0) throw new Error('legacy opened an empty category');

console.log('instant grade screen', JSON.stringify({
  clean: cleanScreen.open,
  usable: usableScreen.open,
  usableLone: usableLone.open,
  avoid: avoidScreen.open,
  avoidLone: avoidLone.open,
  legacyIngredients: legacyRecord.inactiveIngredients.length,
}));

const SHOPPER_JARGON = /founder lock|founder locked|the founder|prior-lock|prior locks were not|re-eval|three-or-more|dock rule|§\s*[0-9]|methodology|\bt\d+[a-z]\b|\bL10\d\d\b|exact token|exact printed string|bare\b[^.]{0,80}\brow\b|ingredient rules|ingredient lock|\btoken\b|\block\b/i;
const LABEL_SOURCE = /dailymed|dsld|methodology/i;

function assertShopperWhy(
  label: string,
  why: { body: string; sourceName: string | null },
  level: RiskLevel,
) {
  if (SHOPPER_JARGON.test(why.body)) {
    throw new Error(`${label} still has internal wording: ${why.body.slice(0, 180)}`);
  }
  if (level === 'limited' || level === 'high') {
    if (!why.sourceName || !PUBLISHED_SOURCE_NAMES.has(why.sourceName) || LABEL_SOURCE.test(why.sourceName)) {
      throw new Error(`${label} source ${why.sourceName ?? 'none'}`);
    }
  }
}

let scrubbedExplainers = 0;
let methodologyReplaced = 0;
for (const [name, tier] of Object.entries(INSTANT_LOCKS)) {
  const raw = plainIngredientWhy({
    name,
    riskLevel: tier,
    source: 'Methodology §5 (founder lock t138u)',
  }) ?? '';
  const shown = ingredientWhy({
    name,
    riskLevel: tier,
    source: 'Methodology exact token (instant grade lock map)',
  });
  const unsourced = ingredientWhy({ name, riskLevel: tier });
  assertShopperWhy(name, shown, tier);
  assertShopperWhy(`${name} instant`, unsourced, tier);
  if (SHOPPER_JARGON.test(raw)) scrubbedExplainers += 1;
  if ((tier === 'limited' || tier === 'high') && shown.sourceName !== 'Methodology') methodologyReplaced += 1;
}

const samples: { name: string; must: RegExp; source: string }[] = [
  { name: 'polyethylene glycol', must: /ethylene oxide/, source: 'U.S. National Toxicology Program' },
  { name: 'propylene glycol', must: /solvent/, source: 'European Food Safety Authority' },
  { name: 'sucralose', must: /DNA|gut/i, source: 'European Food Safety Authority' },
  { name: 'acesulfame potassium', must: /microbiome|DNA/i, source: 'European Food Safety Authority' },
  { name: 'saccharin', must: /cancer/i, source: 'U.S. National Toxicology Program' },
  { name: 'polysorbate 80', must: /gut barrier/i, source: 'European Food Safety Authority' },
  { name: 'tapioca maltodextrin', must: /sweetener|starch/i, source: 'Joint FAO/WHO Expert Committee on Food Additives' },
  { name: 'gomct', must: /medium-chain triglyceride/i, source: 'European Food Safety Authority' },
  { name: 'medium chain triglycerides', must: /plant/i, source: 'European Food Safety Authority' },
  { name: 'natural flavors', must: /flavor/i, source: 'Environmental Working Group' },
  { name: 'methacrylic acid copolymer', must: /enteric/i, source: 'European Medicines Agency' },
  { name: 'fd c red 40', must: /dye/i, source: 'Center for Science in the Public Interest' },
];
for (const sample of samples) {
  const tier = INSTANT_LOCKS[sample.name];
  if (tier !== 'limited' && tier !== 'high') throw new Error(`${sample.name} tier ${tier}`);
  const why = ingredientWhy({
    name: sample.name,
    riskLevel: tier,
    source: 'Methodology §5',
  });
  if (!sample.must.test(why.body)) throw new Error(`${sample.name} lost the reason: ${why.body}`);
  if (why.sourceName !== sample.source) throw new Error(`${sample.name} source ${why.sourceName}`);
}
const carnauba = ingredientWhy({
  name: 'carnauba wax',
  riskLevel: INSTANT_LOCKS['carnauba wax'],
  source: 'Methodology §5 Cleared (Carnauba wax — founder lock t133u; §4 prior-lock re-eval; supersedes L1002).',
});
assertShopperWhy('carnauba wax', carnauba, INSTANT_LOCKS['carnauba wax']);
if (!/wax|coating/i.test(carnauba.body)) throw new Error(`carnauba reason ${carnauba.body}`);

let storedScrubbed = 0;
for (const file of readdirSync('lib/rating-drafts')) {
  if (!file.endsWith('.ts')) continue;
  const text = readFileSync(join('lib/rating-drafts', file), 'utf8');
  for (const match of text.matchAll(/'((?:\\'|[^'])*That is why it is (Cleared|Limited risk|Moderate risk|High risk|Usable)\.)'/g)) {
    const stored = match[1].replace(/\\'/g, "'");
    const level: RiskLevel = /High risk/.test(match[2])
      ? 'high'
      : /Limited risk/.test(match[2])
        ? 'limited'
        : /Moderate risk|Usable/.test(match[2])
          ? 'moderate'
          : 'cleared';
    const shown = ingredientWhy({ name: 'Stored ingredient', riskLevel: level, why: stored });
    assertShopperWhy(`${file} stored`, shown, level);
    if (SHOPPER_JARGON.test(stored)) storedScrubbed += 1;
  }
}

const PERMISSION_COPY = /\bGRAS\b|permitted by the FDA|permits it/i;
const sourcedWhys = [
  'alcohol',
  'maltodextrin',
  'modified cellulose gum',
  'hydroxypropyl cellulose',
  'calcium silicate',
  'corn syrup',
  'dextrin',
  'polydextrose',
  'stevia leaf extract',
  'propylene glycol',
  'edetate disodium',
];
for (const name of sourcedWhys) {
  const shown = ingredientWhy(withPreviewHonestNote({
    id: `why-${name.replace(/\s+/g, '-')}`,
    productName: 'Why check',
    brand: 'Check',
    category: 'Vitamins',
    form: 'tablet',
    verdict: 'caution',
    activeIngredients: [],
    retailers: [],
    inactiveIngredients: [{ name, riskLevel: 'limited', source: 'Panel' }],
  } as RatingRecord).inactiveIngredients[0]);
  if (PERMISSION_COPY.test(shown.body)) throw new Error(`${name} still sounds permitted: ${shown.body}`);
}
const sorbateWhy = ingredientWhy(withPreviewHonestNote({
  id: 'why-potassium-sorbate',
  productName: 'Why check',
  brand: 'Check',
  category: 'Vitamins',
  form: 'liquid',
  verdict: 'caution',
  activeIngredients: [],
  retailers: [],
  inactiveIngredients: [{ name: 'potassium sorbate', riskLevel: 'moderate', source: 'Panel' }],
} as RatingRecord).inactiveIngredients[0]);
if (/benzene/i.test(sorbateWhy.body) || PERMISSION_COPY.test(sorbateWhy.body)) {
  throw new Error(`potassium sorbate copy ${sorbateWhy.body}`);
}
const sorbateFallback = ingredientWhy({ name: 'potassium sorbate', riskLevel: 'moderate' });
if (/benzene/i.test(sorbateFallback.body)) throw new Error(`potassium sorbate fallback ${sorbateFallback.body}`);
const camiliaAlcohol = ingredientWhy(withPreviewHonestNote({
  id: 'boiron-camilia',
  productName: 'Boiron Camilia Original Liquid Doses',
  brand: 'Boiron',
  category: 'Pain & Fever',
  form: 'liquid doses',
  verdict: 'caution',
  activeIngredients: [],
  retailers: [],
  inactiveIngredients: [{ name: 'Alcohol', riskLevel: 'limited', source: 'DailyMed' }],
} as RatingRecord).inactiveIngredients[0]);
if (camiliaAlcohol.sourceName !== 'U.S. Food and Drug Administration') {
  throw new Error(`camilia alcohol source ${camiliaAlcohol.sourceName}`);
}
if (!/American Academy of Pediatrics/.test(camiliaAlcohol.body) || !/Food and Drug Administration/.test(camiliaAlcohol.body)) {
  throw new Error(`camilia alcohol why ${camiliaAlcohol.body}`);
}

console.log('consumer explainers', JSON.stringify({
  scrubbedExplainers,
  methodologyReplaced,
  storedScrubbed,
}));

expectForm('vegetable oil', 'softgel', 'caution', 'moderate');
expectForm('vegetable oil', 'cream', 'caution', 'moderate');
expectForm('vegetable oil', 'gummy', 'avoid', 'high');
expectForm('vegetable oil', 'liquid', 'avoid', 'high');
const vegetableCoating = instantGradeFromLines(['vegetable oil coating'], [], 'gummy');
if (!vegetableCoating.graded || vegetableCoating.flags[0]?.riskLevel !== 'limited' || vegetableCoating.flags[0]?.stackCountExempt) {
  throw new Error(`vegetable oil coating ${JSON.stringify(vegetableCoating)}`);
}
expectForm('mineral oil', 'caplet', 'caution', 'moderate');
expectForm('mineral oil', 'tablet', 'caution', 'moderate');
expectForm('mineral oil', 'chewable tablet', 'caution', 'moderate');
expectForm('mineral oil', 'ointment', 'clean', 'cleared');
expectForm('talc', 'patch', 'caution', 'moderate');
expectForm('talc', 'tablet', 'avoid', 'high');
expectForm('rice bran oil', 'gummy', 'avoid', 'high');
expectGrade('hydroxypropyl cellulose', 'clean', 'cleared');
expectGrade('rice powder', 'clean', 'cleared');
const enteric = instantGradeFromLines(['enteric coating']);
if (!enteric.graded || enteric.verdict !== 'caution' || enteric.flags[0]?.riskLevel !== 'moderate') {
  throw new Error(`enteric coating ${JSON.stringify(enteric)}`);
}
expectGrade('methacrylic acid copolymer', 'caution', 'limited');
const caramelTablet = instantGradeFromLines(['caramel'], [], 'tablet');
if (!caramelTablet.graded || caramelTablet.verdict !== 'avoid' || caramelTablet.flags[0]?.riskLevel !== 'high') {
  throw new Error(`caramel tablet ${JSON.stringify(caramelTablet)}`);
}
if (!/clearer specifics/.test(caramelTablet.flags[0]?.why ?? '')) {
  throw new Error(`caramel tablet why ${caramelTablet.flags[0]?.why}`);
}
const caramelSoftgel = instantGradeFromLines(['Caramel'], [], 'softgel');
if (!caramelSoftgel.graded || caramelSoftgel.verdict !== 'avoid') {
  throw new Error(`caramel softgel ${JSON.stringify(caramelSoftgel)}`);
}
const caramelSyrup = instantGradeFromLines(['caramel sugar syrup named syrup']);
if (!caramelSyrup.graded || caramelSyrup.verdict !== 'clean' || caramelSyrup.flags[0]?.riskLevel !== 'cleared') {
  throw new Error(`caramel sugar syrup ${JSON.stringify(caramelSyrup)}`);
}
const palmChew = instantGradeFromLines(['Sustainable Palm Oil'], [], 'chew', { productId: 'rainbow-b205-beet-root-soft-chews-60' });
if (!palmChew.graded || palmChew.flags[0]?.riskLevel !== 'moderate') {
  throw new Error(`sustainable palm soft chew ${JSON.stringify(palmChew)}`);
}
const palmCapsule = instantGradeFromLines(['Sustainable Palm Oil'], [], 'capsule', { productId: 'solaray-b126-076280193251' });
if (!palmCapsule.graded || palmCapsule.verdict !== 'avoid' || palmCapsule.flags[0]?.riskLevel !== 'high') {
  throw new Error(`sustainable palm capsule ${JSON.stringify(palmCapsule)}`);
}
const cornSpray = instantGradeFromLines(['Corn oil', 'White petrolatum'], [], 'topical spray', { productId: 'boogie-bottoms-rash-spray' });
if (!cornSpray.graded || cornSpray.verdict !== 'avoid' || cornSpray.flags.find((flag) => /corn oil/i.test(flag.name))?.riskLevel !== 'high') {
  throw new Error(`corn oil spray one-off ${JSON.stringify(cornSpray)}`);
}
const cornSprayOther = instantGradeFromLines(['Corn oil'], [], 'topical spray');
if (cornSprayOther.graded) throw new Error(`corn oil spray became a general rule ${JSON.stringify(cornSprayOther)}`);
const silver = instantGradeFromLines(['Water'], [], 'liquid', {
  productId: 'now-silver-sol-4-fl-oz-118-ml',
  activeSafetyFlag: { cappedAt: 'caution', source: 'Methodology §4 / §5 colloidal silver active-safety cap', description: 'Argyria risk' },
});
if (!silver.graded || silver.verdict !== 'caution') throw new Error(`silver cap ${JSON.stringify(silver)}`);
const silverOther = instantGradeFromLines(['Water'], [], 'liquid', {
  productName: 'Colloidal Silver',
  activeSafetyFlag: undefined,
});
if (!silverOther.graded || silverOther.verdict !== 'clean') throw new Error(`unrelated silver capped ${JSON.stringify(silverOther)}`);
const lemon = instantGradeFromLines(['Lemon oil'], [], 'softgel');
if (!lemon.graded || lemon.flags[0]?.riskLevel !== 'cleared') throw new Error(`lemon oil ${JSON.stringify(lemon)}`);
const boswelliaOral = instantGradeFromLines(['Boswellia serrata extract'], [], 'tablet', { productId: 'c21-b474-27708' });
if (!boswelliaOral.graded || boswelliaOral.verdict !== 'clean' || boswelliaOral.flags[0]?.riskLevel !== 'cleared') {
  throw new Error(`oral boswellia ${JSON.stringify(boswelliaOral)}`);
}
const boswelliaTopical = instantGradeFromLines(['Boswellia serrata extract'], [], 'roll-on', { productId: 'stopain-extra-strength-roll-on' });
if (!boswelliaTopical.graded || boswelliaTopical.verdict !== 'caution' || boswelliaTopical.flags[0]?.riskLevel !== 'moderate') {
  throw new Error(`topical boswellia ${JSON.stringify(boswelliaTopical)}`);
}
const riceTruth = instantGradeFromLines(['Rice, Powder'], [], 'capsule', {
  productId: 'nt-b486-tribulus-terrestris-1000-mg-nt2001-100',
  productName: "Nature's Truth Tribulus Terrestris",
});
if (!riceTruth.graded || riceTruth.verdict !== 'clean' || riceTruth.flags[0]?.riskLevel !== 'cleared') {
  throw new Error(`nature's truth rice powder ${JSON.stringify(riceTruth)}`);
}
const riceRenew = instantGradeFromLines(['Rice Powder'], [], 'capsule', { productId: 'renew-life-b444-debloat-30' });
if (!riceRenew.graded || riceRenew.flags[0]?.riskLevel !== 'limited') {
  throw new Error(`renew life rice powder ${JSON.stringify(riceRenew)}`);
}
const riceOtherTruth = instantGradeFromLines(['Rice, Powder'], [], 'capsule', {
  productId: 'nt-b485-super-ginseng-complex-plus-royal-jelly-nt2690-60',
});
if (!riceOtherTruth.graded || riceOtherTruth.verdict !== 'clean' || riceOtherTruth.flags[0]?.riskLevel !== 'cleared') {
  throw new Error(`super ginseng rice powder ${JSON.stringify(riceOtherTruth)}`);
}
const bambooNutricost = instantGradeFromLines(['Organic bamboo extract'], [], 'capsule', {
  productId: 'nutricost-b80-cordyceps-180-capsules',
  productName: 'Nutricost Cordyceps',
});
if (!bambooNutricost.graded || bambooNutricost.verdict !== 'caution' || bambooNutricost.flags[0]?.riskLevel !== 'moderate') {
  throw new Error(`nutricost bamboo ${JSON.stringify(bambooNutricost)}`);
}
const bambooSundown = instantGradeFromLines(['organic Bamboo extract'], [], 'tablet', { productId: 'sundown-b405-terrific-tummy-probiotic' });
if (!bambooSundown.graded || bambooSundown.verdict !== 'clean' || bambooSundown.flags[0]?.riskLevel !== 'cleared') {
  throw new Error(`sundown bamboo ${JSON.stringify(bambooSundown)}`);
}
const spirulinaNutricost = instantGradeFromLines(['Spirulina (for color)'], [], 'powder', {
  productId: 'nutricost-d-aspartic-acid-powder-green-apple-75-servings',
});
if (!spirulinaNutricost.graded || spirulinaNutricost.flags[0]?.riskLevel !== 'moderate') {
  throw new Error(`nutricost spirulina ${JSON.stringify(spirulinaNutricost)}`);
}
const spirulinaOther = instantGradeFromLines(['Spirulina (for color)'], [], 'powder');
if (!spirulinaOther.graded || spirulinaOther.flags[0]?.riskLevel !== 'limited') {
  throw new Error(`other spirulina ${JSON.stringify(spirulinaOther)}`);
}
const sunflowerCymbiotika = instantGradeFromLines(['organic Sunflower Oil'], [], 'liquid', {
  productId: 'cymbiotika-b504-red-yeast-rice',
});
if (!sunflowerCymbiotika.graded || sunflowerCymbiotika.flags[0]?.riskLevel !== 'cleared') {
  throw new Error(`cymbiotika sunflower ${JSON.stringify(sunflowerCymbiotika)}`);
}
const mapleCymbiotika = instantGradeFromLines(['organic Maple extract'], [], 'liquid', {
  productId: 'cymbiotika-b504-red-yeast-rice',
});
if (!mapleCymbiotika.graded || mapleCymbiotika.flags[0]?.riskLevel !== 'cleared') {
  throw new Error(`cymbiotika maple ${JSON.stringify(mapleCymbiotika)}`);
}
const vitalCoating = instantGradeFromLines(['Vegetable Oil (Canola, Coconut)'], [], 'gummy', {
  productId: 'vitalproteins-b409-womens-multi-gummies-raspberry',
});
if (!vitalCoating.graded || vitalCoating.flags[0]?.riskLevel !== 'limited') {
  throw new Error(`vital proteins coating ${JSON.stringify(vitalCoating)}`);
}
const sambucusFlavor = instantGradeFromLines(['organic natural flavor'], [], 'lozenge', {
  productId: 'natures-way-sambucus-immune-lozenges-eucalyptus',
});
if (!sambucusFlavor.graded || sambucusFlavor.flags[0]?.riskLevel !== 'limited') {
  throw new Error(`sambucus natural flavor ${JSON.stringify(sambucusFlavor)}`);
}
const organicNaturalFlavors = instantGradeFromLines(['Organic natural flavors']);
if (
  !organicNaturalFlavors.graded
  || organicNaturalFlavors.flags[0]?.riskLevel !== 'limited'
  || organicNaturalFlavors.flags[0]?.stackCountExempt
) {
  throw new Error(`organic natural flavors ${JSON.stringify(organicNaturalFlavors)}`);
}
const manukaFlavor = instantGradeFromLines(['Natural flavors (lemon oil, ginger extract)'], [], 'lozenge', {
  productId: 'manuka-health-lemon-ginger-lozenges',
});
if (!manukaFlavor.graded || manukaFlavor.flags[0]?.riskLevel !== 'limited') {
  throw new Error(`manuka flavor ${JSON.stringify(manukaFlavor)}`);
}

execSync('npx tsx scripts/instant-lock-drift-check.ts', { stdio: 'inherit' });
