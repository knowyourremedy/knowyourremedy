import type { IngredientFlag, RatingRecord, RiskLevel } from '../ratingRecord';
import { SWALLOWED_CARAMEL_WHY } from '@/lib/scan/gradeRules';
import { computeVerdictFromInactiveIngredients } from './verdictFromFlags';

const CARAMEL_IDS = new Set([
  'goodsense-b109-fiber-laxative-147-981f',
  'lifeseasons-b303-pros-t-60',
]);

const PEARL_IDS = new Set([
  'natures-way-primadophilus-reuteri-pearls',
  'natures-way-probiotic-pearls-acidophilus',
  'natures-way-probiotic-pearls-adult-50',
  'natures-way-probiotic-pearls-complete',
  'natures-way-probiotic-pearls-elite',
  'natures-way-probiotic-pearls-max',
  'natures-way-probiotic-pearls-womens',
]);

const PEARL_PALM_WHY =
  'Palm oil in this pearl is Usable. It is the fill, the same non-gummy fill rule as a softgel or capsule fill.';

const VEGETABLE_CREAM_WHY =
  'Vegetable oil is Usable (Caution) here. It is in a cream, the same non-gummy fill rule as a softgel or capsule fill.';

function norm(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function formText(form?: string): string {
  return (form ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function swallowedTabletOrSoftgel(form?: string): boolean {
  const text = formText(form);
  if (!text || /\b(chewable|chew|gummy|gummies|lozenge|capsule)\b/.test(text)) return false;
  return /\b(tablets?|caplets?|softgels?|soft gels?)\b/.test(text);
}

function vegetableOilGrade(name: string, form?: string): RiskLevel | undefined {
  if (norm(name) !== 'vegetable oil') return undefined;
  const text = formText(form);
  if (!text) return undefined;
  if (/\bcoating\b/.test(norm(name)) && /\b(gummy|gummies|chew|chews|chewable|lozenge)\b/.test(text)) return 'limited';
  if (/\b(gummy|gummies|lozenge|chew|chews|chewable)\b/.test(text)) return 'high';
  if (/\b(liquid|liquids)\b/.test(text) && !/\b(softgel|soft gel|liquid gel)\b/.test(text)) return 'high';
  if (/\b(cream|lotion|ointment|topical|softgel|soft gel|capsule|tablet|caplet|bead|pearl|drops)\b/.test(text)) return 'moderate';
  return undefined;
}

function withGrade(ingredient: IngredientFlag, grade: RiskLevel, why: string, counts: boolean): IngredientFlag {
  return {
    ...ingredient,
    riskLevel: grade,
    stackCountExempt: !counts,
    why,
    source: grade === 'high'
      ? 'Methodology §5 Avoid (Dec 21, 2026 t561u).'
      : grade === 'limited'
        ? 'Methodology §5 Limited (Dec 20, 2026 t558u). Counts toward the 3+ Limited stack.'
        : 'Methodology §5 Caution (Dec 20, 2026 t558u). Does not count toward the t137u stack.',
  };
}

/** Page grades that must match the approved scan locks. Does not write a catalog row. */
export function applyApprovedPageLocks(record: RatingRecord): RatingRecord {
  if (record.id.startsWith('dog:')) return record;
  let changed = false;
  const inactiveIngredients = record.inactiveIngredients.map((ingredient) => {
    const key = norm(ingredient.name);
    if (key === 'caramel' && CARAMEL_IDS.has(record.id) && swallowedTabletOrSoftgel(record.form)) {
      if (ingredient.riskLevel === 'high' && ingredient.why === SWALLOWED_CARAMEL_WHY) return ingredient;
      changed = true;
      return withGrade(ingredient, 'high', SWALLOWED_CARAMEL_WHY, false);
    }
    const veg = vegetableOilGrade(ingredient.name, record.form);
    if (veg) {
      const why = veg === 'moderate' && /\b(cream|lotion|ointment|topical)\b/.test(formText(record.form))
        ? VEGETABLE_CREAM_WHY
        : veg === 'moderate'
          ? 'Vegetable oil is Usable here. It is a fill or carrier, the same non-gummy fill rule as a softgel or capsule fill.'
          : veg === 'limited'
            ? 'Vegetable oil used as a surface coating on a gummy or chewable is Limited and counts toward a 3+ Limited stack.'
            : 'Vegetable oil is Not clean when it is the base of a chewable or the base of a liquid oil product.';
      if (ingredient.riskLevel === veg && ingredient.why === why) return ingredient;
      changed = true;
      return withGrade(ingredient, veg, why, veg === 'limited');
    }
    if (PEARL_IDS.has(record.id) && key === 'palm oil' && ingredient.why !== PEARL_PALM_WHY) {
      changed = true;
      return { ...ingredient, why: PEARL_PALM_WHY };
    }
    return ingredient;
  });
  if (!changed) return record;
  return {
    ...record,
    inactiveIngredients,
    verdict: computeVerdictFromInactiveIngredients(inactiveIngredients, record.activeSafetyFlag).verdict,
  };
}
