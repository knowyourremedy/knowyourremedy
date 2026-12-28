import type { IngredientFlag, RatingRecord, RiskLevel } from '@/lib/ratingRecord';
import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import {
  dogIngredientById,
  lookupDogIngredient,
  type DogGrade,
  type DogIngredient,
  type DogProduct,
} from '@/lib/scan/dog/dogCatalog';
import { gradeDogProduct } from '@/lib/scan/dog/dogGrade';

export const DOG_RECORD_PREFIX = 'dog:';

export function isDogRecordId(id: string): boolean {
  return id.startsWith(DOG_RECORD_PREFIX);
}

export function dogRecordId(productId: string): string {
  return `${DOG_RECORD_PREFIX}${productId}`;
}

export function dogProductIdFromRecord(id: string): string {
  return id.startsWith(DOG_RECORD_PREFIX) ? id.slice(DOG_RECORD_PREFIX.length) : id;
}

export function dogGradeToVerdict(grade: DogGrade): Verdict {
  if (grade === 'Not clean') return 'avoid';
  if (grade === 'Usable') return 'caution';
  return 'clean';
}

export function dogGradeToRisk(grade: DogGrade): RiskLevel {
  if (grade === 'Not clean') return 'high';
  if (grade === 'Usable') return 'moderate';
  return 'cleared';
}

export function dogIngredientFlag(ingredient: DogIngredient, printedName?: string): IngredientFlag {
  if (ingredient.grade === 'Not rated yet' || ingredient.blocksGrading) {
    return {
      name: printedName || ingredient.displayName,
      riskLevel: 'cleared',
      source: 'Not rated yet',
    };
  }
  return {
    name: printedName || ingredient.displayName,
    riskLevel: dogGradeToRisk(ingredient.grade),
    why: ingredient.card.why,
    source: ingredient.card.role,
  };
}

export function dogUnratedFlag(name: string): IngredientFlag {
  return { name, riskLevel: 'cleared', source: 'Not rated yet' };
}

export function dogFlagsFromLabelLines(lines: string[]): IngredientFlag[] {
  return lines.map((name) => {
    const hit = lookupDogIngredient(name);
    if (!hit || hit.grade === 'Not rated yet' || hit.blocksGrading) return dogUnratedFlag(name);
    return dogIngredientFlag(hit, name);
  });
}

export function dogProductRecord(product: DogProduct, weightLbs: number | null): RatingRecord {
  const grade = gradeDogProduct(product, weightLbs);
  const flags: IngredientFlag[] = [];
  for (const row of product.ingredients) {
    const ingredient = dogIngredientById(row.id);
    if (!ingredient) {
      flags.push(dogUnratedFlag(row.canonicalName));
      continue;
    }
    flags.push(dogIngredientFlag(ingredient, ingredient.displayName));
  }
  return {
    id: dogRecordId(product.id),
    productName: product.name,
    brand: product.brand,
    category: product.category ?? 'Dog',
    barcode: product.barcode ?? undefined,
    form: product.form ?? undefined,
    activeIngredients: [],
    inactiveIngredients: flags,
    verdict: dogGradeToVerdict(grade === 'Not rated yet' ? 'Clean' : grade),
    honestNote: grade === 'Not rated yet' ? 'Not rated yet' : product.why,
    retailers: [],
    productImage: product.imageUrl
      ? { url: product.imageUrl, source: 'catalog', verifiedSku: Boolean(product.barcode) }
      : undefined,
    cleanAlternatives: [],
  };
}

export function dogInstantRecord(options: {
  id: string;
  brand: string;
  productName: string;
  grade: DogGrade;
  rows: DogIngredient[];
  front?: string;
}): RatingRecord {
  return {
    id: options.id,
    productName: options.productName,
    brand: options.brand,
    category: 'Dog',
    activeIngredients: [],
    inactiveIngredients: options.rows.map((row) => dogIngredientFlag(row)),
    verdict: dogGradeToVerdict(options.grade === 'Not rated yet' ? 'Clean' : options.grade),
    honestNote: options.grade === 'Not rated yet' ? 'Not rated yet' : undefined,
    retailers: [],
    productImage: options.front ? { url: options.front, source: 'user', verifiedSku: false } : undefined,
    cleanAlternatives: [],
  };
}
