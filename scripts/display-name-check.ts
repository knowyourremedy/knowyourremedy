import { stripLeadingBrand } from '../lib/scan/displayName';

const cases: Array<[string, string | null | undefined, string]> = [
  ['Boiron Abelmoschus Pellets', 'Boiron', 'Abelmoschus Pellets'],
  ['Pure Encapsulations Magnesium (glycinate)', 'Pure Encapsulations', 'Magnesium (glycinate)'],
  ["Nature's Way Elderberry", 'Nature’s Way', 'Elderberry'],
  ['Advil', 'Advil', 'Advil'],
  ['Tylenol Extra Strength', 'McNeil', 'Tylenol Extra Strength'],
  ['Boiron® Abelmoschus Pellets', 'Boiron', 'Abelmoschus Pellets'],
  ['Boiron - Abelmoschus Pellets', 'Boiron', 'Abelmoschus Pellets'],
  ['Advil A', 'Advil', 'Advil A'],
  ['  Elderberry  ', '', 'Elderberry'],
  ['', 'Boiron', ''],
];

let failed = 0;
for (const [productName, brand, expected] of cases) {
  const got = stripLeadingBrand(productName, brand);
  if (got !== expected) {
    failed += 1;
    console.error(`FAIL ${JSON.stringify(productName)} + ${JSON.stringify(brand)} -> ${JSON.stringify(got)} expected ${JSON.stringify(expected)}`);
  }
}
if (failed) {
  throw new Error(`${failed} display-name checks failed`);
}
console.log(`display-name checks ok (${cases.length})`);
