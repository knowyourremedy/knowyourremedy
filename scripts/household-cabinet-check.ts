import { cabinetsForSavedItem, defaultCabinetId, itemInCabinet, ownerCabinetName } from '../lib/account/cabinetLinks';
import { resolveActiveProfileId } from '../lib/account/familyCabinet';
import { cabinetKeysToDrop } from '../lib/account/syncCabinetHistory';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

const owner = { id: 'owner', relationship: 'self', created_at: '2026-03-01T00:00:00Z' };
const spouse = { id: 'spouse', relationship: 'spouse', created_at: '2026-01-01T00:00:00Z' };
const profiles = [spouse, owner];

assert(defaultCabinetId(profiles) === 'owner', 'the owner Cabinet is the self row, not the oldest member');
assert(defaultCabinetId([spouse]) === null, 'a member row is never treated as the owner Cabinet');
assert(resolveActiveProfileId(profiles, null) === 'owner', 'the owner Cabinet opens first');
assert(ownerCabinetName('You') === null, 'the placeholder name stays My Cabinet');
assert(ownerCabinetName('Ray') === 'Ray', 'a chosen owner name is kept');

assert(itemInCabinet('aleve', 'owner', 'owner', {}), 'an unlinked bottle stays on the owner Cabinet');
assert(!itemInCabinet('aleve', 'spouse', 'owner', {}), 'an unlinked bottle does not move to a member Cabinet');
assert(itemInCabinet('aleve', 'spouse', 'owner', { aleve: ['spouse'] }), 'a linked bottle shows on that Cabinet');
assert(cabinetsForSavedItem('aleve', 'owner', {}).join() === 'owner', 'an unlinked saved bottle is checked on the owner Cabinet');

const dropped = cabinetKeysToDrop(['aleve', 'spouse::aleve', 'spouse::tylenol'], new Set(['tylenol']));
assert(dropped.includes('aleve') && dropped.includes('spouse::aleve'), 'removing a bottle clears the raw key and the namespaced copy');
assert(!dropped.includes('spouse::tylenol'), 'a bottle that only exists as a namespaced row stays when it is still saved');

const keptLegacy = cabinetKeysToDrop(['spouse::tylenol'], new Set(['tylenol']));
assert(keptLegacy.length === 0, 'a legacy namespaced bottle is kept when its raw key is still saved');

function childYearOk(year: number, nowYear: number) {
  return year >= nowYear - 17 && year <= nowYear;
}
assert(childYearOk(2010, 2026), 'a child birth year under 18 is accepted');
assert(!childYearOk(2008, 2026), 'a birth year that can already be 18 is rejected');
assert(!childYearOk(1900, 2026), 'an adult birth year is rejected for a child Cabinet');

console.log('household cabinet check ok');
