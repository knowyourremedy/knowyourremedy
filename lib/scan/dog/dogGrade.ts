import {
  dogDoseLimits,
  dogIngredientById,
  dogOrganicSeleniumLimit,
  lookupDogIngredient,
  type DogGrade,
  type DogIngredient,
  type DogProduct,
} from '@/lib/scan/dog/dogCatalog';
import { parseDogLabelLines } from '@/lib/scan/dog/dogParse';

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

export function gradeDogIngredientIds(ids: string[]): { grade: DogGrade; blocked: boolean; stack3: boolean } {
  if (ids.length === 0) return { grade: 'Not rated yet', blocked: true, stack3: false };
  let grade: DogGrade = 'Clean';
  const substances = new Set<string>();
  let rated = 0;
  for (const id of ids) {
    const row = dogIngredientById(id);
    if (!row || row.blocksGrading || row.grade === 'Not rated yet') {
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
  const parsed = parseDogLabelLines(lines);
  const rows: DogIngredient[] = [];
  const unknown: string[] = [];
  for (const line of parsed) {
    const hit = lookupDogIngredient(line);
    if (!hit || hit.blocksGrading || hit.grade === 'Not rated yet') unknown.push(line);
    else rows.push(hit);
  }
  if (unknown.length > 0 || rows.length === 0) return { grade: 'Not rated yet', blocked: true, unknown, rows };
  const rolled = gradeDogIngredientIds(rows.map((row) => row.id));
  return { grade: rolled.grade, blocked: rolled.blocked, unknown, rows };
}

function limitFor(nutrient: string, organic: boolean): number | null {
  if (nutrient === 'Se' && organic) return dogOrganicSeleniumLimit();
  return dogDoseLimits()[nutrient] ?? null;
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

export function dogProductStaysUnrated(product: Pick<DogProduct, 'ingredientListStatus' | 'grade' | 'gradeBeforeDoseCheck'>): boolean {
  return product.ingredientListStatus === 'PARTIAL'
    || product.grade === 'Not rated yet'
    || product.gradeBeforeDoseCheck === 'Not rated yet';
}

export function gradeDogProduct(product: DogProduct, weightLbs: number | null): DogGrade {
  if (dogProductStaysUnrated(product)) return 'Not rated yet';
  const base = gradeDogIngredientIds(product.ingredients.map((row) => row.id));
  if (base.blocked) return 'Not rated yet';
  if (weightLbs == null || !product.doseCheck) return base.grade;
  const checked = doseCheckForGroup(product, dogWeightGroup(weightLbs));
  if (!checked) return base.grade;
  return worse(base.grade, checked.grade);
}

const NUTRIENT_PATTERNS: Array<{ key: string; pattern: RegExp; unit: 'IU' | 'mg' | 'g' }> = [
  { key: 'vitA', pattern: /(?:vitamin\s*a|retinyl\s+palmitate)[^0-9]{0,48}(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(iu|i\.u\.)/i, unit: 'IU' },
  { key: 'vitD', pattern: /vitamin\s*d3?[^0-9]{0,48}(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(iu|i\.u\.)/i, unit: 'IU' },
  { key: 'Ca', pattern: /calcium[^0-9]{0,48}(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(mg|g)/i, unit: 'mg' },
  { key: 'P', pattern: /phosphorus[^0-9]{0,48}(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(mg|g)/i, unit: 'mg' },
  { key: 'I', pattern: /iodine[^0-9]{0,48}(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(mg|mcg|µg)/i, unit: 'mg' },
  { key: 'Se', pattern: /selenium[^0-9]{0,48}(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(mg|mcg|µg)/i, unit: 'mg' },
  { key: 'Zn', pattern: /zinc[^0-9]{0,48}(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(mg|mcg|µg)/i, unit: 'mg' },
  { key: 'Fe', pattern: /iron[^0-9]{0,48}(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(mg|mcg|µg)/i, unit: 'mg' },
  { key: 'Mn', pattern: /manganese[^0-9]{0,48}(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(mg|mcg|µg)/i, unit: 'mg' },
];

function toCanonicalAmount(key: string, value: number, unit: string): number {
  const lower = unit.toLowerCase();
  if (key === 'Ca' || key === 'P') {
    if (lower === 'mg') return value / 1000;
    return value;
  }
  if (lower === 'mcg' || lower === 'µg' || lower === 'ug') return value / 1000;
  return value;
}

function servingAmount(raw: string | undefined): number | null {
  if (!raw) return null;
  if (raw === '1/2' || raw === '½') return 0.5;
  const value = Number(String(raw).replace(',', '.'));
  return Number.isFinite(value) ? value : null;
}

function servingsFromDirections(text: string, weightLbs: number | null): { servings: number; assumed: boolean } {
  const amount = String.raw`(\d+(?:\.\d+)?|1\/2|½)`;
  const unit = String.raw`(?:chew|tablet|soft chew|scoop|packet|capsule|ml)?`;
  const bands = [...text.matchAll(new RegExp(String.raw`(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)[^.\n]{0,40}?${amount}\s*${unit}`, 'gi'))];
  const openBandPresent = /\b(?:\d+(?:\.\d+)?\s*(?:\+|plus)\s*(?:lb|lbs|pounds?)|(?:over|above|more than|under|below|less than)\s+\d+(?:\.\d+)?\s*(?:lb|lbs|pounds?)|\d+(?:\.\d+)?\s*(?:lb|lbs|pounds?)\s+and\s+(?:over|above|up))\b/i.test(text);
  if (weightLbs != null) {
    for (const band of bands) {
      const low = Number(band[1]);
      const high = Number(band[2]);
      if (weightLbs >= low && weightLbs <= high) {
        const parsed = servingAmount(band[3]);
        if (parsed != null) return { servings: parsed, assumed: false };
      }
    }
    for (const band of text.matchAll(new RegExp(String.raw`(?:^|[^\d])(\d+(?:\.\d+)?)\s*(?:\+|plus)\s*(?:lb|lbs|pounds?)\b[^.\n]{0,40}?${amount}\s*${unit}`, 'gi'))) {
      if (weightLbs >= Number(band[1])) {
        const parsed = servingAmount(band[2]);
        if (parsed != null) return { servings: parsed, assumed: false };
      }
    }
    for (const band of text.matchAll(new RegExp(String.raw`\b(?:over|above|more than)\s+(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)\b[^.\n]{0,40}?${amount}\s*${unit}`, 'gi'))) {
      if (weightLbs > Number(band[1])) {
        const parsed = servingAmount(band[2]);
        if (parsed != null) return { servings: parsed, assumed: false };
      }
    }
    for (const band of text.matchAll(new RegExp(String.raw`\b(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)\s+and\s+(?:over|above|up)\b[^.\n]{0,40}?${amount}\s*${unit}`, 'gi'))) {
      if (weightLbs >= Number(band[1])) {
        const parsed = servingAmount(band[2]);
        if (parsed != null) return { servings: parsed, assumed: false };
      }
    }
    for (const band of text.matchAll(new RegExp(String.raw`\b(?:under|below|less than)\s+(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)\b[^.\n]{0,40}?${amount}\s*${unit}`, 'gi'))) {
      if (weightLbs < Number(band[1])) {
        const parsed = servingAmount(band[2]);
        if (parsed != null) return { servings: parsed, assumed: false };
      }
    }
    for (const band of text.matchAll(new RegExp(String.raw`${amount}\s*(?:chew|tablet|soft chew|scoop|packet|capsule|ml)s?\b[^.\n]{0,40}?(?:for dogs\s+)?(?:over|above|more than)\s+(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)`, 'gi'))) {
      if (weightLbs > Number(band[2])) {
        const parsed = servingAmount(band[1]);
        if (parsed != null) return { servings: parsed, assumed: false };
      }
    }
    for (const band of text.matchAll(new RegExp(String.raw`${amount}\s*(?:chew|tablet|soft chew|scoop|packet|capsule|ml)s?\b[^.\n]{0,40}?(?:for dogs\s+)?(\d+(?:\.\d+)?)\s*(?:\+|plus)\s*(?:lb|lbs|pounds?)`, 'gi'))) {
      if (weightLbs >= Number(band[2])) {
        const parsed = servingAmount(band[1]);
        if (parsed != null) return { servings: parsed, assumed: false };
      }
    }
    for (const band of text.matchAll(new RegExp(String.raw`${amount}\s*(?:chew|tablet|soft chew|scoop|packet|capsule|ml)s?\b[^.\n]{0,40}?(?:for dogs\s+)?(?:under|below|less than)\s+(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?)`, 'gi'))) {
      if (weightLbs < Number(band[2])) {
        const parsed = servingAmount(band[1]);
        if (parsed != null) return { servings: parsed, assumed: false };
      }
    }
    if (bands.length > 0 || openBandPresent) {
      const dailyOnly = text.match(/(\d+(?:[.,]\d+)?|1\/2|½)\s*(?:chew|tablet|soft chew|scoop|packet|capsule|ml|teaspoon)s?\s*(?:per day|daily|a day|each day)/i);
      if (dailyOnly) {
        const parsed = servingAmount(dailyOnly[1]);
        if (parsed != null) return { servings: parsed, assumed: false };
      }
      return { servings: 1, assumed: true };
    }
  }
  const daily = text.match(/(\d+(?:[.,]\d+)?|1\/2|½)\s*(?:chew|tablet|soft chew|scoop|packet|capsule|ml|teaspoon)s?\s*(?:per day|daily|a day|each day)/i)
    ?? text.match(/(?:give|feed)\s+(\d+(?:[.,]\d+)?|1\/2|½)\s*(?:chew|tablet|scoop|packet|capsule)/i);
  if (daily) {
    const parsed = servingAmount(daily[1]);
    if (parsed != null) return { servings: parsed, assumed: false };
  }
  if (/twice daily|two times (?:a|per) day/i.test(text)) return { servings: 2, assumed: false };
  return { servings: 1, assumed: true };
}

export function parseDogDoseFromLabel(lines: string[], weightLbs: number | null = null): {
  amountsPerServing: Record<string, number>;
  servingsPerDay: number;
  organicSelenium: boolean;
  onceADayAssumed: boolean;
} | null {
  const text = lines.join('\n');
  if (!text.trim()) return null;
  const amountsPerServing: Record<string, number> = {};
  for (const row of NUTRIENT_PATTERNS) {
    const match = text.match(row.pattern);
    if (!match) continue;
    amountsPerServing[row.key] = toCanonicalAmount(row.key, Number(match[1].replace(/,/g, '')), match[2]);
  }
  if (Object.keys(amountsPerServing).length === 0) return null;
  const servings = servingsFromDirections(text, weightLbs);
  return {
    amountsPerServing,
    servingsPerDay: servings.servings,
    organicSelenium: /selenomethionine|selenium yeast|organic selenium/i.test(text),
    onceADayAssumed: servings.assumed,
  };
}

export function dogWeightRangeLabel(weightLbs: number): string {
  const group = dogWeightGroup(weightLbs);
  if (group === '90+ lb') return '90 lb and over';
  const [low, high] = group.replace(' lb', '').split('-');
  return `${low} to ${high} lb`;
}

export function formatDogDoseNote(options: {
  weightLbs: number;
  grade: DogGrade;
  nutrient: string;
  percent: number;
  onceADayAssumed?: boolean;
}): string {
  const assumed = options.onceADayAssumed ? ' Assuming one serving a day.' : '';
  return `The dose check for dogs ${dogWeightRangeLabel(options.weightLbs)} lowers this grade to ${options.grade}. At the label's daily amount, ${options.nutrient.toLowerCase()} reaches about ${Math.round(options.percent)}% of the daily limit.${assumed}`;
}

export function instantDoseCheck(
  base: DogGrade,
  weightLbs: number | null,
  parsed: ReturnType<typeof parseDogDoseFromLabel>,
): { grade: DogGrade; worstNutrient: string; percentOfLimit: number; onceADayAssumed: boolean } {
  if (base === 'Not rated yet' || weightLbs == null || !parsed) {
    return { grade: base, worstNutrient: '', percentOfLimit: 0, onceADayAssumed: Boolean(parsed?.onceADayAssumed) };
  }
  const group = dogWeightGroup(weightLbs);
  const ends = DOG_WEIGHT_GROUPS.find((row) => row.id === group)?.ends ?? [];
  let worstPercent = -1;
  let worstNutrient = '';
  for (const atLb of ends) {
    const kg = atLb * 0.45359237;
    const energy = 130 * kg ** 0.75;
    for (const [nutrient, amount] of Object.entries(parsed.amountsPerServing)) {
      const limit = limitFor(nutrient, parsed.organicSelenium);
      if (!limit) continue;
      const daily = amount * parsed.servingsPerDay;
      const allowed = limit * (energy / 1000);
      const percent = (daily / allowed) * 100;
      if (percent > worstPercent) {
        worstPercent = percent;
        worstNutrient = NUTRIENT_LABEL[nutrient] ?? nutrient;
      }
    }
  }
  let grade = base;
  if (worstPercent > 100) grade = 'Not clean';
  else if (worstPercent >= 50 && base === 'Clean') grade = 'Usable';
  return {
    grade,
    worstNutrient,
    percentOfLimit: worstPercent < 0 ? 0 : worstPercent,
    onceADayAssumed: parsed.onceADayAssumed,
  };
}

export function applyInstantDoseCheck(
  base: DogGrade,
  weightLbs: number | null,
  parsed: ReturnType<typeof parseDogDoseFromLabel>,
): DogGrade {
  return instantDoseCheck(base, weightLbs, parsed).grade;
}

/** Store the label dose so gradeDogProduct can regrade at each dog's current weight. */
export function dogDoseCheckFromLines(lines: string[]): DogProduct['doseCheck'] {
  const sample = parseDogDoseFromLabel(lines, 10);
  if (!sample) return null;
  const servingsPerDayByWeightGroup: Record<string, { atLb: number; servingsPerDay: number; basis: string }[]> = {};
  for (const group of DOG_WEIGHT_GROUPS) {
    servingsPerDayByWeightGroup[group.id] = group.ends.map((atLb) => {
      const parsed = parseDogDoseFromLabel(lines, atLb);
      return {
        atLb,
        servingsPerDay: parsed?.servingsPerDay ?? 1,
        basis: parsed?.onceADayAssumed ? 'Assuming one serving a day.' : 'Label directions',
      };
    });
  }
  return {
    amountsPerServing: sample.amountsPerServing,
    organicSelenium: sample.organicSelenium,
    servingsPerDayByWeightGroup,
    previouslyComputedByWeightGroup: {},
  };
}

export function doseNoteForProduct(product: DogProduct, weightLbs: number | null): string | null {
  if (weightLbs == null || !product.doseCheck) return null;
  const checked = doseCheckForGroup(product, dogWeightGroup(weightLbs));
  if (!checked) return null;
  const before = gradeDogProduct(product, null);
  if (checked.grade === before) return null;
  const group = dogWeightGroup(weightLbs);
  const ends = product.doseCheck.servingsPerDayByWeightGroup[group] ?? [];
  const onceADayAssumed = ends.some((end) => /once a day|assum/i.test(end.basis));
  return formatDogDoseNote({
    weightLbs,
    grade: checked.grade,
    nutrient: checked.worstNutrient,
    percent: checked.percentOfLimit,
    onceADayAssumed,
  });
}

export function doseNoteForInstant(
  base: DogGrade,
  weightLbs: number | null,
  parsed: ReturnType<typeof parseDogDoseFromLabel>,
): string | null {
  if (weightLbs == null) return null;
  const checked = instantDoseCheck(base, weightLbs, parsed);
  if (checked.grade === base || !checked.worstNutrient) return null;
  return formatDogDoseNote({
    weightLbs,
    grade: checked.grade,
    nutrient: checked.worstNutrient,
    percent: checked.percentOfLimit,
    onceADayAssumed: checked.onceADayAssumed,
  });
}
