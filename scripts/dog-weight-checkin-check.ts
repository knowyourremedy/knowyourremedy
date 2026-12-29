/**
 * Growing-dog weight check-in rules.
 * Does not write family_profiles or apply the migration.
 */
import { readFileSync } from 'node:fs';
import { bindDogCatalogFromFiles } from '../lib/scan/dog/dogCatalogData';
import { dogProducts } from '../lib/scan/dog/dogCatalog';
import { gradeDogProduct } from '../lib/scan/dog/dogGrade';
import { presentDogScan } from '../lib/scan/dog/dogScanGrade';
import { dogGradeToVerdict } from '../lib/scan/dog/dogRecord';
import { dogWeightCheckInDue, dogWeightUpdatedToast } from '../lib/account/dogWeightCheckIn';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

const add = readFileSync('components/dog/AddDogModal.tsx', 'utf8');
const edit = readFileSync('components/dog/EditDogModal.tsx', 'utf8');
const checkbox = readFileSync('components/dog/GrowingDogCheckbox.tsx', 'utf8');
const card = readFileSync('components/dog/DogWeightCheckInCard.tsx', 'utf8');
const cabinet = readFileSync('components/scan/CabinetScreen.tsx', 'utf8');
const store = readFileSync('lib/account/familyStore.ts', 'utf8');
const migration = readFileSync('supabase/migrations/20261229020000_dog_growing_weight_checkin.sql', 'utf8');

assert(checkbox.includes('My dog is still growing'), 'checkbox label missing');
assert(checkbox.includes("We'll check in every 2 weeks so grades stay accurate.") || checkbox.includes('We&apos;ll check in every 2 weeks so grades stay accurate.'), 'checkbox hint missing');
assert(add.includes('GrowingDogCheckbox') && add.includes('createDogProfile'), 'Add a dog does not save the growing checkbox');
assert(edit.includes('GrowingDogCheckbox') && edit.includes('isGrowing'), 'Edit dog does not show the growing checkbox');
assert(store.includes('is_growing') && store.includes('weight_updated_at'), 'family store does not read the growing columns');
assert(store.includes('confirmDogWeight'), 'Same weight path missing');
assert(migration.includes('is_growing') && migration.includes('weight_updated_at'), 'migration missing columns');
assert(migration.includes('Do not apply'), 'migration is not flagged for review');
assert(card.includes("Has {name}") && card.includes('Same weight') && card.includes('Update'), 'check-in card copy missing');
assert(cabinet.includes('DogWeightCheckInCard') && cabinet.includes('dogWeightCheckInDue'), 'Cabinet does not show the check-in card');

const now = Date.parse('2026-12-28T18:51:00.000Z');
assert(!dogWeightCheckInDue({ isGrowing: false, weightUpdatedAt: '2026-12-01T00:00:00.000Z', now }), 'card showed when the dog is not growing');
assert(!dogWeightCheckInDue({ isGrowing: true, weightUpdatedAt: '2026-12-20T18:51:00.000Z', now }), 'card showed before 14 days');
assert(dogWeightCheckInDue({ isGrowing: true, weightUpdatedAt: '2026-12-14T18:51:00.000Z', now }), 'card stayed hidden at 14 days');
assert(!dogWeightCheckInDue({ isGrowing: true, weightUpdatedAt: null, now }), 'card showed without a weight timestamp');

const confirmedAt = new Date(now).toISOString();
assert(!dogWeightCheckInDue({ isGrowing: true, weightUpdatedAt: confirmedAt, now }), 'Same weight did not reset the 14-day timer');

bindDogCatalogFromFiles();
const product = dogProducts().find((row) => gradeDogProduct(row, 20) !== gradeDogProduct(row, 60) && row.ingredientListStatus !== 'PARTIAL');
assert(product, 'no dose-dependent product for the weight update check');
const before = gradeDogProduct(product!, 20);
const after = gradeDogProduct(product!, 60);
assert(before !== after, 'weight update did not change the catalog grade');
const scan = presentDogScan({
  id: `dog:${product!.id}`,
  upc: '',
  at: '2026-12-28T00:00:00.000Z',
  verdict: before === 'Not rated yet' ? null : dogGradeToVerdict(before),
  front: '',
  ingredients: '',
  facts: null,
}, 60);
const afterVerdict = after === 'Not rated yet' ? null : dogGradeToVerdict(after);
assert(scan.verdict === afterVerdict, 'Update did not regrade the saved dog scan');
assert(
  dogWeightUpdatedToast('Cali', 60) === "Cali's weight updated to 60 lbs. Grades in Cali's Cabinet and history now use the new weight.",
  'update toast text drifted',
);

console.log(JSON.stringify({ ok: true, product: product!.id, before, after }, null, 2));
