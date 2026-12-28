import {
  DOG_DOSE_LIMITS,
  DOG_ORGANIC_SELENIUM_LIMIT,
  dogIngredientById,
  lookupDogIngredient,
  type DogGrade,
  type DogIngredient,
  type DogProduct,
} from '@/lib/scan/dog/dogCatalog';

const RANK: Record<DogGrade, number> = { Clean: 0, Usable: 1, 'Not clean': 2, 'Not rated yet': 3 };

export const DOG_WEIGHT_GROUPS = [
  { id: '5-10 lb', ends: [5, 10] },
  { id: '10-25 lb', ends: [10, 25] },
  { id: '25-50 lb', ends: [25, 50] },
  { id: '50-90 lb', ends: [50, 90] },
  { id: '90+ lb', ends: [90, 150] },
] as const;

const NUTRIENT_LABEL: Record<string, string> = {
  vitA: 'Vitamin A',
  vitD: 'Vitamin D',
  Ca: 'Calcium',
  P: 'Phosphorus',
  I: 'Iodine',
  Se: 'Selenium',
  Zn: 'Zinc',
  Fe: 'Iron',
  Mn: 'Manganese',
};

export function dogWeightGroup(weightLbs: number): string {
  if (weightLbs <= 10) return '5-10 lb';
  if (weightLbs <= 25) return '10-25 lb';
  if (weightLbs <= 50) return '25-50 lb';
  if (weightLbs <= 90) return '50-90 lb';
  return '90+ lb';
}

function worse(a: DogGrade, b: DogGrade): DogGrade {
  return RANK[a] >= RANK[b] ? a : b;
}

export function gradeDogIngredientIds(ids: string[], options?: { catalog?: boolean }): { grade: DogGrade; blocked: boolean; stack3: boolean } {
  if (ids.length === 0) return { grade: 'Not rated yet', blocked: true, stack3: false };
  let grade: DogGrade = 'Clean';
  const substances = new Set<string>();
  let rated = 0;
  for (const id of ids) {
    const row = dogIngredientById(id);
    if (!row || row.blocksGrading || row.grade === 'Not rated yet') {
      if (options?.catalog) continue;
      return { grade: 'Not rated yet', blocked: true, stack3: false };
    }
    rated += 1;
    grade = worse(grade, row.grade);
    if (row.stack3.realReasonUsable) substances.add(row.stack3.substanceKey || row.id);
  }
  if (rated === 0) return { grade: 'Not rated yet', blocked: true, stack3: false };
  let stack3 = false;
  if (grade === 'Usable' && substances.size >= 3) {
    grade = 'Not clean';
    stack3 = true;
  }
  return { grade, blocked: false, stack3 };
}

export function gradeDogLabelLines(lines: string[]): { grade: DogGrade; blocked: boolean; unknown: string[]; rows: DogIngredient[] } {
  const rows: DogIngredient[] = [];
  const unknown: string[] = [];
  for (const line of lines) {
    const hit = lookupDogIngredient(line);
    if (!hit || hit.blocksGrading || hit.grade === 'Not rated yet') unknown.push(line);
    else rows.push(hit);
  }
  if (unknown.length > 0 || rows.length === 0) return { grade: 'Not rated yet', blocked: true, unknown, rows };
  const rolled = gradeDogIngredientIds(rows.map((row) => row.id));
  return { grade: rolled.grade, blocked: rolled.blocked, unknown, rows };
}

function limitFor(nutrient: string, organic: boolean): number | null {
  if (nutrient === 'Se' && organic) return DOG_ORGANIC_SELENIUM_LIMIT;
  return DOG_DOSE_LIMITS[nutrient] ?? null;
}

export function doseCheckForGroup(product: DogProduct, groupId: string): { grade: DogGrade; worstNutrient: string; percentOfLimit: number; evaluatedAtLb: number } | null {
  const dose = product.doseCheck;
  if (!dose) return null;
  const ends = dose.servingsPerDayByWeightGroup[groupId] ?? [];
  let worstPercent = -1;
  let worstNutrient = '';
  let evaluatedAtLb = ends[0]?.atLb ?? 0;
  for (const end of ends) {
    const kg = end.atLb * 0.45359237;
    const energy = 130 * kg ** 0.75;
    for (const [nutrient, amount] of Object.entries(dose.amountsPerServing)) {
      const limit = limitFor(nutrient, dose.organicSelenium);
      if (!limit) continue;
      const daily = amount * end.servingsPerDay;
      const allowed = limit * (energy / 1000);
      const percent = (daily / allowed) * 100;
      if (percent > worstPercent) {
        worstPercent = percent;
        worstNutrient = NUTRIENT_LABEL[nutrient] ?? nutrient;
        evaluatedAtLb = end.atLb;
      }
    }
  }
  if (worstPercent < 0) return null;
  let grade = product.gradeBeforeDoseCheck;
  if (worstPercent > 100) grade = 'Not clean';
  else if (worstPercent >= 50 && grade === 'Clean') grade = 'Usable';
  else if (worstPercent >= 50 && grade === 'Usable') grade = 'Usable';
  return {
    grade,
    worstNutrient,
    percentOfLimit: Math.round(worstPercent * 10) / 10,
    evaluatedAtLb,
  };
}

export function gradeDogProduct(product: DogProduct, weightLbs: number | null): DogGrade {
  const base = gradeDogIngredientIds(product.ingredients.map((row) => row.id));
  if (base.blocked) return 'Not rated yet';
  if (weightLbs == null || !product.doseCheck) return base.grade;
  const checked = doseCheckForGroup(product, dogWeightGroup(weightLbs));
  if (!checked) return base.grade;
  return worse(base.grade, checked.grade);
}
