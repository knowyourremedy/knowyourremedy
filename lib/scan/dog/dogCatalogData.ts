import ingredientFile from '@/data/dog/dog-ingredients.json';
import productFile from '@/data/dog/dog-products.json';
import {
  bindDogCatalog,
  type DogCatalogPayload,
  type DogIngredient,
  type DogProduct,
} from '@/lib/scan/dog/dogCatalog';

type IngredientFile = {
  ingredients: Array<DogIngredient & { evidence?: unknown; productCount?: number; lockStatus?: string; ambiguousAliases?: string[] }>;
  standingRuleCards: Array<DogIngredient & { standingRule?: string; productCount?: number }>;
};

type ProductFile = {
  products: Array<DogProduct & { species?: string; productUrl?: string; ingredientListStatus?: string; realReasonUsableSubstances?: unknown; stack3Applied?: unknown }>;
  doseCheck: { limitsPer1000kcalME: Record<string, number>; organicSeleniumLimitMg: number };
};

function stripIngredient(row: IngredientFile['ingredients'][number]): DogIngredient {
  return {
    id: row.id,
    canonicalName: row.canonicalName,
    displayName: row.displayName,
    aliases: row.aliases ?? [],
    grade: row.grade,
    marker: row.marker ?? null,
    blocksGrading: row.blocksGrading === true || row.grade === 'Not rated yet',
    mappedTo: row.mappedTo ?? null,
    stack3: row.stack3 ?? { substanceKey: null, realReasonUsable: false, realReason: null },
    card: row.card,
  };
}

function stripProduct(row: ProductFile['products'][number]): DogProduct {
  return {
    id: row.id,
    brand: row.brand,
    name: row.name,
    form: row.form ?? null,
    sizeOrCount: row.sizeOrCount ?? null,
    category: row.category ?? null,
    barcode: row.barcode ?? null,
    barcodeCounts: row.barcodeCounts ?? null,
    barcodeCountNumbers: row.barcodeCountNumbers ?? null,
    barcodeSourceUrls: row.barcodeSourceUrls ?? null,
    ingredientListStatus: row.ingredientListStatus ?? null,
    imageUrl: row.imageUrl ?? null,
    isBrandMark: row.isBrandMark === true,
    ingredientsVerbatim: row.ingredientsVerbatim ?? '',
    ingredients: row.ingredients ?? [],
    grade: row.grade,
    gradeBeforeDoseCheck: row.gradeBeforeDoseCheck,
    why: row.why ?? '',
    marker: row.marker ?? null,
    markedIngredients: row.markedIngredients ?? [],
    notRatedIngredients: row.notRatedIngredients ?? [],
    doseCheck: row.doseCheck ?? null,
  };
}

export function dogCatalogPayload(): DogCatalogPayload {
  const ingredients = ingredientFile as unknown as IngredientFile;
  const products = productFile as unknown as ProductFile;
  return {
    ingredients: ingredients.ingredients.map(stripIngredient),
    standingRuleCards: ingredients.standingRuleCards.map(stripIngredient),
    products: products.products.map(stripProduct),
    doseLimits: products.doseCheck.limitsPer1000kcalME,
    organicSeleniumLimit: products.doseCheck.organicSeleniumLimitMg,
  };
}

export function bindDogCatalogFromFiles(): void {
  bindDogCatalog(dogCatalogPayload());
}
