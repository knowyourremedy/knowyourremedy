import type { DogCatalogPayload, DogProduct } from '@/lib/scan/dog/dogCatalog';
import { dogCatalogMatch, dogProductByBarcode } from '@/lib/scan/dog/dogCatalog';
import { dogDoseCheckFromLines, gradeDogLabelLines } from '@/lib/scan/dog/dogGrade';

export type DogCatalogRow = {
  id: string;
  published: boolean;
  overlay_of: string | null;
  brand: string;
  name: string;
  form: string | null;
  size_or_count: string | null;
  category: string | null;
  barcode: string | null;
  barcode_counts: Record<string, string> | null;
  barcode_count_numbers: Record<string, number> | null;
  image_url: string | null;
  ingredients_verbatim: string;
  ingredients: { canonicalName: string; id: string }[];
  grade: DogProduct['grade'];
  grade_before_dose_check: DogProduct['grade'];
  why: string;
  dose_check: DogProduct['doseCheck'];
};

export type DogPublishInput = {
  brand: string;
  name: string;
  barcode: string;
  form: string;
  sizeOrCount: string;
  category: string;
  lines: string[];
  frontPath: string | null;
  addBarcodeTo?: string | null;
  forceNew?: boolean;
};

function digits(value: string): string {
  return value.replace(/\D/g, '');
}

function countNumber(value: string): number | null {
  const match = value.match(/\d+/);
  return match ? Number(match[0]) : null;
}

export function rowToDogProduct(row: DogCatalogRow): DogProduct {
  return {
    id: row.id,
    brand: row.brand,
    name: row.name,
    form: row.form,
    sizeOrCount: row.size_or_count,
    category: row.category,
    barcode: row.barcode,
    barcodeCounts: row.barcode_counts,
    barcodeCountNumbers: row.barcode_count_numbers,
    ingredientListStatus: 'OK',
    imageUrl: row.image_url,
    isBrandMark: false,
    ingredientsVerbatim: row.ingredients_verbatim,
    ingredients: row.ingredients ?? [],
    grade: row.grade,
    gradeBeforeDoseCheck: row.grade_before_dose_check,
    why: row.why,
    marker: null,
    markedIngredients: [],
    notRatedIngredients: [],
    doseCheck: row.dose_check,
  };
}

function appendBarcode(product: DogProduct, barcode: string, sizeOrCount: string): DogProduct {
  const code = digits(barcode);
  const tokens = new Set((product.barcode ?? '').split(/\s+/).filter(Boolean));
  tokens.add(code);
  const counts = { ...(product.barcodeCounts ?? {}) };
  const numbers = { ...(product.barcodeCountNumbers ?? {}) };
  if (sizeOrCount.trim()) counts[code] = sizeOrCount.trim();
  const amount = countNumber(sizeOrCount);
  if (amount != null) numbers[code] = amount;
  return {
    ...product,
    barcode: [...tokens].join(' '),
    barcodeCounts: counts,
    barcodeCountNumbers: numbers,
  };
}

export function mergeDogCatalogRows(payload: DogCatalogPayload, rows: DogCatalogRow[]): DogCatalogPayload {
  const products = payload.products.map((product) => ({ ...product }));
  const byId = new Map(products.map((product, index) => [product.id, index]));
  for (const row of rows) {
    if (!row.published) continue;
    if (row.overlay_of) {
      const index = byId.get(row.overlay_of);
      if (index == null || !row.barcode) continue;
      products[index] = appendBarcode(products[index], row.barcode, row.size_or_count ?? '');
      continue;
    }
    const product = rowToDogProduct(row);
    const index = byId.get(product.id);
    if (index == null) {
      byId.set(product.id, products.length);
      products.push(product);
    } else {
      products[index] = product;
    }
  }
  return { ...payload, products };
}

export function dogPublishMatch(input: { barcode: string; brand: string; name: string; form: string; sizeOrCount: string }) {
  return dogProductByBarcode(input.barcode) ?? dogCatalogMatch({
    barcode: input.barcode,
    brand: input.brand,
    productName: input.name,
    form: input.form,
    count: input.sizeOrCount,
  });
}

export function dogPublishBlock(input: DogPublishInput): string | null {
  if (!input.brand.trim()) return 'Brand is missing';
  if (!input.name.trim()) return 'Product name is missing';
  if (digits(input.barcode).length < 8) return 'Barcode is missing';
  if (!input.form.trim()) return 'Form is missing';
  if (!input.sizeOrCount.trim()) return 'Size or count is missing';
  if (!input.category.trim()) return 'Category is missing';
  if (!input.frontPath) return 'Front photo is missing';
  if (input.lines.length === 0) return 'Ingredient lines are missing';
  const graded = gradeDogLabelLines(input.lines);
  if (graded.blocked || graded.grade === 'Not rated yet') {
    return `Not rated yet: ${graded.unknown.join(', ') || 'the ingredient list'}`;
  }
  const match = dogPublishMatch(input);
  if (input.forceNew && dogProductByBarcode(input.barcode)) {
    return 'That barcode is already on a catalog product.';
  }
  if (match && !input.forceNew && input.addBarcodeTo !== match.id) {
    return `This matches ${match.name}. Add the barcode to that product.`;
  }
  if (input.addBarcodeTo && match && match.id !== input.addBarcodeTo) {
    return 'That barcode belongs to a different product.';
  }
  if (input.addBarcodeTo && !match) {
    const existing = dogPublishMatch({ ...input, barcode: '' });
    if (!existing || existing.id !== input.addBarcodeTo) return 'Pick the existing product and size.';
  }
  return null;
}

export function dogProductFromPublish(input: DogPublishInput, id: string, imageUrl: string | null): DogProduct {
  const graded = gradeDogLabelLines(input.lines);
  const code = digits(input.barcode);
  const amount = countNumber(input.sizeOrCount);
  return {
    id,
    brand: input.brand.trim(),
    name: input.name.trim(),
    form: input.form.trim(),
    sizeOrCount: input.sizeOrCount.trim(),
    category: input.category.trim(),
    barcode: code,
    barcodeCounts: { [code]: input.sizeOrCount.trim() },
    barcodeCountNumbers: amount == null ? null : { [code]: amount },
    ingredientListStatus: 'OK',
    imageUrl,
    isBrandMark: false,
    ingredientsVerbatim: input.lines.join(', '),
    ingredients: graded.rows.map((row) => ({ canonicalName: row.canonicalName, id: row.id })),
    grade: graded.grade,
    gradeBeforeDoseCheck: graded.grade,
    why: graded.rows.length ? `Graded from the confirmed label. Base grade ${graded.grade}.` : '',
    marker: null,
    markedIngredients: [],
    notRatedIngredients: [],
    doseCheck: dogDoseCheckFromLines(input.lines),
  };
}
