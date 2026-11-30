import { readFileSync } from 'node:fs';
import type { RatingRecord } from '@/lib/ratingRecord';
import { confidentCatalogMatch } from '@/lib/scan/catalogMatch';
import { searchIndexEntryToRecord, type SearchIndexEntry } from '@/lib/search/searchIndex';

const IDS = [
  'natures-bounty-b196-quick-dissolve-b-12-2500-75',
  'natures-bounty-b196-quick-dissolve-b-12-5000-40',
  'natures-bounty-b197-b12-1000-200',
  'natures-bounty-b197-b12-methyl-qd-60',
  'natures-bounty-b197-b12-gummies-90',
  'natures-bounty-b192-b12-1000-100',
  'natures-bounty-b193-b12-liquid-59',
];

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

const index = JSON.parse(readFileSync(new URL('../../public/search-index.json', import.meta.url), 'utf8')) as SearchIndexEntry[];
const neighbors = index
  .filter((entry) => IDS.includes(entry.id))
  .map((entry) => searchIndexEntryToRecord(entry));
assert(neighbors.length === IDS.length, `expected ${IDS.length} index rows, got ${neighbors.length}`);

const label = {
  brand: "Nature's Bounty",
  productName: 'Quick Dissolve B-12 Methylcobalamin 2500 mcg',
  form: 'quick dissolve tablets',
  actives: ['Vitamin B-12 2500 mcg'],
};

const hit = confidentCatalogMatch(neighbors, label);
assert(hit?.id === 'natures-bounty-b196-quick-dissolve-b-12-2500-75', `2500 mcg quick dissolve matched ${hit?.id ?? 'nothing'}`);

const countOnly = confidentCatalogMatch(neighbors, {
  ...label,
  productName: 'Quick Dissolve B-12 Methylcobalamin 2,500 mcg',
  form: 'quick dissolve tablets',
  actives: ['300 tablets'],
});
assert(countOnly?.id === hit?.id, '75 vs 300 and 2,500 mcg still match the 2500 row');

const twin: RatingRecord = {
  ...hit!,
  id: 'natures-bounty-b196-quick-dissolve-b-12-2500-other',
  formulaId: 'natures-bounty-b196-quick-dissolve-b-12-2500-other',
};
assert(confidentCatalogMatch([...neighbors, twin], label) == null, 'two formulas that still fit return null');
assert(confidentCatalogMatch(neighbors, { ...label, brand: '' }) == null, 'missing brand');
assert(confidentCatalogMatch(neighbors, { brand: 'Advil', productName: 'Dual Action', form: 'caplet' }) == null, 'other brand');

const packs: RatingRecord[] = [
  {
    id: 'advil-dual-72',
    productName: 'Advil Dual Action (72 caplets)',
    brand: 'Advil',
    category: 'Pain & Fever',
    verdict: 'avoid',
    formulaId: 'advil-dual',
    form: 'caplet',
    activeIngredients: [],
    inactiveIngredients: [],
    retailers: [],
  },
  {
    id: 'advil-dual-18',
    productName: 'Advil Dual Action (18 caplets)',
    brand: 'Advil',
    category: 'Pain & Fever',
    verdict: 'avoid',
    formulaId: 'advil-dual',
    form: 'caplet',
    activeIngredients: [],
    inactiveIngredients: [],
    retailers: [],
  },
];
const pack = confidentCatalogMatch(packs, {
  brand: 'Advil',
  productName: 'Advil Dual Action',
  form: 'caplets',
});
assert(pack?.id === 'advil-dual-18', `one formula opens the lowest id, got ${pack?.id ?? 'nothing'}`);

console.log('catalog match fixture ok', hit?.id);
