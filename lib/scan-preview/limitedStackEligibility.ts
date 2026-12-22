import type { IngredientFlag } from '../ratingRecord';
import { isSiliconDioxideStackExempt } from './siliconDioxide';
import { isOralPropyleneGlycolName, t138uFamilyLabel } from './t138uLocks';

const T141U_PRIOR_REEVAL = '§4 prior-lock re-eval';

const VANILLA_EXTRACT_OPTIONAL =
  /\b(glycerin|glycerine|glycerol|sugar|corn syrup|propylene glycol|dextrose|glucose)\b/;

function vanillaToken(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** t50u: extract / alcohol / water only. Optionals declared on the token are graded as themselves. */
export function isPureVanillaExtractName(name: string): boolean {
  const n = vanillaToken(name);
  if (VANILLA_EXTRACT_OPTIONAL.test(n)) return false;
  const core = n
    .replace(/\b(organic|natural|pure|alcohol|ethyl|water|and|with|in)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return core === 'vanilla extract' || core === 'vanilla bean extract';
}

function t51uToken(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** t51u exact Cleared strings. Thaumatin powder maps here under t55u. Not fish oil powder. Not a Supplement Facts active. */
export function isT51uClearedName(name: string): boolean {
  const n = t51uToken(name);
  return (
    n === 'glucono delta lactone'
    || n === 'thaumatin'
    || n === 'liquid fish oil'
    || n === 'almond butter'
    || n === 'organic almond butter'
    || n === 'floli50'
    || n === 'vitamin c inactive'
    || n === 'zinc citrate'
    || n === 'sodium hyaluronate'
  );
}

/** t51u exact Caution strings. They do not count toward the t137u stack. */
export function isT51uCautionName(name: string): boolean {
  const n = t51uToken(name);
  return n === 'd ribose' || n === 'myrrh oil' || n === 'organic cane syrup';
}

/** t51u exact Limited strings. Malodextrin is the misspelling, not maltodextrin. Berry flavoring moved to Cleared under t54u. */
export function isT51uLimitedName(name: string): boolean {
  const n = t51uToken(name);
  return n === 'malodextrin';
}

function t54uFlavorKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * t54u: exact natural-flavor wordings whose documented products contain a Limited
 * carrier, solvent, or other docked component. Not a new token family.
 */
const T54U_LIMITED_FLAVOR = new Set([
  'natural flavors',
  'natural flavor',
  'organic flavors',
  'organic flavor',
  'organic natural flavors',
  'organic natural flavor',
  'natural lemon flavor',
  'natural peppermint flavor',
  'natural orange flavor',
  'natural strawberry flavor',
  'natural raspberry flavor',
  'natural berry flavor',
  'natural grape flavor',
  'natural vanilla lavender flavor',
  'natural lemon lime flavor',
  'natural watermelon flavor',
  'natural ginger flavor',
  'natural & artificial wild berry flavor',
]);

/** t54u: exact wordings with no documented product that contains a docked carrier. */
const T54U_CLEARED_FLAVOR = new Set([
  'berry flavoring',
  'vanilla flavoring',
  'natural flavoring',
  'organic vanilla flavoring',
]);

export function isT54uLimitedFlavorName(name: string): boolean {
  return T54U_LIMITED_FLAVOR.has(t54uFlavorKey(name));
}

export function isT54uClearedFlavorName(name: string): boolean {
  return T54U_CLEARED_FLAVOR.has(t54uFlavorKey(name));
}

function t55uToken(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const FISH_OIL_SPECIES = new Set([
  'cod',
  'anchovy',
  'anchovies',
  'jack',
  'pompano',
  'smelt',
  'salmon',
  'sardine',
  'sardines',
  'mackerel',
  'herring',
  'tuna',
  'menhaden',
  'and',
]);

/** t55u: printed Fish Oil, including a species parenthesis, maps to liquid fish oil. Not the powder. Not the Supplement Facts active. */
export function isFishOilInactiveMap(name: string): boolean {
  const n = t55uToken(name);
  if (/\bpowder\b|\bliver\b|\bconcentrate\b|\bester\b/.test(n)) return false;
  if (n === 'fish oil') return true;
  if (!n.startsWith('fish oil ')) return false;
  return n.slice('fish oil '.length).split(' ').every((word) => FISH_OIL_SPECIES.has(word));
}

/** t55u: "Natural color (named color)" . Not bare natural color. Not unspecified natural colors. */
export function isNaturalColorParenthesis(name: string): boolean {
  return /^natural colou?r\s*\([^)]+\)$/i.test(name.trim().replace(/\s+/g, ' '));
}

/** t55u exact Limited strings. They count toward the t137u stack. */
export function isT55uLimitedName(name: string): boolean {
  const n = t55uToken(name);
  return n === 'natural berry flavoring' || n === 'isomalto oligosaccharides';
}

/** Exact "Carob (color)". Square brackets are a different print. */
export function isCarobColor(name: string): boolean {
  return /^carob\s*\(\s*color\s*\)$/i.test(name.trim().replace(/\s+/g, ' '));
}

/** Exact "black carrot concentrate (color)". A comma is a different print. */
export function isBlackCarrotConcentrateColor(name: string): boolean {
  const raw = name.trim().replace(/\s+/g, ' ');
  if (/,/.test(raw)) return false;
  return /^black carrot concentrate\s*\(\s*color\s*\)$/i.test(raw);
}

/** t55u Cleared strings, including the mapped aliases. */
export function isT55uClearedName(name: string): boolean {
  const n = t55uToken(name);
  return (
    isCarobColor(name)
    || isBlackCarrotConcentrateColor(name)
    || n === 'thaumatin powder'
    || n === 'non gmo almond butter'
    || n === 'sodium hyaluronate hyaluronic acid'
    || isFishOilInactiveMap(name)
    || isNaturalColorParenthesis(name)
  );
}

function t56uRaw(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** t56u: "Yellow Bees Wax" maps to Yellow Beeswax. One word stays the older row. */
export function isYellowBeesWaxSpaced(name: string): boolean {
  return /^yellow bees wax$/i.test(t56uRaw(name));
}

/** t56u: the comma print maps to black carrot concentrate (color). The no-comma string stays t55u. */
export function isBlackCarrotCommaColor(name: string): boolean {
  return /^black carrot,\s*concentrate\s*\(\s*color\s*\)$/i.test(t56uRaw(name));
}

/** t56u: this flower-extract print maps to marigold extract. Not "Marigold extract (Tagetes erecta)". */
export function isMarigoldFlowerExtract(name: string): boolean {
  return /^marigold\s*\(\s*tagetes erecta\s*\)\s*flower extract$/i.test(t56uRaw(name));
}

/** t56u: the Hyalogic anti-sticking print. Not "(to prevent sticking)". */
export function isVegetableOilAntiSticking(name: string): boolean {
  return /^vegetable oil\s*\(\s*coconut\s*,\s*canola\s*\)\s*and carnauba leaf wax\s*\(\s*for anti-sticking\s*\)$/i.test(t56uRaw(name));
}

/** t56u exact Limited string. It counts toward the t137u stack. */
export function isT56uLimitedName(name: string): boolean {
  return /^organic natural flavor\s*\(\s*organic dextrose and natural flavors\s*\)$/i.test(t56uRaw(name));
}

function t57uRaw(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** t57u exact Limited strings. The parenthesis is part of the token. They count. */
export function isT57uLimitedName(name: string): boolean {
  const raw = t57uRaw(name);
  return (
    /^organic cashew milk powder\s*\(\s*organic cashew kernel\s*,\s*organic tapioca maltodextrin\s*\)$/i.test(raw)
    || /^organic cashew nut milk powder\s*\(\s*organic cashew kernel\s*,\s*organic tapioca maltodextrin\s*\)$/i.test(raw)
  );
}

/** t57u exact Cleared strings. Not Himalayan rock salt. Not the Limited cashew-powder prints. */
export function isT57uClearedName(name: string): boolean {
  const n = t55uToken(name);
  return n === 'organic cashew kernel' || n === 'himalayan pink salt' || n === 'himalayan salt';
}

/** t56u Cleared strings, including the mapped aliases. */
export function isT56uClearedName(name: string): boolean {
  const n = t55uToken(name);
  return (
    isYellowBeesWaxSpaced(name)
    || isBlackCarrotCommaColor(name)
    || isMarigoldFlowerExtract(name)
    || isVegetableOilAntiSticking(name)
    || n === 'peruvian cacao'
    || n === 'cocoa powder'
    || n === 'organic cacao powder'
    || n === 'cashew milk powder'
  );
}

/** t50u remain-Limited strings. Not vanilla flavor. Not natural vanilla powder. */
export function isT50uRemainLimitedVanillaFlavorName(name: string): boolean {
  const n = vanillaToken(name);
  return (
    n === 'natural vanilla flavor'
    || n === 'organic natural vanilla flavor'
  );
}

export function isTapiocaMaltodextrinName(name: string): boolean {
  const n = name.trim().toLowerCase();
  return (
    n === 'tapioca maltodextrin'
    || n === 'organic tapioca maltodextrin'
    || /^organic\s+tapioca\s+maltodextrin\b/.test(n)
    || /^tapioca\s+maltodextrin\b/.test(n)
  );
}

export function t141uMeth(): string {
  return `Methodology §5 Limited (Tapioca Maltodextrin — founder lock t141u Oct 20, 2026; ${T141U_PRIOR_REEVAL}; distinct from Cleared tapioca starch and from generic maltodextrin when the panel names tapioca source).`;
}

/** §5 Caution-row tokens stored as limited must not count toward the t137u stack (t141u). */
export function isMethodologyCautionStamp(source: string | undefined): boolean {
  if (!source) return false;
  if (/Methodology §5 Caution/i.test(source)) return true;
  if (/Moderate-risk/i.test(source) && !/founder lock t138u/i.test(source)) return true;
  if (/Founder graded this SKU Caution/i.test(source)) return true;
  return false;
}

const T106U_CAUTION = new Set([
  'milk protein concentrate',
  'nonfat dry milk powder',
  'steviol glycoside',
  'natural lemon and lime flavors with other natural flavors',
  'natural peach and mango flavors with other natural flavors',
  'natural raspberry and lemon flavors with other natural flavors',
  'caramel',
  'malt sugar',
  'natural fruit flavors',
  'natural mandarin orange flavor',
  'organic lemonade flavor',
  'organic lemon flavor',
  'menthyl lactate',
]);

/** t106u Caution locks. Do not stack. Not Steviol Glycosides plural. Not Nonfat Dry Milk. Not Organic Cassava Dextrin. */
export function isT106uCautionName(name: string): boolean {
  const n = name.toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  return T106U_CAUTION.has(n);
}

function t121uToken(name: string): string {
  return name.toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
}

/** t121u exact Cleared strings. Tapioca is the bare word, not syrup, starch, maltodextrin, or dextrin. */
export function isT121uClearedName(name: string): boolean {
  const n = t121uToken(name);
  return n === 'tapioca' || n === 'fair trade natural vanilla extract';
}

/** t122e exact Cleared strings. Menthol is the bare word only when the row stores Cleared. Natural Menthol still counts. */
export function isT122eClearedName(name: string, riskLevel?: string): boolean {
  const n = t121uToken(name);
  if (n === 'organic cassava dextrin') return true;
  if (n === 'illicium verum aniseed fruit seed oil') return true;
  if (n === 'commiphora myrrha myrrh oil') return true;
  if (n === 'menthol' && riskLevel === 'cleared') return true;
  return false;
}

/** t123e exact Cleared strings. The milk-powder parenthesis is one token. */
export function isT123eClearedName(name: string): boolean {
  const n = t121uToken(name);
  return (
    n === 'organic cinnamon powder'
    || n === 'peanut flour'
    || n === 'coconut milk powder coconut milk cassava dextrin'
    || n === 'organic coconut milk powder organic coconut milk cassava dextrin'
  );
}

const T151E_CLEARED = new Set([
  'natural sweet orange flavor',
  'natural lemon flavor with other natural flavors',
  'natural dark sweet cherry flavor with other natural flavors',
  'natural grape flavor with other natural flavors',
  'natural orange flavor with other natural flavors',
  'usp alcohol',
  'pure cane alcohol',
]);

/** t151e. Exact Cleared strings. None of these stack. */
export function isT151eClearedName(name: string): boolean {
  return T151E_CLEARED.has(t121uToken(name));
}

const T45U_CAUTION = new Set([
  'potassium sorbate',
  'postassium sorbate as preservative',
]);

/** t45u. Exact Caution strings. Zero-point cap. Do not stack. The misspelling is not a different substance. */
export function isT45uCautionName(name: string): boolean {
  return T45U_CAUTION.has(t121uToken(name));
}

/** t54u. Glycyrrhiza / licorice extract is a zero-point Caution cap. Not the ammonium or dipotassium salts. */
export function isGlycyrrhizaExtractCautionName(name: string): boolean {
  const n = t121uToken(name);
  if (/\b(ammonium|monoammonium|dipotassium|deglycyrrhizinated|deglycyrrhizin)\b/.test(n)) return false;
  return /\bglycyrrhiza\b/.test(n) || /\blicorice\b/.test(n);
}

const T48U_CLEARED = new Set([
  'quik sorb ginger rhizome amla fruit capsicum fruit',
  'quik sorb ginger rhizome alma fruit capsicum fruit',
  'quik sorb ginger rhizome extract amla fruit extract capsicum fruit extract',
  'quik sorb ginger root amla extract capsicum fruit',
  'quik sorb ginger root amla fruit extract capsicum fruit',
  'quik sorb blend ginger root powder amla fruit extract cayenne fruit powder',
  'natural tangerine flavor',
]);

const T48U_CAUTION = new Set([
  'potassium sorbate as a preservative',
  'potassium sorbate as preservative',
  'potassium sorbate preservative',
]);

/** t48u. Quik-Sorb prints and Natural Tangerine Flavor do not stack. The three sorbate parentheses are a zero-point Caution cap. */
export function isT48uClearedName(name: string): boolean {
  return T48U_CLEARED.has(t121uToken(name));
}

export function isT48uCautionName(name: string): boolean {
  return T48U_CAUTION.has(t121uToken(name));
}

const T49U_CLEARED = new Set([
  'quik sorb ginger root amla extract and capsicum fruit',
  'natural vanilla flavor',
  'rosemary extract',
]);

const T49U_CAUTION = new Set([
  'potassium sorbate perservative',
]);

const T49U_LIMITED = new Set([
  'polyglycerol esters of fatty acid pge',
]);

/** t49u. The “and” Quik-Sorb, Natural Vanilla Flavor, and Rosemary Extract do not stack. The misspelled sorbate is a zero-point Caution cap. PGE counts. */
export function isT49uClearedName(name: string): boolean {
  return T49U_CLEARED.has(t121uToken(name));
}

export function isT49uCautionName(name: string): boolean {
  return T49U_CAUTION.has(t121uToken(name));
}

export function isT49uLimitedName(name: string): boolean {
  return T49U_LIMITED.has(t121uToken(name));
}

const T50U_CLEARED = new Set([
  'plain caramel color',
  'rich starch',
  'taraxacum officinale dandelion root extract',
]);

const T55U_CAUTION = new Set([
  'rheum officinale rubarb root extract',
]);

const T58U_CLEARED = new Set([
  'citrus sinensis orange peel extract',
  '60 65 certified organic ethanol',
  '80 92 by volume certified organic alcohol',
  '18 25 ethyl alcohol',
  'rebaudioside a from organic stevia rebaudiana leaf',
  'orange juice',
]);

const T58U_CAUTION = new Set([
  'silicone dioxide',
]);

/** The comma after the mark is part of this print. The normalizer drops it, so this match keeps the comma. */
export function isT58uCommaQuikSorbName(name: string): boolean {
  const raw = name.toLowerCase().replace(/®/g, '').replace(/\s+/g, ' ').trim();
  return raw === 'quik-sorb, (ginger rhizome, amla fruit, capsicum fruit)';
}

/** t58u. Exact Cleared strings. None of these stack. The comma Quik-Sorb is not the no-comma t48u string. */
export function isT58uClearedName(name: string): boolean {
  return isT58uCommaQuikSorbName(name) || T58U_CLEARED.has(t121uToken(name));
}

/** t58u. Silicone Dioxide only. Zero-point Caution cap. Not Silicon Dioxide. */
export function isT58uCautionName(name: string): boolean {
  return T58U_CAUTION.has(t121uToken(name));
}

const T59U_CLEARED = new Set([
  'orange syrup',
  'alcohol through fermentation 4 5 v v alcohol',
  '11 15 certified organic alcohol',
  'luo han guo extract',
  'quik sorb ginger rhizome alma fruit extract capsicum fruit',
  'natural orange oil',
]);

/** t59u. Exact Cleared strings. None of these stack. The Alma Fruit Extract Quik-Sorb is not the no-extract alma print. */
export function isT59uClearedName(name: string): boolean {
  return T59U_CLEARED.has(t121uToken(name));
}

const T61U_CLEARED = new Set([
  'rosemary oil antioxidant',
]);

/** t61u. This exact antioxidant print only. Not Rosemary Oil, not Rosemary Extract, not nasal rosemary oil. */
export function isT61uClearedName(name: string): boolean {
  return T61U_CLEARED.has(t121uToken(name));
}

const T66U_CLEARED = new Set([
  'usp alcohol 18 20 by volume',
  'natural blue raspberry flavor',
]);

/** t66u. These two prints only. The en dash is part of the alcohol token. Not bare USP Alcohol. Not Natural Flavors. */
export function isT66uClearedName(name: string): boolean {
  return T66U_CLEARED.has(t121uToken(name));
}

const T70U_CLEARED = new Set([
  'fruit and vegetable juice for color',
  'blue spirulina flakes',
  'green spirulina flakes',
  'spirulina extract for color',
  'spirulina extract for color flakes',
  'turmeric extract for color flakes',
  'spirulina extract for blue color flakes',
  'monk fruit',
]);

/** t70u. Exact Cleared strings. The parenthetical Spirulina Extract (for color) stays t130e. */
export function isT70uClearedName(name: string): boolean {
  const n = t121uToken(name);
  if (n === 'spirulina extract for color' && name.includes('(')) return false;
  return T70U_CLEARED.has(n);
}

/** t70u. Bare Sodium Acetate only. It counts. Not Sodium Acetate Anhydrous and not the trihydrate. */
export function isT70uLimitedName(name: string): boolean {
  return t121uToken(name) === 'sodium acetate';
}

const T83U_CLEARED = new Set([
  'tapioca vegetable gelatin capsule material',
  'cellulose vegi capsule',
  'pullulan',
  'pullulan tapioca',
  'non gmo fish gelatin capsule',
  'non gmo pullulan capsule',
  'clove bud oil',
  'cassia oil cinnamon',
  'mediterranean source black seed oil nigella sativa',
  'certified organic fair trade granulated coconut blossom nectar',
  'organic peruvian yacon syrup',
  'organic apple pectin',
  'organic citric acid from citrus fruit',
  'pomegranate concentrate',
]);

/** t83u. These exact prints only. Case is not a second token. Not bare Cassia oil, not bare citric acid, and not Organic pullulan. */
export function isT83uClearedName(name: string): boolean {
  return T83U_CLEARED.has(t121uToken(name));
}

const T86U_CLEARED = new Set([
  'non gmo oat fiber',
  'silica mineral',
  '100 beef gelatin bse free',
  'wild rosemary extract',
  'non gmo certified fish gelatin capsule',
  'vegi and fish gelatin',
  'pumpkin seed powder',
  'wild camu camu',
  'fish gelatin capsules 100 non gmo',
  'hypromellose chlorophyll capsules',
  'oregano oil p73 powder',
  'organic peruvian non gmo purple corn powder',
  'organic ceylon cinnamon powder',
  'organic purple maca powder',
  'fish gelatin',
  'organic wild true ceylon cinnamon powder',
  'organic wild true ceylon ginger powder',
  'organic tart cherry concentrate',
  'rice germ',
  'torula yeast',
  'royal jelly powder',
  'wild raw chaga',
  'organic roasted maca',
  'red sour grape',
  'cellulose vegi caps',
  'cellulose 100 gmo free',
  'organic turmeric root powder',
]);

/** t86u. These exact prints only. Case is not a second token. Not the nearby t83u, t98u, t111u, t130e, or t138e locks. */
export function isT86uClearedName(name: string): boolean {
  return T86U_CLEARED.has(t121uToken(name));
}

const T87U_CLEARED = new Set([
  'camu camu berries',
  'wild raw birch bark',
  'organic yacon root powder',
  'siberian black chaga',
  'cinnamon essential oil powder',
]);

/** t87u. These exact prints only. Case is not a second token. Not wild camu camu, not a birch-bark powder, and not wild, raw chaga. */
export function isT87uClearedName(name: string): boolean {
  return T87U_CLEARED.has(t121uToken(name));
}

const T98_CLEARED = new Set([
  'acacia gum',
  'honey',
  'olive oil',
  'grape juice concentrate',
  'carob',
  'riboflavin',
  'peppermint oil',
  'lemon essential oil',
  'essential oil of lemon grass',
  'bitter orange peel citrus aurantium essential oil',
  'molasses',
  'fructose',
]);

const T98_CAUTION = new Set([
  'potassium benzoate',
  'hydroxyproyl cellulose',
  'enteric coating cellulose and methacrylate',
]);

/**
 * November 10, 2026 founder t98. These exact prints only.
 * Not the October t98u locks. Case is not a second token.
 * A parenthesis is part of the token until it is normalized away.
 * Not wired into stack counting. Existing rows keep their stored grades.
 */
export function isT98ClearedName(name: string): boolean {
  return T98_CLEARED.has(t121uToken(name));
}

/** November 10, 2026 founder t98 Caution strings. Exact prints only. They do not stack. */
export function isT98CautionName(name: string): boolean {
  return T98_CAUTION.has(t121uToken(name));
}

const T104U_CLEARED = new Set([
  'peppermint oil',
  'lemon oil named',
  'named lemon oil as flavor',
  'organic lemon oil',
  'orange essential oil flavor',
  'essential oil of lemon grass',
  'lemon essential oil',
]);

const T104U_CAUTION = new Set([
  'potassium benzoate',
  'hydroxyproyl cellulose',
  'hydroxypropyl cellulose',
  'enteric coating cellulose and methacrylate',
  'enteric coating',
]);

const T104U_LIMITED = new Set([
  'middle chain triglycerides',
]);

/** t104u. These exact prints only. Case is not a second token. Not hydroxypropyl methylcellulose. Not bare lemon oil. Not medium chain triglycerides. */
export function isT104uClearedName(name: string): boolean {
  return T104U_CLEARED.has(t121uToken(name));
}

/** t104u Caution strings. Exact prints only. They do not stack. */
export function isT104uCautionName(name: string): boolean {
  return T104U_CAUTION.has(t121uToken(name));
}

/** t104u. The printed word is middle, not medium. It counts toward the t137u stack. */
export function isT104uLimitedName(name: string): boolean {
  return T104U_LIMITED.has(t121uToken(name));
}

const T108U_CLEARED = new Set([
  'rocky mountain artesian spring water',
  'rocky mountain spring water',
  'organic glycerine',
  'organic apple cider vinegar',
  'organic vinegar',
  'locally sourced honey',
  'organic alcohol',
  '10 organic alcohol',
]);

/** t108u. These exact prints only. Case is not a second token. <10% organic alcohol keeps the percent as part of that token. */
export function isT108uClearedName(name: string): boolean {
  return T108U_CLEARED.has(t121uToken(name));
}

const T83U_BARE_SHELL = new Set([
  'vegetable capsule',
  'vegetarian capsule',
  'vegan capsule',
  'veggie softgel',
]);

/** t83u founder answer. These four prints only. A named polymer in the same string is not this lock. */
export function isT83uBareShellLimitedName(name: string): boolean {
  return T83U_BARE_SHELL.has(t121uToken(name));
}

/** t83u founder answer. This exact oil is Avoid. It is not Hydrogenated Castor Oil. */
export function isT83uHydrogenatedPeanutOilName(name: string): boolean {
  return t121uToken(name) === 'hydrogenated peanut oil';
}

const T50U_CAUTION = new Set([
  'calicium silicate',
]);

const T50U_LIMITED = new Set([
  'microcrystaline cellulose bulking agent',
  'hydroxpropyl methyl cellulose glazing agent',
]);

/** t50u. The three Cleared strings and Calicium Silicate do not stack. The two misspelled cellulose strings count. Rheum Officinale (Rubarb) Root Extract moved to t55u. */
export function isT50uClearedName(name: string): boolean {
  return T50U_CLEARED.has(t121uToken(name));
}

/** t55u. This exact Rubarb print only. Zero-point Caution cap. No other Rheum string. */
export function isT55uCautionName(name: string): boolean {
  return T55U_CAUTION.has(t121uToken(name));
}

export function isT50uCautionName(name: string): boolean {
  return T50U_CAUTION.has(t121uToken(name));
}

export function isT50uLimitedName(name: string): boolean {
  return T50U_LIMITED.has(t121uToken(name));
}

const T150E_CLEARED = new Set([
  'natural cherry flavor',
]);

const T150E_LIMITED = new Set([
  'natural colors',
]);

/** t150e. Natural Cherry Flavor does not stack. Natural Colors counts. */
export function isT150eClearedName(name: string): boolean {
  return T150E_CLEARED.has(t121uToken(name));
}

export function isT150eLimitedName(name: string): boolean {
  return T150E_LIMITED.has(t121uToken(name));
}

const T148E_CLEARED = new Set([
  'peppermint aerial',
  'cayenne pepper',
  'cinnamon cinnamomum zeylanicum bark oil',
  'natural mint flavor',
  '18 23 by volume organic alcohol',
]);

/** t148e. Standing ladder rule. Each string is exact. None of these stack. */
export function isT148eClearedName(name: string): boolean {
  return T148E_CLEARED.has(t121uToken(name));
}

const T144E_CLEARED = new Set([
  'chlorophyll',
  'clove oil',
]);

const T144E_CAUTION = new Set([
  'hydrogenated castor oil',
]);

const T144E_LIMITED = new Set([
  'sodium coceth sulfate and peg 40 glycerol cocoate coconut fatty esters hydrogenated castor oil',
  'peg 6 caprylic capric glycerides coconut and palm oil based',
]);

/** t144e. Each parenthesis is one token. Hydrogenated Castor Oil inside the sulfate blend is not graded again. */
export function isT144eClearedName(name: string): boolean {
  return T144E_CLEARED.has(t121uToken(name));
}

export function isT144eCautionName(name: string): boolean {
  return T144E_CAUTION.has(t121uToken(name));
}

export function isT144eLimitedName(name: string): boolean {
  return T144E_LIMITED.has(t121uToken(name));
}

const T143E_CLEARED = new Set([
  'cajuput oil',
]);

const T143E_LIMITED = new Set([
  'decyl polyglucoside from glucose',
]);

/** t143e. Cajuput Oil is not Cajeput Oil. The glucose parenthesis is one token. */
export function isT143eClearedName(name: string): boolean {
  return T143E_CLEARED.has(t121uToken(name));
}

export function isT143eLimitedName(name: string): boolean {
  return T143E_LIMITED.has(t121uToken(name));
}

const T141E_CLEARED = new Set([
  'oils of peppermint',
  'cajeput',
  'eucalyptol',
  'eucalyptus globulus oil',
  'pine oil',
  'limonene',
  'linalool',
  'isoeugenol',
  'cajeput oil',
  'juniper oil',
  'wintergreen oil',
  'grape sugar',
]);

const T141E_CAUTION = new Set<string>([
]);

const T141E_LIMITED = new Set([
  'dipropylene glycol',
  'sodium cetearyl sulfate',
  'cocamidopropyl betaine coconut based foaming agent',
  'sodium coceth sulfate',
  'decyl polyglucoside',
]);

/** t141e exact strings. Cajeput is not cajeput oil. Case does not split the oil locks. */
export function isT141eClearedName(name: string): boolean {
  return T141E_CLEARED.has(t121uToken(name));
}

export function isT141eCautionName(name: string): boolean {
  return T141E_CAUTION.has(t121uToken(name));
}

export function isT141eLimitedName(name: string): boolean {
  return T141E_LIMITED.has(t121uToken(name));
}

const T139E_CLEARED = new Set([
  'adhesive crafted with 10 mg caffeine per patch',
  'adhesive crafted with 10 mg melatonin per patch',
]);

/** t139e exact Cleared phrases. Not the word Adhesive. Not the 25 mg, 15 mg, or 3 mg phrases. */
export function isT139eClearedName(name: string): boolean {
  return T139E_CLEARED.has(t121uToken(name));
}

const T138E_CLEARED = new Set([
  'organic tart cherry flavor',
  'organic apple cider',
  'organic cane alcohol 45 55 by volume',
  'organic myceliated brown rice',
  'pink salt',
  'organic stevia extract',
  'organic stevia extract reb a',
  'organic lemonade flavor powder',
  'organic blue spirulina',
  'adhesive crafted with 25 mg caffeine per patch',
  'adhesive crafted with 15 mg of caffeine per patch',
  'adhesive crafted with 3 mg melatonin per patch',
]);

const T138E_CAUTION = new Set([
  'black cohosh cimicifuga racemosa',
]);

const T138E_LIMITED = new Set([
  '2 propenoic acid 2 methyl methyl ester polymer with ethenyl acetate and 2 ethylhexyl 2 propenoate',
  'organic cane alcohol',
]);

/** t138e exact strings. The adhesive phrases are not the word Adhesive. Bare Organic Cane Alcohol is Limited (t222u) and counts. It is not the 45-55% print, which stays Cleared. */
export function isT138eClearedName(name: string): boolean {
  return T138E_CLEARED.has(t121uToken(name));
}

export function isT138eCautionName(name: string): boolean {
  return T138E_CAUTION.has(t121uToken(name));
}

export function isT138eLimitedName(name: string): boolean {
  return T138E_LIMITED.has(t121uToken(name));
}

const T136E_CLEARED = new Set([
  'organic nu flow rice hull concentrate',
]);

/** t136e. Same material as Organic Rice Fiber (Nu-FLOW®). Not that exact string. */
export function isT136eClearedName(name: string): boolean {
  return T136E_CLEARED.has(t121uToken(name));
}

const T135E_CLEARED = new Set([
  'natural passionfruit flavor',
  'natural mango flavor',
  'natural pineapple flavor',
  'natural peach flavor',
  'malted rice',
  'organic rice fiber nu flow',
]);

/** t135e exact Cleared strings. Organic Rice Fiber (Nu-FLOW®) is not bare Organic Rice Fiber. */
export function isT135eClearedName(name: string): boolean {
  return T135E_CLEARED.has(t121uToken(name));
}

const T131E_CLEARED = new Set([
  'crystallized lemon citric acid lemon oil lemon juice',
  'hibiscus extract carrot extract for color',
  'monkfruit extract',
]);

/** t131e exact Cleared strings. The parenthesis is part of the token. Monkfruit Extract is not Monk Fruit Extract. */
export function isT131eClearedName(name: string): boolean {
  return T131E_CLEARED.has(t121uToken(name));
}

const T130E_CLEARED = new Set([
  'crystallized lemon',
  'rebaudioside a stevia leaf extract',
  'spirulina extract for color',
  'bse free beef gelatin',
  'polysaccharide capsule',
  '10 13 certified organic alcohol',
  '12 15 by volume certified organic alcohol',
  '12 15 certified organic alcohol',
  '12 17 by volume certified organic alcohol',
  '12 20 certified organic alcohol',
  '15 20 by volume certified organic alcohol',
  '24 32 certified organic alcohol',
  '30 35 by volume certified organic alcohol',
  '55 60 certified organic alcohol',
  '78 92 by volume certified organic alcohol',
  '80 92 certified organic alcohol',
  'angelica archangelica root extract',
  'carbenia benedicta extract blessed thistle',
  'cassia angustifolia leaf extract senna',
  'commiphora myrrha resin extract myrrh',
  'gentiana lutea root extract gentian',
  'lavandula angustifolia lavender oil',
  'lime oil',
  'orange oil',
  'spearmint oil',
  'eucalyptus globulus leaf oil',
  'olea europaea olive fruit oil',
  'vegetable carbon color',
  'red sour grape powder',
  'rhus coriaria powder',
  'wild mediterranean oregano oil p73',
  'cumin oil',
  'fennel oil',
  'wild organic oregano oil',
  'wild organic rosemary oil',
  'extra virgin black seed oil',
  'mediterranean source black seed',
  'mediterranean source brown cumin',
  'magnolia bark extract',
  'raw organic co2 extracted chamomile',
  'raw organic co2 extracted hops',
  'quik sorb',
  'non gmo sugar',
  'malt extract',
  'royal jelly',
  'cholecalciferol',
  'magnesium chloride',
]);

const T130E_LIMITED = new Set([
  'acrylates c10 30 alkyl acrylate crosspolymer',
  'cetearyl olivate',
  'fatty acids coating agent',
  'fatty acids stabilizer',
]);

/** t130e exact strings. 80-92% Certified Organic Alcohol is not the By Volume print. That By Volume print is the t58u Cleared lock. */
export function isT130eClearedName(name: string): boolean {
  return T130E_CLEARED.has(t121uToken(name));
}

export function isT130eLimitedName(name: string): boolean {
  return T130E_LIMITED.has(t121uToken(name));
}

/** t127e exact Cleared strings. The grape parentheses are part of each one token. */
export function isT127eClearedName(name: string): boolean {
  const n = t121uToken(name);
  return (
    n === 'cinnamon powder'
    || n === 'nutmeg powder'
    || n === 'clove powder'
    || n === 'grape powder for color'
    || n === 'grape fruit powder for color'
  );
}

/** t124e exact Cleared strings. The organic cassava parenthesis is one token. */
export function isT124eClearedName(name: string): boolean {
  const n = t121uToken(name);
  return (
    n === 'organic cocoa powder'
    || n === 'organic coconut milk powder organic coconut milk organic cassava dextrin'
  );
}

/** t121u exact Caution string. Does not count toward the t137u stack. */
export function isT121uCautionName(name: string): boolean {
  return t121uToken(name) === 'natural lemon balm citrus flavor';
}

/** Names that map to METH §5 Caution rows when mis-stored as limited (not exhaustive — source stamp wins). */
export function isMethCautionIngredientName(name: string): boolean {
  const n = name.trim().toLowerCase();
  if (isPureVanillaExtractName(name)) return false;
  if (isT50uRemainLimitedVanillaFlavorName(name)) return false;
  if (isT51uLimitedName(name) || isT51uClearedName(name)) return false;
  if (isT55uLimitedName(name) || isT55uClearedName(name)) return false;
  if (isT56uLimitedName(name) || isT56uClearedName(name)) return false;
  if (isT57uLimitedName(name) || isT57uClearedName(name)) return false;
  if (isT51uCautionName(name)) return true;
  if (isT106uCautionName(name)) return true;
  if (isT121uCautionName(name)) return true;
  if (/huito extract/.test(n)) return true;
  if (n === 'natural vanilla powder') return true;
  if (/\brice flour\b/.test(n)) return true;
  if (/annatto/.test(n)) return true;
  if (/sodium lauryl sulfate|\bsls\b/.test(n)) return true;
  if (
    /^sugar$|^glucose$|^dextrose$|invert sugar|glucose syrup|corn syrup|beet sugar/.test(n)
    && !/organic cultured dextrose|tapioca dextrose/.test(n)
  ) {
    return true;
  }
  if (n === 'sugar alcohol') return true;
  if (/\bmaltitol\b|\bsorbitol\b|\bxylitol\b|\berythritol\b|\bmannitol\b|\bisomalt\b/.test(n)) {
    return true;
  }
  if (
    /\bbenzoate\b/.test(n)
    && !/polysorbate/.test(n)
    && !/sorbate\s*80|sorbate\s*60|sorbate\s*20/.test(n)
  ) {
    return true;
  }
  if (/\bpotassium benzoate\b|\bsodium benzoate\b/.test(n)) return true;
  if (/natural flavor|artificial flavor|flavor\)/.test(n) && !/^natural\s+[\w\s/&+-]+\s+flavor$/i.test(name.trim())) {
    if (n === 'natural flavors' || n === 'natural flavor') return false;
    if (n === 'organic natural flavor') return false;
    if (n === 'organic natural flavors') return false;
    if (n === 'artificial flavor' || n === 'artificial flavoring') return false;
    if (n.startsWith('natural and artificial')) return false;
    if (/^natural\s+[\w\s/&+-]+\s+flavor$/i.test(name.trim())) return false;
    return true;
  }
  if (
    /vegetable capsule|vegetarian capsule|veggie capsule|veggie softgel/.test(n)
    && !/hypromellose|hpmc|pullulan|tapioca starch/.test(n)
    && !isT83uBareShellLimitedName(name)
  ) {
    return true;
  }
  if (/iron oxide|ferric oxide|titanium dioxide|talc\b/.test(n) && !/high|avoid/i.test(n)) {
    return false;
  }
  return false;
}

/** Limited-risk rows that may remain `limited` and count toward stack when not exempt. */
export function isMethLimitedIngredientName(name: string): boolean {
  const n = name.trim().toLowerCase();
  if (isT83uBareShellLimitedName(name)) return true;
  if (isT51uLimitedName(name) || isT55uLimitedName(name) || isT56uLimitedName(name) || isT57uLimitedName(name)) return true;
  if (
    isT51uCautionName(name)
    || isT51uClearedName(name)
    || isT55uClearedName(name)
    || isT56uClearedName(name)
    || isT57uClearedName(name)
  ) return false;
  if (isTapiocaMaltodextrinName(name)) return true;
  if (n === 'ceteth-20' || n === 'ceteth 20') return true;
  if (n === 'chlorocresol') return true;
  if (/fractionated coconut and palm kernel oil/.test(n)) return true;
  if (/\bmaltodextrin\b/.test(n)) return true;
  if (/polydextrose/.test(n)) return true;
  if (/modified (corn |food )?starch|modified starch|food starch-modified|hydroxypropyl starch/.test(n)) {
    return true;
  }
  if (n === 'natural flavors' || n === 'natural flavor') return true;
  if (isT50uRemainLimitedVanillaFlavorName(name)) return true;
  if (n === 'artificial flavor' || n === 'artificial flavoring') return true;
  if (/natural and artificial flavor/.test(n) && !/s$/.test(n)) return true;
  if (/strawberry watermelon raspberry flavor/.test(n)) return true;
  if (/tapioca dextrin|tapioca powder|organic tapioca (powder|starch)|organic tapioca starch/.test(n)) {
    return true;
  }
  if (/^fructose$|organic fructose/.test(n)) return true;
  if (/rice extract/.test(n) && !/hull|bran|concentrate|protein|fiber/.test(n)) return true;
  if (/unspecified rice extract|rice extract blend/.test(n)) return true;
  if (/lemon oil/.test(n) && /flavor/.test(n)) return true;
  if (t138uFamilyLabel(name)) return true;
  if (isOralPropyleneGlycolName(name)) return true;
  if (n.replace(/[^a-z0-9]+/g, '') === 'gomct') return true;
  if (/\bmct\b|medium chain triglyceride/.test(n) && !/coconut|palm|from\s+\w+/i.test(name)) return true;
  if (n === 'triglycerides') return true;
  return false;
}

export function hasExplicitLimitedLockSource(source: string | undefined): boolean {
  if (!source) return false;
  if (/founder lock t138u|founder lock t141u/i.test(source)) return true;
  if (/MCT in a gummy — founder lock t132u/i.test(source)) return true;
  if (/Methodology §5 Limited/i.test(source) && !isMethodologyCautionStamp(source)) return true;
  return false;
}

/** §5 Caution-row names that must not stack even when a stale §5 Limited-risk stamp is on disk. */
export function isNeverStackLimitedName(name: string): boolean {
  const n = name.trim().toLowerCase();
  if (/^natural flavou?rs\s*\(/.test(n)) return false;
  if (isT83uBareShellLimitedName(name)) return false;
  if (n === 'natural flavors' || n === 'natural flavor') return false;
  if (isT50uRemainLimitedVanillaFlavorName(name)) return false;
  if (isT51uLimitedName(name) || isT55uLimitedName(name) || isT56uLimitedName(name) || isT57uLimitedName(name)) return false;
  if (n === 'artificial flavor' || n === 'artificial flavoring') return false;
  if (n === 'flavors' || n === 'flavor') return true;
  if (/\bsodium benzoate\b|\bpotassium benzoate\b/.test(n)) return true;
  if (/\bcitric acid\b|\bmalic acid\b|\btartaric acid\b/.test(n)) return true;
  if (/\bdicalcium phosphate\b|\btricalcium phosphate\b|\bsodium citrate\b/.test(n)) return true;
  if (/\bmicrocrystalline cellulose\b/.test(n)) return true;
  if (/\bdextrin\b/.test(n) && !/tapioca dextrin|maltodextrin/.test(n)) {
    if (/rice dextrin|cassava dextrin|wheat dextrin|cyclodextrin/.test(n)) return true;
    return false;
  }
  if (/\bblue spirulina\b/.test(n)) return true;
  return isMethCautionIngredientName(name);
}

const T157U_CLEARED = new Set([
  'organic oat fiber',
  'acacia',
  'molasses',
  'polyisobutylene',
  'methyl acrylate/2-ethylhexyl acrylate copolymer',
  'nonoxynol-30',
  'allulose',
  'isobutane',
  'eucalyptol',
  'mentha oil',
  'arnica montana flower extract',
  'ilex paraguariensis leaf extract',
  'rice powder',
]);

const T157U_LIMITED = new Set([
  'phosphoric acid',
  'peppermint flavor',
]);

const T157U_CAUTION = new Set([
  'lanolin alcohols',
]);

function t157uToken(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** t157u. Prior locks are not binding for these exact tokens. */
export function isT157uClearedName(name: string): boolean {
  return T157U_CLEARED.has(t157uToken(name));
}

export function isT157uLimitedName(name: string): boolean {
  return T157U_LIMITED.has(t157uToken(name));
}

export function isT157uCautionName(name: string): boolean {
  return T157U_CAUTION.has(t157uToken(name));
}

const T160U_CLEARED = new Set([
  'magnesium stearate',
  'microcrystalline cellulose',
  'stearic acid',
  'purified water',
  'glycerin',
  'citric acid',
  'gelatin',
  'hypromellose',
  'croscarmellose sodium',
  'hypromellose (cellulose) capsule',
  'sodium citrate',
  'povidone',
  'dibasic calcium phosphate',
  'malic acid',
  'sugar',
  'xanthan gum',
]);

const T160U_CAUTION = new Set([
  'silica',
  'silicon dioxide',
  'colloidal silicon dioxide',
  'modified cellulose gum',
  'calcium silicate',
]);

const T160U_LIMITED = new Set([
  'rice flour',
  'sorbitol',
  'propylene glycol',
  'sodium benzoate',
  'polysorbate 80',
  'mannitol',
  'flavor',
  'flavors',
  'alcohol',
]);

function t160uToken(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** t160u. Prior locks are not binding. Exact mixed-list tokens only. */
export function isT160uClearedName(name: string): boolean {
  return T160U_CLEARED.has(t160uToken(name));
}

export function isT160uCautionName(name: string): boolean {
  return T160U_CAUTION.has(t160uToken(name));
}

export function isT160uLimitedName(name: string): boolean {
  return T160U_LIMITED.has(t160uToken(name));
}

const T162U_CLEARED = new Set([
  'dicalcium phosphate',
  'dextrose',
  'carboxymethylcellulose sodium',
  'triethyl citrate',
  'calcium carbonate',
  'mineral oil',
  'glucose syrup',
  'sodium alginate',
  'sodium carbonate',
  'potassium hydroxide',
  'starch',
  'tartaric acid',
]);

const T162U_CAUTION = new Set([
  'carob',
  'fragrance',
]);

const T162U_LIMITED = new Set([
  'xylitol',
  'natural and artificial flavors',
  'medium chain triglycerides',
  'edetate disodium',
  'polydextrose',
  'pharmaceutical ink',
  'sodium lauryl sulfate',
  'fructose',
  'dextrin',
  'benzalkonium chloride',
  'menthol',
  'bamboo extract',
  'maltitol',
  'benzyl alcohol',
  'corn syrup',
]);

function t162uToken(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** t162u. Prior locks are not binding. Exact mixed-list tokens only. */
export function isT162uClearedName(name: string): boolean {
  return T162U_CLEARED.has(t162uToken(name));
}

export function isT162uCautionName(name: string): boolean {
  return T162U_CAUTION.has(t162uToken(name));
}

export function isT162uLimitedName(name: string): boolean {
  return T162U_LIMITED.has(t162uToken(name));
}

const T164U_CLEARED = new Set([
  'cetearyl alcohol',
  'aloe barbadensis leaf juice',
  'tocopheryl acetate',
  'tapioca dextrin',
  'hydroxyethyl cellulose',
  'beta carotene (for color)',
]);

const T164U_CAUTION = new Set([
  'sodium polyacrylate',
  'phenoxyethanol',
  'acrylates/c10-30 alkyl acrylate crosspolymer',
  'triethanolamine',
  'eucalyptus oil',
  'steareth-21',
  'polyacrylic acid',
]);

const T164U_LIMITED = new Set([
  'stevia',
  'isomalt',
  'iron oxide red',
  'simethicone',
  'sorbitol sorbitan solution',
  'alcohol denat.',
  'ammonium hydroxide',
  'isopropyl alcohol',
  'rice bran wax',
  'annatto',
  'iron oxide black',
  'sorbitan',
  'blue spirulina (for color)',
  'aloe vera gel',
  'iron oxide yellow',
  'modified corn starch',
  'organic maltodextrin',
]);

function t164uToken(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** t164u. Prior locks are not binding. Exact mixed-list tokens only. */
export function isT164uClearedName(name: string): boolean {
  return T164U_CLEARED.has(t164uToken(name));
}

export function isT164uCautionName(name: string): boolean {
  return T164U_CAUTION.has(t164uToken(name));
}

export function isT164uLimitedName(name: string): boolean {
  return T164U_LIMITED.has(t164uToken(name));
}

const T165U_CLEARED = new Set([
  'aloe barbadensis leaf extract',
  'disodium edta',
  'hydrated silica',
  'potassium bicarbonate',
  'nonfat dry milk',
  'calcium sulfate',
  'tribasic sodium phosphate',
  'carbomer homopolymer type c',
  'rosemary extract',
]);

const T165U_CAUTION = new Set([
  'ethylhexylglycerin',
  'sorbitan monooleate',
  'aminomethyl propanol',
  'dicetyl phosphate',
  'camphor',
]);

const T165U_LIMITED = new Set([
  'polysorbate 60',
  'modified food starch',
  'medium-chain triglycerides',
  'red iron oxide',
  'yellow iron oxide',
  'glucose',
  'carmine',
  'methacrylic acid copolymer',
  'benzoic acid',
  'organic pea starch',
  'annatto extract (color)',
  'corn syrup solids',
  'ferric oxide yellow',
  'sorbitol solution',
  'sugar spheres',
]);

function t165uToken(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** t165u. Prior locks are not binding. Exact mixed-list tokens only. */
export function isT165uClearedName(name: string): boolean {
  return T165U_CLEARED.has(t165uToken(name));
}

export function isT165uCautionName(name: string): boolean {
  return T165U_CAUTION.has(t165uToken(name));
}

export function isT165uLimitedName(name: string): boolean {
  return T165U_LIMITED.has(t165uToken(name));
}

const T166U_CLEARED = new Set([
  'silicon dioxide (silica)',
  'quik-sorb® (ginger rhizome, amla fruit, capsicum fruit)',
  'trisodium citrate',
  'boric acid',
  'orange juice concentrate',
  'organic rice flour',
  'beta-carotene (for color)',
]);

const T166U_CAUTION = new Set([
  'ceteth-20 phosphate',
  'steareth-2',
  'c30-45 alkyl cetearyl dimethicone crosspolymer',
  'caprylyl methicone',
  'clove oil',
  'hydroxyacetophenone',
]);

const T166U_LIMITED = new Set([
  'organic annatto extract (color)',
  'sd alcohol 40-b',
  // Superseded for new lookups by the sunflower seed oil form-split lock. applyT166uRow still uses this grade so existing rows are not regraded.
  'sunflower seed oil',
  'trolamine',
  'annatto seed extract (color)',
  'dextrates',
  'paraffin',
  'polyoxyl 20 cetostearyl ether',
  'artificial flavor',
  'caprylyl glycol',
  'edible ink',
  'sorbitol sorbitan',
  'black iron oxide',
  'caprylic/capric triglyceride',
  'ferric oxide red',
  'spirulina extract (color)',
  'steviol glycoside',
]);

function t166uToken(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** t166u. Prior locks are not binding. Exact mixed-list tokens only. */
export function isT166uClearedName(name: string): boolean {
  return T166U_CLEARED.has(t166uToken(name));
}

export function isT166uCautionName(name: string): boolean {
  return T166U_CAUTION.has(t166uToken(name));
}

export function isT166uLimitedName(name: string): boolean {
  return T166U_LIMITED.has(t166uToken(name));
}

const T167U_CLEARED = new Set([
  'chamomilla recutita (matricaria) flower extract',
  'cocoyl caprylocaprate',
  'glycerol monostearate',
  'isohexadecane',
  'monobasic sodium phosphate',
  'natural vanilla flavor',
  'turmeric',
  'zinc oxide',
  'cetyl palmitate',
  'isopropyl palmitate',
  'quik-sorb® (ginger rhizome, alma fruit, capsicum fruit)',
  'calendula officinalis flower extract',
  'organic tapioca starch',
]);

const T167U_CAUTION = new Set([
  'hydroxyethyl acrylate/sodium acryloyldimethyl taurate copolymer',
  'aluminum glycinate',
  'dihydroxyaluminum aminoacetate',
  'rosemary oil',
  'aluminum hydroxide',
  'aminomethylpropanol',
  'diazolidinyl urea',
  'natural mixed berry flavor',
]);

const T167U_LIMITED = new Set([
  'dextrose excipient',
  'erythritol',
  'lanolin',
  'light mineral oil',
  'strong ammonia solution',
  'iron oxide',
  'spirulina extract',
  'annatto extract',
  'polyvinyl acetate phthalate',
]);

function t167uToken(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** t167u. Prior locks are not binding. Exact mixed-list tokens only. */
export function isT167uClearedName(name: string): boolean {
  return T167U_CLEARED.has(t167uToken(name));
}

export function isT167uCautionName(name: string): boolean {
  return T167U_CAUTION.has(t167uToken(name));
}

export function isT167uLimitedName(name: string): boolean {
  return T167U_LIMITED.has(t167uToken(name));
}

const T169U_CLEARED = new Set([
  '4-t-butylcyclohexanol',
  'aloe',
  'farnesol',
  'himalayan rock salt',
  'non-gmo citric acid',
  'organic vanilla flavor',
  'styrene-isoprene-styrene block copolymer',
  'vitamin e acetate',
  'aluminum silicate',
]);

const T169U_CAUTION = new Set([
  'sodium pyruvate',
  'cajuput oil',
  'lanolin alcohol',
  'thymol',
  'vanillyl butyl ether',
]);

const T169U_LIMITED = new Set([
  'rebaudioside a',
  'ammonium glycyrrhizin',
  'beta-carotene',
  'dextrose anhydrous',
  'ethyl acetate',
  'iron oxide ochre',
  'modified cellulose',
  'tapioca dextrose',
  'acetone',
  'annatto (color)',
  'beta carotene',
  'grain alcohol',
  'mono- and diglycerides',
  'octyldodecanol',
]);

function t169uToken(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** t169u. Prior locks are not binding. Exact mixed-list tokens only. */
export function isT169uClearedName(name: string): boolean {
  return T169U_CLEARED.has(t169uToken(name));
}

export function isT169uCautionName(name: string): boolean {
  return T169U_CAUTION.has(t169uToken(name));
}

export function isT169uLimitedName(name: string): boolean {
  return T169U_LIMITED.has(t169uToken(name));
}

const T170U_CLEARED = new Set([
  'silica (silicon dioxide)',
  'silicon dioxide (colloidal)',
  'sodium copper chlorophyllin',
  '3-((l-menthyl)oxy)propane-1,2-diol (menthoxypropanediol)',
  'citrate salt',
  'disodium edetate',
  'frankincense / boswellia oil',
  'isopulegol',
  'menthyl ethylamido oxalate',
  'natural lemon flavor with other natural flavors',
  'natural orange flavor with other natural flavors',
  'organic brown rice flour',
  'pentaerythrityl tetra-di-t-butyl hydroxyhydrocinnamate',
  'sodium cetearyl sulfate',
]);

const T170U_CAUTION = new Set([
  'dimethyl isosorbide',
  'sorbitan oleate',
  'sorbitan sesquioleate',
]);

const T170U_LIMITED = new Set([
  'oleoresin turmeric',
  'simethicone emulsion',
  'sodium lauryl sulphate',
  'carbomer interpolymer type a',
  'colloidal silica',
  'cyclomethicone',
  'ferrosoferric oxide',
  'lime oil',
  'natural color',
  'polyvinyl acetate',
  'sd alcohol 38-b',
  'sodium lauroyl sarcosinate',
]);

function t170uToken(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** t170u. Prior locks are not binding. Exact mixed-list tokens only. */
export function isT170uClearedName(name: string): boolean {
  return T170U_CLEARED.has(t170uToken(name));
}

export function isT170uCautionName(name: string): boolean {
  return T170U_CAUTION.has(t170uToken(name));
}

export function isT170uLimitedName(name: string): boolean {
  return T170U_LIMITED.has(t170uToken(name));
}

const T171U_CLEARED = new Set([
  'terpene resin',
  'tert-butyl alcohol',
  'thymus mastichina flowering-top oil',
  'decyl glucoside',
  'glyceryl stearate citrate',
  'lavandula angustifolia (lavender) oil',
  'menthoxypropanediol',
  'menthyl lactate',
  'natural citrus extract',
  'organic rice meal',
  'retinyl palmitate',
  'spearmint oil',
  'white rice flour',
]);

const T171U_CAUTION = new Set([
  'thyme oil',
  'ceteareth-20',
  'silicon',
]);

const T171U_LIMITED = new Set([
  'vanilla flavor',
  'capsaicin',
  'methacrylic acid copolymer type c',
  'organic beet sugar',
  'propane',
]);

function t171uToken(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** t171u. Prior locks are not binding. Exact mixed-list tokens only. */
export function isT171uClearedName(name: string): boolean {
  return T171U_CLEARED.has(t171uToken(name));
}

export function isT171uCautionName(name: string): boolean {
  return T171U_CAUTION.has(t171uToken(name));
}

export function isT171uLimitedName(name: string): boolean {
  return T171U_LIMITED.has(t171uToken(name));
}

/** Newest t160u–t171u list that names this token. A later Cleared or Caution list wins. */
export function countingLimitedLockMark(name: string): string | undefined {
  if (/^royal jelly$/i.test(name.trim())) return 't316u';
  if (/^sodium benzoate \(for freshness\)$/i.test(name.trim())) return 't317u';
  if (/^rice,? powder$/i.test(name.trim())) return 't299u';
  const rounds: Array<{ mark: string; limited: boolean; other: boolean }> = [
    { mark: 't171u', limited: isT171uLimitedName(name), other: isT171uClearedName(name) || isT171uCautionName(name) },
    { mark: 't170u', limited: isT170uLimitedName(name), other: isT170uClearedName(name) || isT170uCautionName(name) },
    { mark: 't169u', limited: isT169uLimitedName(name), other: isT169uClearedName(name) || isT169uCautionName(name) },
    { mark: 't167u', limited: isT167uLimitedName(name), other: isT167uClearedName(name) || isT167uCautionName(name) },
    { mark: 't166u', limited: isT166uLimitedName(name), other: isT166uClearedName(name) || isT166uCautionName(name) },
    { mark: 't165u', limited: isT165uLimitedName(name), other: isT165uClearedName(name) || isT165uCautionName(name) },
    { mark: 't164u', limited: isT164uLimitedName(name), other: isT164uClearedName(name) || isT164uCautionName(name) },
    { mark: 't162u', limited: isT162uLimitedName(name), other: isT162uClearedName(name) || isT162uCautionName(name) },
    { mark: 't160u', limited: isT160uLimitedName(name), other: isT160uClearedName(name) || isT160uCautionName(name) },
  ];
  for (const round of rounds) {
    if (round.limited) return round.mark;
    if (round.other) return undefined;
  }
  return undefined;
}

/** Dec 17, 2026. Beta-carotene printed only as a color. Bare beta carotene is not this. */
export function isColorOnlyBetaCarotene(name: string): boolean {
  const n = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!/^beta carotene\b/.test(n) || /\bvitamin\b/.test(n)) return false;
  return n === 'beta carotene color'
    || n === 'beta carotene coloring'
    || n === 'beta carotene colour'
    || n === 'beta carotene colouring'
    || n === 'beta carotene for color'
    || n === 'beta carotene for coloring'
    || n === 'beta carotene for colour'
    || n === 'beta carotene for colouring'
    || n === 'beta carotene as a color additive'
    || n === 'beta carotene as a colour additive'
    || n === 'beta carotene as color'
    || n === 'beta carotene as colour';
}

/** t332u. Vitamin A printed as beta carotene is the vitamin source, not the color lock. */
export function isVitaminAFromBetaCarotene(name: string): boolean {
  const n = name.trim().toLowerCase();
  if (/\b(color|colour|for color|for colour)\b/.test(n)) return false;
  return /\bvitamin\s*a\b/.test(n) && /beta[-\s]?carotene/.test(n);
}

export function ingredientCountsTowardLimitedStack(ingredient: IngredientFlag): boolean {
  if (isVitaminAFromBetaCarotene(ingredient.name)) return false;
  if (isColorOnlyBetaCarotene(ingredient.name)) return false;
  // t162u / t544u. Xylitol is Limited and counts. A bare "Methodology §5 Limited"
  // stamp does not carry the t162u mark, and the sugar-alcohol caution row would
  // otherwise drop the count on a brand page that returns before t162u.
  if (ingredient.riskLevel === 'limited' && ingredient.name.trim().toLowerCase().replace(/\s+/g, ' ') === 'xylitol') {
    return !ingredient.stackCountExempt;
  }
  if (/founder lock t317u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t316u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t315u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t314u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t312u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t310u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t308u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t307u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t304u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t303u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t301u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t300u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t299u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t296u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t295u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t292u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t289u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t286u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t283u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t280u/i.test(ingredient.source ?? '')) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (/founder lock t171u/i.test(ingredient.source ?? '')) {
    if (isT171uLimitedName(ingredient.name)) {
      return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
    }
    if (isT171uClearedName(ingredient.name) || isT171uCautionName(ingredient.name)) return false;
  }
  if (/founder lock t170u/i.test(ingredient.source ?? '')) {
    if (isT170uLimitedName(ingredient.name)) {
      return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
    }
    if (isT170uClearedName(ingredient.name) || isT170uCautionName(ingredient.name)) return false;
  }
  if (/founder lock t169u/i.test(ingredient.source ?? '')) {
    if (isT169uLimitedName(ingredient.name)) {
      return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
    }
    if (isT169uClearedName(ingredient.name) || isT169uCautionName(ingredient.name)) return false;
  }
  if (/founder lock t167u/i.test(ingredient.source ?? '')) {
    if (isT167uLimitedName(ingredient.name)) {
      return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
    }
    if (isT167uClearedName(ingredient.name) || isT167uCautionName(ingredient.name)) return false;
  }
  if (/founder lock t166u/i.test(ingredient.source ?? '')) {
    if (isT166uLimitedName(ingredient.name)) {
      return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
    }
    if (isT166uClearedName(ingredient.name) || isT166uCautionName(ingredient.name)) return false;
  }
  if (/founder lock t165u/i.test(ingredient.source ?? '')) {
    if (isT165uLimitedName(ingredient.name)) {
      return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
    }
    if (isT165uClearedName(ingredient.name) || isT165uCautionName(ingredient.name)) return false;
  }
  if (/founder lock t164u/i.test(ingredient.source ?? '')) {
    if (isT164uLimitedName(ingredient.name)) {
      return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
    }
    if (isT164uClearedName(ingredient.name) || isT164uCautionName(ingredient.name)) return false;
  }
  if (/founder lock t162u/i.test(ingredient.source ?? '')) {
    if (isT162uLimitedName(ingredient.name)) {
      return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
    }
    if (isT162uClearedName(ingredient.name) || isT162uCautionName(ingredient.name)) return false;
  }
  if (/founder lock t160u/i.test(ingredient.source ?? '')) {
    if (isT160uLimitedName(ingredient.name)) {
      return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
    }
    if (isT160uClearedName(ingredient.name) || isT160uCautionName(ingredient.name)) return false;
  }
  if (isT157uLimitedName(ingredient.name)) {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (isT157uClearedName(ingredient.name) || isT157uCautionName(ingredient.name)) return false;
  if (ingredient.stackCountExempt) return false;
  if (isT83uClearedName(ingredient.name)) return false;
  if (isT86uClearedName(ingredient.name)) return false;
  if (isT87uClearedName(ingredient.name)) return false;
  if (isT104uLimitedName(ingredient.name)) return ingredient.riskLevel === 'limited';
  if (isT104uClearedName(ingredient.name) || isT104uCautionName(ingredient.name)) return false;
  if (isT108uClearedName(ingredient.name)) return false;
  if (isT83uBareShellLimitedName(ingredient.name)) return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  if (isT83uHydrogenatedPeanutOilName(ingredient.name)) return false;
  if (isT70uLimitedName(ingredient.name)) return true;
  if (isT70uClearedName(ingredient.name)) return false;
  if (isPureVanillaExtractName(ingredient.name)) return false;
  if (isT121uClearedName(ingredient.name) || isT121uCautionName(ingredient.name)) return false;
  if (isT122eClearedName(ingredient.name, ingredient.riskLevel)) return false;
  if (isT123eClearedName(ingredient.name)) return false;
  if (isT124eClearedName(ingredient.name)) return false;
  if (isT127eClearedName(ingredient.name)) return false;
  if (isT130eClearedName(ingredient.name)) return false;
  if (isT136eClearedName(ingredient.name)) return false;
  if (isT135eClearedName(ingredient.name)) return false;
  if (isT151eClearedName(ingredient.name)) return false;
  if (isT45uCautionName(ingredient.name)) return false;
  if (isGlycyrrhizaExtractCautionName(ingredient.name)) return false;
  if (isT48uClearedName(ingredient.name) || isT48uCautionName(ingredient.name)) return false;
  if (isT49uClearedName(ingredient.name) || isT49uCautionName(ingredient.name)) return false;
  if (isT50uClearedName(ingredient.name) || isT50uCautionName(ingredient.name)) return false;
  if (isT55uCautionName(ingredient.name)) return false;
  if (isT58uClearedName(ingredient.name) || isT58uCautionName(ingredient.name)) return false;
  if (isT59uClearedName(ingredient.name)) return false;
  if (isT61uClearedName(ingredient.name)) return false;
  if (isT66uClearedName(ingredient.name)) return false;
  if (isT150eClearedName(ingredient.name)) return false;
  if (isT148eClearedName(ingredient.name)) return false;
  if (isT144eClearedName(ingredient.name)) return false;
  if (isT144eCautionName(ingredient.name)) return false;
  if (isT143eClearedName(ingredient.name)) return false;
  if (isT141eClearedName(ingredient.name)) return false;
  if (isT141eCautionName(ingredient.name)) return false;
  if (isT139eClearedName(ingredient.name)) return false;
  if (isT138eClearedName(ingredient.name)) return false;
  if (isT138eCautionName(ingredient.name)) return false;
  if (isT131eClearedName(ingredient.name)) return false;
  if (
    isT51uClearedName(ingredient.name)
    || isT55uClearedName(ingredient.name)
    || isT56uClearedName(ingredient.name)
    || isT57uClearedName(ingredient.name)
  ) return false;
  if (isT54uClearedFlavorName(ingredient.name)) return false;
  if (ingredient.riskLevel !== 'limited') return false;
  if (isT49uLimitedName(ingredient.name)) return true;
  if (isT50uLimitedName(ingredient.name)) return true;
  if (isT150eLimitedName(ingredient.name)) return true;
  if (isT144eLimitedName(ingredient.name)) return true;
  if (isT143eLimitedName(ingredient.name)) return true;
  if (isT141eLimitedName(ingredient.name)) return true;
  if (isT138eLimitedName(ingredient.name)) return true;
  if (isT130eLimitedName(ingredient.name)) return true;
  if (
    isT54uLimitedFlavorName(ingredient.name)
    && /t54u natural-flavor rule/i.test(ingredient.source ?? '')
  ) {
    return true;
  }
  if (isSiliconDioxideStackExempt(ingredient.name)) return false;

  const src = ingredient.source ?? '';
  if (isMethodologyCautionStamp(src)) return false;
  if (ingredient.name.trim().toLowerCase() === 'natural flavors (lemon oil, ginger extract)') {
    return ingredient.riskLevel === 'limited' && !ingredient.stackCountExempt;
  }
  if (isNeverStackLimitedName(ingredient.name)) {
    if (t138uFamilyLabel(ingredient.name) && /founder lock t138u/i.test(src)) {
      // fall through — this tab is the t138u Limited token
    } else if (isOralPropyleneGlycolName(ingredient.name) && /founder lock t138u/i.test(src)) {
      // fall through
    } else {
      return false;
    }
  }

  if (/founder lock t141u/i.test(src) && isTapiocaMaltodextrinName(ingredient.name)) return true;
  if (/founder lock t138u/i.test(src) && (t138uFamilyLabel(ingredient.name) || isOralPropyleneGlycolName(ingredient.name))) {
    return true;
  }
  if (/MCT in a gummy — founder lock t132u/i.test(src)) return true;
  if (/Methodology §5 Limited/i.test(src)) return true;

  if (t138uFamilyLabel(ingredient.name)) return true;
  if (isOralPropyleneGlycolName(ingredient.name) && !isTopicalPgSource(src)) return true;
  if (isTapiocaMaltodextrinName(ingredient.name)) return true;
  if (isMethLimitedIngredientName(ingredient.name)) return true;

  return false;
}

function isTopicalPgSource(src: string): boolean {
  const s = src.toLowerCase();
  return (
    s.includes('topical form')
    || s.includes('nasal spray')
    || s.includes('does not score on this nasal')
    || s.includes('pgnasal')
  );
}

/** Demote mis-stored `limited` Caution tokens to moderate + stackCountExempt (t141u). */
export function shouldDemoteFalseLimited(ingredient: IngredientFlag): boolean {
  if (isVitaminAFromBetaCarotene(ingredient.name)) return false;
  if (ingredient.riskLevel !== 'limited') return false;
  if (ingredient.stackCountExempt) return false;
  if (isSiliconDioxideStackExempt(ingredient.name)) return false;
  if (ingredient.name.trim().toLowerCase() === 'natural flavors (lemon oil, ginger extract)') return false;
  const src = ingredient.source ?? '';
  if (isNeverStackLimitedName(ingredient.name)) {
    if (t138uFamilyLabel(ingredient.name) && /founder lock t138u/i.test(src)) {
      return false;
    }
    if (isOralPropyleneGlycolName(ingredient.name) && /founder lock t138u/i.test(src)) {
      return false;
    }
    return true;
  }
  return !ingredientCountsTowardLimitedStack(ingredient);
}
