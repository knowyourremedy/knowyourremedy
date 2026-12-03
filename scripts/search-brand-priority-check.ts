import { readFileSync } from 'node:fs';
import {
  SEARCH_BRAND_ROW_CAP,
  brandMatchTier,
  groupSearchByBrand,
  matchesSearchQuery,
  partitionSearchByBrandMatch,
  searchResultMode,
} from '../lib/scan-preview/searchDisplay';

type Row = { id: string; brand: string; productName: string; form: string };

function row(id: string, brand: string, productName: string, form = 'tablet'): Row {
  return { id, brand, productName, form };
}

const catalog: Row[] = [
  row('cc-tudca', 'CellCore Biosciences', 'CellCore Biosciences Advanced TUDCA', 'capsule'),
  row('cc-para', 'CellCore Biosciences', 'CellCore Biosciences Para 3', 'liquid'),
  row('cc-plain', 'CellCore', 'CellCore Advanced TUDCA', 'capsule'),
  row('caltrate', 'Caltrate', 'Caltrate Calcium'),
  row('centrum', 'Centrum', 'Centrum Multi'),
  row('life', 'Life Extension', 'Life Extension Vitamin', 'capsule'),
  row('gol', 'Garden of Life', 'Garden of Life Vitamin Code', 'capsule'),
  row('prolife', 'ProLife', 'ProLife Omega', 'softgel'),
  row('mary', "MaryRuth's", "MaryRuth's Multivitamin", 'liquid'),
  row('salts', "Hyland's", "Hyland's Cell Salts"),
  row('cellforte', "Nature's Way", 'Cell Forté IP-6', 'capsule'),
  row('advil', 'Advil', 'Advil Liqui-Gels', 'softgel'),
  row('tylenol', 'Tylenol', 'Tylenol PM', 'caplet'),
  row('motrin', 'Motrin', 'Motrin Ibuprofen'),
  row('advil-ibu', 'Advil', 'Advil Ibuprofen Tablets'),
];

function names(rows: readonly { brand: string }[]): string {
  return rows.map((item) => item.brand).join('|');
}

function matching(query: string, rows: readonly Row[] = catalog): Row[] {
  return rows.filter((item) => matchesSearchQuery(item, query));
}

if (searchResultMode('', true) !== 'brand-browse') throw new Error('empty category is not brand browse');
if (searchResultMode('', false) !== 'category-tiles') throw new Error('empty search is not the category grid');
if (searchResultMode('025866592988', true) !== 'barcode') throw new Error('barcode collapsed');
if (searchResultMode('cell', false) !== 'brand-first') throw new Error('typed search left brand-first');

const browsed = groupSearchByBrand([
  row('a', 'Zebra', 'Zebra Mint'),
  row('b', 'Acme', 'Acme Mint'),
  row('c', 'Acme', 'Acme Zinc'),
]);
if (browsed.map((group) => `${group.brand}:${group.items.length}`).join('|') !== 'Acme:2|Zebra:1') {
  throw new Error(`brand browse changed ${browsed.map((group) => group.brand).join('|')}`);
}

const letter = partitionSearchByBrandMatch(matching('c'), 'c');
const letterBrands = letter.brandGroups.map((group) => group.brand);
if (letterBrands[0] !== 'Caltrate' || !letterBrands.includes('CellCore') || !letterBrands.includes('CellCore Biosciences')) {
  throw new Error(`c brands ${letterBrands.join('|')}`);
}
const firstNonPrefix = letter.brandGroups.findIndex((group) => !group.brand.toLowerCase().startsWith('c'));
const lastPrefix = letter.brandGroups.reduce((at, group, index) => (
  group.brand.toLowerCase().startsWith('c') ? index : at
), -1);
if (firstNonPrefix !== -1 && firstNonPrefix < lastPrefix) throw new Error(`c prefix order ${letterBrands.join('|')}`);
if (letter.products.some((item) => item.brand === 'CellCore' || item.brand === 'CellCore Biosciences' || item.brand === 'Caltrate')) {
  throw new Error(`c duplicated a brand ${names(letter.products)}`);
}
if (!letter.products.some((item) => item.id === 'cellforte')) throw new Error('c hid Cell Forté');
if (letter.products.findIndex((item) => item.id === 'cellforte') > letter.brandGroups.length) {
  throw new Error('c product list is not separate from brand groups');
}

const many = [
  ...Array.from({ length: 45 }, (_, index) => row(
    `ceta-${index}`,
    `Ceta ${String(index).padStart(2, '0')}`,
    `Ceta ${index} Tablet`,
  )),
  row('other-c', 'Motrin', 'Cold Relief'),
];
const manyPart = partitionSearchByBrandMatch(many, 'c');
if (manyPart.brandGroups.length !== 45) throw new Error(`c cap hid brands ${manyPart.brandGroups.length}`);
if (manyPart.brandGroups.length <= SEARCH_BRAND_ROW_CAP) throw new Error('brand row cap no longer needs Show more brands');
if (manyPart.products.map((item) => item.id).join('|') !== 'other-c') throw new Error('c product partition');
if (manyPart.brandGroups.map((group) => group.brand).join('|') !== [...manyPart.brandGroups.map((group) => group.brand)].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true })).join('|')) {
  throw new Error('c brands are not alphabetical');
}

const cell = partitionSearchByBrandMatch(matching('cell'), 'cell');
if (cell.brandGroups[0]?.brand !== 'CellCore' && cell.brandGroups[0]?.brand !== 'CellCore Biosciences') {
  throw new Error(`cell lead ${names(cell.brandGroups)}`);
}
if (!cell.brandGroups.some((group) => group.brand === 'CellCore Biosciences')) throw new Error('cell missed CellCore Biosciences');
if (cell.products.some((item) => item.brand.startsWith('CellCore'))) throw new Error('cell duplicated CellCore');
if (!cell.products.some((item) => item.id === 'salts')) throw new Error('cell hid Cell Salts');

const garden = partitionSearchByBrandMatch(matching('garden of life'), 'garden of life');
if (garden.brandGroups.map((group) => group.brand).join('|') !== 'Garden of Life') {
  throw new Error(`garden brands ${names(garden.brandGroups)}`);
}
if (garden.products.some((item) => item.id === 'gol')) throw new Error('garden duplicated the brand');

if (brandMatchTier("MaryRuth's", 'mary ruth') !== 0) throw new Error('mary ruth missed the brand');
const mary = partitionSearchByBrandMatch(matching('mary ruth'), 'mary ruth');
if (!mary.brandGroups.some((group) => group.brand === "MaryRuth's")) throw new Error('mary ruth did not collapse');

const life = partitionSearchByBrandMatch(matching('life'), 'life');
if (life.brandGroups.map((group) => group.brand).join('|') !== 'Life Extension|Garden of Life|ProLife') {
  throw new Error(`life order ${names(life.brandGroups)}`);
}

for (const query of ['cellcore tudca', 'advil liqui', 'tylenol pm']) {
  const part = partitionSearchByBrandMatch(matching(query), query);
  if (part.brandGroups.length > 0) throw new Error(`${query} collapsed ${names(part.brandGroups)}`);
}
if (!partitionSearchByBrandMatch(matching('cellcore tudca'), 'cellcore tudca').products.some((item) => item.id === 'cc-tudca' || item.id === 'cc-plain')) {
  throw new Error('cellcore tudca hid the product');
}
if (!partitionSearchByBrandMatch(matching('advil liqui'), 'advil liqui').products.some((item) => item.id === 'advil')) {
  throw new Error('advil liqui hid the product');
}
if (!partitionSearchByBrandMatch(matching('tylenol pm'), 'tylenol pm').products.some((item) => item.id === 'tylenol')) {
  throw new Error('tylenol pm hid the product');
}

const ibu = partitionSearchByBrandMatch(matching('ibuprofen'), 'ibuprofen');
if (ibu.brandGroups.length > 0) throw new Error(`ibuprofen collapsed ${names(ibu.brandGroups)}`);
if (ibu.products.map((item) => item.id).sort().join('|') !== 'advil-ibu|motrin') {
  throw new Error(`ibuprofen products ${ibu.products.map((item) => item.id).join('|')}`);
}

const index = JSON.parse(readFileSync(new URL('../public/search-index.json', import.meta.url), 'utf8')) as Row[];
const indexed = index.map((item) => ({
  id: item.id,
  brand: item.brand,
  productName: item.productName,
  form: item.form ?? '',
}));
function hits(query: string): Row[] {
  return indexed.filter((item) => matchesSearchQuery(item, query));
}
const liveCell = partitionSearchByBrandMatch(hits('cell'), 'cell');
if (!liveCell.brandGroups.some((group) => group.brand === 'CellCore')) throw new Error('index missed CellCore');
if (liveCell.products.some((item) => item.brand === 'CellCore')) throw new Error('index duplicated CellCore');
if (!liveCell.products.some((item) => item.brand === "Hyland's" && /cell salt/i.test(item.productName))) {
  throw new Error('index hid Hyland cell salts');
}
const liveGarden = partitionSearchByBrandMatch(hits('garden of life'), 'garden of life');
if (liveGarden.brandGroups.map((group) => group.brand).join('|') !== 'Garden of Life') {
  throw new Error(`index garden ${names(liveGarden.brandGroups)}`);
}
const liveTudca = partitionSearchByBrandMatch(hits('cellcore tudca'), 'cellcore tudca');
if (liveTudca.brandGroups.length > 0) throw new Error(`index tudca collapsed ${names(liveTudca.brandGroups)}`);
if (!liveTudca.products.some((item) => /tudca/i.test(item.productName))) throw new Error('index tudca hid the product');
const liveIbu = partitionSearchByBrandMatch(hits('ibuprofen'), 'ibuprofen');
if (liveIbu.brandGroups.length > 0) throw new Error(`index ibuprofen collapsed ${names(liveIbu.brandGroups)}`);
if (liveIbu.products.length === 0) throw new Error('index ibuprofen was empty');

console.log('search brand priority checks ok');
