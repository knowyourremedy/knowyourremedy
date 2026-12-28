import ingredientFile from '@/data/dog/dog-ingredients.json';
import productFile from '@/data/dog/dog-products.json';

export type DogGrade = 'Clean' | 'Usable' | 'Not clean' | 'Not rated yet';

export type DogSource = { label: string; name: string; url: string; urlStatus?: string };

export type DogIngredient = {
  id: string;
  canonicalName: string;
  displayName: string;
  aliases: string[];
  grade: DogGrade;
  marker: string | null;
  blocksGrading: boolean;
  mappedTo: string | null;
  stack3: { substanceKey: string | null; realReasonUsable: boolean; realReason: string | null };
  card: {
    role: string;
    whatItIs: string;
    risks: string[];
    why: string;
    doseNote: string | null;
    opacityNote: string | null;
    flagNote: string | null;
    sources: DogSource[];
  };
};

export type DogDoseGroup = {
  worstNutrient: string;
  percentOfLimit: number;
  gradeAfterDoseCheck: DogGrade;
  evaluatedAtLb: number;
};

export type DogProduct = {
  id: string;
  brand: string;
  name: string;
  form: string | null;
  sizeOrCount: string | null;
  category: string | null;
  ingredientsVerbatim: string;
  ingredients: { canonicalName: string; id: string }[];
  grade: DogGrade;
  gradeBeforeDoseCheck: DogGrade;
  why: string;
  marker: string | null;
  markedIngredients: string[];
  notRatedIngredients: string[];
  doseCheck: null | {
    amountsPerServing: Record<string, number>;
    organicSelenium: boolean;
    servingsPerDayByWeightGroup: Record<string, { atLb: number; servingsPerDay: number; basis: string }[]>;
    previouslyComputedByWeightGroup: Record<string, DogDoseGroup>;
  };
};

type IngredientFile = { ingredients: DogIngredient[]; standingRuleCards: DogIngredient[] };
type ProductFile = { products: DogProduct[]; doseCheck: { limitsPer1000kcalME: Record<string, number>; organicSeleniumLimitMg: number } };

const ingredients = ingredientFile as unknown as IngredientFile;
const products = productFile as unknown as ProductFile;

export const DOG_INGREDIENTS = ingredients.ingredients;
export const DOG_STANDING_CARD = ingredients.standingRuleCards[0];
export const DOG_PRODUCTS = products.products;
export const DOG_DOSE_LIMITS = products.doseCheck.limitsPer1000kcalME;
export const DOG_ORGANIC_SELENIUM_LIMIT = products.doseCheck.organicSeleniumLimitMg;

export function dogIngredientById(id: string): DogIngredient | undefined {
  return DOG_INGREDIENTS.find((row) => row.id === id);
}

export function dogProductById(id: string): DogProduct | undefined {
  return DOG_PRODUCTS.find((row) => row.id === id);
}

export function normalizeDogName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[()]/g, ' ')
    .replace(/[^\p{L}\p{N}+]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const LOCKS = new Map<string, DogIngredient>();
for (const row of DOG_INGREDIENTS) {
  const canonical = normalizeDogName(row.canonicalName);
  if (canonical) LOCKS.set(canonical, row);
}
for (const row of DOG_INGREDIENTS) {
  for (const name of row.aliases) {
    const key = normalizeDogName(name);
    if (key && !LOCKS.has(key)) LOCKS.set(key, row);
  }
}
for (const name of DOG_STANDING_CARD.aliases) {
  const key = normalizeDogName(name);
  if (key && !LOCKS.has(key)) LOCKS.set(key, DOG_STANDING_CARD);
}

export function lookupDogIngredient(name: string): DogIngredient | null {
  return LOCKS.get(normalizeDogName(name)) ?? null;
}

export function dogCatalogMatch(productName: string): DogProduct | null {
  const key = normalizeDogName(productName);
  if (!key) return null;
  return DOG_PRODUCTS.find((product) => normalizeDogName(product.name) === key || normalizeDogName(`${product.brand} ${product.name}`) === key) ?? null;
}
