import { matchesSearchQuery } from '../lib/scan-preview/searchDisplay';
import { mergeProvisionalRecords, storedBarcodeMatches } from '../lib/scan/liveCatalog';
import type { RatingRecord } from '../lib/ratingRecord';

function row(partial: Pick<RatingRecord, 'id' | 'productName' | 'brand' | 'verdict'> & Partial<RatingRecord>): RatingRecord {
  return {
    category: 'Vitamins',
    activeIngredients: [],
    inactiveIngredients: [],
    retailers: [],
    ...partial,
  };
}

const catalog = [
  row({ id: 'aleve-liquid-gels', productName: 'Aleve Liquid Gels', brand: 'Aleve', verdict: 'avoid', barcode: '025866591967' }),
];
const lidl = row({
  id: 'photo-0850042367926',
  productName: 'Kids Gummy Vitamins',
  brand: 'Lidl',
  verdict: 'avoid',
  barcode: '0850042367926',
  form: 'Gummies',
  recordStatus: 'provisional-pending-review',
  honestNote: 'Pending.',
  inactiveIngredients: [{ name: 'Vegetable oil', riskLevel: 'high' }],
});
const omega = row({
  id: 'photo-868663000009',
  productName: 'JOINT & MUSCLE SUPPORT',
  brand: 'OMEGA XL',
  verdict: 'clean',
  barcode: '868663000009',
  form: 'Soft gels',
  recordStatus: 'provisional-pending-review',
});

const merged = mergeProvisionalRecords(catalog, [lidl, omega, lidl]);
if (merged.length !== 3) throw new Error(`merge count ${merged.length}`);
if (merged.filter((record) => record.id === lidl.id).length !== 1) throw new Error('lidl duplicated');
const again = mergeProvisionalRecords(merged, [lidl, omega]);
if (again.length !== 3) throw new Error('second merge duplicated a live row');
const sameBarcode = mergeProvisionalRecords(catalog, [
  row({ id: 'other-aleve', productName: 'Aleve copy', brand: 'Aleve', verdict: 'avoid', barcode: '0025866591967' }),
]);
if (sameBarcode.length !== 1) throw new Error('UPC-A duplicate of an EAN-13 catalog row was added');

for (const query of ['Lidl', 'Kids Gummy Vitamins', '0850042367926', '850042367926']) {
  if (!merged.some((record) => matchesSearchQuery(record, query) && record.id === lidl.id)) {
    throw new Error(`lidl missing for ${query}`);
  }
}
for (const query of ['OMEGA XL', 'JOINT & MUSCLE SUPPORT', '868663000009', '0868663000009']) {
  if (!merged.some((record) => matchesSearchQuery(record, query) && record.id === omega.id)) {
    throw new Error(`omega missing for ${query}`);
  }
}
if (!storedBarcodeMatches('0850042367926', '850042367926')) throw new Error('lidl UPC-A missed EAN-13');
if (!storedBarcodeMatches('868663000009', '0868663000009')) throw new Error('omega EAN-13 missed UPC-A');
if (storedBarcodeMatches('0850042367926', '868663000009')) throw new Error('different barcodes matched');
if (lidl.honestNote !== 'Pending.' || lidl.inactiveIngredients[0]?.name !== 'Vegetable oil') {
  throw new Error('provisional product fields were dropped');
}

console.log('live catalog checks ok');
