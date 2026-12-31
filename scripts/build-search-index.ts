import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fetchAllRatingRecords } from '../lib/ratings/supabaseRatings';
import { presentRatingRecord } from '../lib/ratings/useRatingCatalog';
import { isParkedBrowseRecord } from '../lib/scan-preview/parkedBrowseIds';
import type { SearchIndexEntry } from '../lib/search/searchIndex';

const outPath = join(process.cwd(), 'public', 'search-index.json');

function slim(record: ReturnType<typeof presentRatingRecord>): SearchIndexEntry | null {
  if (record.verdict !== 'clean' && record.verdict !== 'caution' && record.verdict !== 'avoid') {
    return null;
  }
  const entry: SearchIndexEntry = {
    id: record.id,
    productName: record.productName,
    brand: record.brand,
    category: record.category,
    verdict: record.verdict,
  };
  if (record.formulaId) entry.formulaId = record.formulaId;
  if (record.form) entry.form = record.form;
  if (record.barcode) entry.barcode = record.barcode;
  if (record.audience) entry.audience = record.audience;
  if (typeof record.minAge === 'number') entry.minAge = record.minAge;
  if (typeof record.minAgeMonths === 'number') entry.minAgeMonths = record.minAgeMonths;
  if (typeof record.maxAgeMonths === 'number') entry.maxAgeMonths = record.maxAgeMonths;
  const strengths = record.activeIngredients
    .map((active) => (active.strength ?? '').trim())
    .filter(Boolean);
  if (strengths.length > 0) entry.activeStrengths = strengths;
  return entry;
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.log('search index: public Supabase env missing, leaving the existing file');
    return;
  }
  const result = await fetchAllRatingRecords();
  if (!result.ok) {
    if (existsSync(outPath)) {
      console.error('search index refresh failed, leaving the existing file:', result.error);
      return;
    }
    console.error('search index:', result.error);
    process.exit(1);
  }
  const entries: SearchIndexEntry[] = [];
  for (const row of result.records) {
    if (isParkedBrowseRecord(row)) continue;
    const shown = presentRatingRecord(row);
    if (isParkedBrowseRecord(shown)) continue;
    const entry = slim(shown);
    if (entry) entries.push(entry);
  }
  entries.sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(outPath, JSON.stringify(entries));
  console.log(`search index: ${entries.length} rows, ${Buffer.byteLength(JSON.stringify(entries))} bytes`);
}

main().catch((err) => {
  console.error('search index failed', err instanceof Error ? err.message : 'unknown');
  process.exit(1);
});
