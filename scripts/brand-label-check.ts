import { existsSync } from 'node:fs';
import { canonicalBrand, brandMarkFile, isKidsAudience, retiredBrandLabel, RETIRED_BRAND_LABELS } from '../lib/scan/brandNames';

const retired = [
  'Sundown Naturals',
  'Sundown Naturalist',
  'Sundown Kids',
  'Sundown Organics',
  'up & up',
  'KIRKLAND Signature',
  'pure encapsulations',
  'Bestie',
  'Reprise',
  'Trace Minerals',
  'OM',
  'Pepto',
  'Family Dollar',
  'Amazon Basic Care',
];

for (const label of retired) {
  if (retiredBrandLabel(label) !== label) throw new Error(`${label} is not flagged`);
  if (canonicalBrand(label) === label) throw new Error(`${label} was not renamed`);
  if (!Object.values(RETIRED_BRAND_LABELS).includes(canonicalBrand(label))) {
    throw new Error(`${label} does not map onto a canonical brand`);
  }
}
if (retiredBrandLabel('Sundown') !== null) throw new Error('Sundown was flagged as retired');
if (canonicalBrand('Sundown') !== 'Sundown') throw new Error('Sundown changed');
if (brandMarkFile('Sundown') !== 'sundown-mark.png') throw new Error('Sundown lost its mark');
if (brandMarkFile('Sundown Naturals') !== brandMarkFile('Sundown')) throw new Error('Sundown lines do not share a mark');
for (const label of retired) {
  const file = brandMarkFile(label);
  const canonical = brandMarkFile(canonicalBrand(label));
  if (file !== canonical) throw new Error(`${label} mark ${file} does not match ${canonical}`);
  if (file && !existsSync(`public/scan-preview/${file}`)) throw new Error(`missing mark file ${file}`);
}
if (isKidsAudience('kids') !== true || isKidsAudience('adult') || isKidsAudience(undefined)) {
  throw new Error('kids audience check changed');
}
if (isKidsAudience('adult')) throw new Error('minAge is not the kids target');

console.log('brand label checks ok');
