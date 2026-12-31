import type { ActiveIngredient, Audience, RatingRecord } from '@/lib/ratingRecord';
import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import { canonicalBrand } from '@/lib/scan/brandNames';

export type SearchIndexEntry = {
  id: string;
  productName: string;
  brand: string;
  category: string;
  verdict: Verdict;
  formulaId?: string;
  form?: string;
  barcode?: string;
  audience?: Audience;
  minAge?: number;
  minAgeMonths?: number;
  maxAgeMonths?: number;
  activeStrengths?: string[];
};

export function searchIndexEntryToRecord(entry: SearchIndexEntry): RatingRecord {
  const activeIngredients: ActiveIngredient[] = (entry.activeStrengths ?? []).map((strength) => ({
    name: '',
    strength,
  }));
  return {
    id: entry.id,
    productName: entry.productName,
    brand: entry.brand,
    category: entry.category,
    verdict: entry.verdict,
    formulaId: entry.formulaId,
    form: entry.form,
    barcode: entry.barcode,
    audience: entry.audience,
    minAge: entry.minAge,
    minAgeMonths: entry.minAgeMonths,
    maxAgeMonths: entry.maxAgeMonths,
    activeIngredients,
    inactiveIngredients: [],
    retailers: [],
    searchIndexStub: true,
  };
}

export function isSearchIndexStub(record: { searchIndexStub?: boolean }): boolean {
  return record.searchIndexStub === true;
}

export async function fetchSearchIndex(): Promise<
  { ok: true; records: RatingRecord[] } | { ok: false; error: string }
> {
  try {
    const response = await fetch('/search-index.json');
    if (!response.ok) {
      return { ok: false, error: 'Search is unavailable.' };
    }
    const body = await response.json() as unknown;
    if (!Array.isArray(body)) {
      return { ok: false, error: 'Search is unavailable.' };
    }
    const records: RatingRecord[] = [];
    for (const item of body) {
      if (!item || typeof item !== 'object') continue;
      const entry = item as Partial<SearchIndexEntry>;
      if (typeof entry.id !== 'string' || typeof entry.productName !== 'string') continue;
      if (typeof entry.brand !== 'string' || typeof entry.category !== 'string') continue;
      if (entry.verdict !== 'clean' && entry.verdict !== 'caution' && entry.verdict !== 'avoid') continue;
      records.push(searchIndexEntryToRecord({
        id: entry.id,
        productName: entry.productName,
        brand: canonicalBrand(entry.brand),
        category: entry.category,
        verdict: entry.verdict,
        formulaId: typeof entry.formulaId === 'string' ? entry.formulaId : undefined,
        form: typeof entry.form === 'string' ? entry.form : undefined,
        barcode: typeof entry.barcode === 'string' ? entry.barcode : undefined,
        audience: entry.audience === 'adult' || entry.audience === 'kids' ? entry.audience : undefined,
        minAge: typeof entry.minAge === 'number' ? entry.minAge : undefined,
        minAgeMonths: typeof entry.minAgeMonths === 'number' ? entry.minAgeMonths : undefined,
        maxAgeMonths: typeof entry.maxAgeMonths === 'number' ? entry.maxAgeMonths : undefined,
        activeStrengths: Array.isArray(entry.activeStrengths)
          ? entry.activeStrengths.filter((value): value is string => typeof value === 'string')
          : undefined,
      }));
    }
    return { ok: true, records };
  } catch (err) {
    console.error('search index read failed', err instanceof Error ? err.message : 'unknown');
    return { ok: false, error: 'Search is unavailable.' };
  }
}
