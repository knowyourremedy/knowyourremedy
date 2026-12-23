import type { RatingRecord } from '@/lib/ratingRecord';

const SEARCH_ALLERGIES_LABEL = 'Allergies';
const SEARCH_PRENATAL_LABEL = 'Prenatal';
const SEARCH_IMMUNE_LABEL = 'Immune Support';
const PRENATAL_BATCH_IDS = new Set<string>([
  'nature-made-prenatal-multi-tablets',
  'one-a-day-prenatal-softgels-no-dye',
  'nature-made-prenatal-gummies',
  'centrum-prenatal-complete',
  'equate-daily-prenatal',
  'one-a-day-prenatal-1-softgels',
  'cvs-health-prenatal-coated',
  'up-and-up-prenatal-coated',
  'walgreens-prenatal-coated',
  'olly-essential-prenatal',
]);

function prenatalHaystack(record: Pick<RatingRecord, 'id' | 'formulaId' | 'productName' | 'category'>): string {
  return `${record.category} ${record.productName} ${record.id} ${record.formulaId ?? ''}`.toLowerCase();
}

export function isPrenatalDraft(
  record: Pick<RatingRecord, 'id' | 'formulaId' | 'productName' | 'category'>,
): boolean {
  if (PRENATAL_BATCH_IDS.has(record.id)) return true;
  if ((record.category ?? '').trim().toLowerCase() === 'prenatal') return true;
  return prenatalHaystack(record).includes('prenatal');
}

export function displayCategoryForRecord(
  record: Pick<RatingRecord, 'id' | 'formulaId' | 'productName' | 'category'>,
): string | null {
  if (isPrenatalDraft(record)) return SEARCH_PRENATAL_LABEL;
  const raw = record.category?.trim();
  if (!raw) return null;
  const lowered = raw.toLowerCase();
  if (lowered === 'homeopathic') return null;
  if (lowered === 'allergy' || lowered === 'allergies') return SEARCH_ALLERGIES_LABEL;
  if (lowered === 'immune' || lowered === 'immune support') return SEARCH_IMMUNE_LABEL;
  if (lowered === 'prenatal') return SEARCH_PRENATAL_LABEL;
  return raw;
}

export function matchesSearchCategory(
  record: Pick<RatingRecord, 'id' | 'formulaId' | 'productName' | 'category'>,
  category: string,
): boolean {
  const lowered = category.trim().toLowerCase();
  if (category === SEARCH_ALLERGIES_LABEL) {
    return record.category === 'Allergy' || record.category === 'Allergies';
  }
  if (lowered === 'immune' || lowered === 'immune support') {
    const raw = (record.category ?? '').trim().toLowerCase();
    return raw === 'immune' || raw === 'immune support';
  }
  if (category === SEARCH_PRENATAL_LABEL) {
    return isPrenatalDraft(record);
  }
  return record.category === category;
}

export function categoriesFromRecords(records: readonly RatingRecord[]): string[] {
  const names = new Set<string>();
  let hasPrenatal = false;
  for (const record of records) {
    if (isPrenatalDraft(record)) hasPrenatal = true;
    const raw = record.category?.trim();
    if (!raw) continue;
    const lowered = raw.toLowerCase();
    if (lowered === 'homeopathic') continue;
    if (lowered === 'allergy' || lowered === 'allergies') {
      names.add(SEARCH_ALLERGIES_LABEL);
      continue;
    }
    if (lowered === 'immune' || lowered === 'immune support') {
      names.add(SEARCH_IMMUNE_LABEL);
      continue;
    }
    if (lowered === 'prenatal') {
      names.add(SEARCH_PRENATAL_LABEL);
      continue;
    }
    names.add(raw);
  }
  if (hasPrenatal) names.add(SEARCH_PRENATAL_LABEL);
  return [...names].sort((a, b) => a.localeCompare(b));
}
