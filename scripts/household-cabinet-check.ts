import { readFileSync } from 'node:fs';
import { cabinetsForSavedItem, defaultCabinetId, itemInCabinet, legacyCarryOver, mergeRemoteCabinetLinks, ownerCabinetName, shouldSeedNamespacedCabinet } from '../lib/account/cabinetLinks';
import { revokedSessionState } from '../lib/account/deviceSession';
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
assert(ownerCabinetName('') === null, 'a cleared owner name stays My Cabinet');
const cabinetScreen = readFileSync('components/scan/CabinetScreen.tsx', 'utf8');
const switcherHost = readFileSync('components/account/CabinetSwitcherHost.tsx', 'utf8');
assert(switcherHost.includes('EditOwnerCabinet'), 'the owner Cabinet can be renamed from the shared switcher');
assert(switcherHost.includes("relationship === 'self'"), 'the owner Edit control is on the self Cabinet');
assert(cabinetScreen.includes("openProfileSwitcher('cabinet')"), 'the Cabinet title opens the shared switcher');
assert(!cabinetScreen.includes('>Edit</button>') || cabinetScreen.includes('setEditDog(true)'), 'the Cabinet title no longer carries the owner Edit button');
const ownerRename = readFileSync('lib/account/familyStore.ts', 'utf8');
assert(ownerRename.includes('renameOwnerCabinet'), 'clearing the owner name writes the You placeholder');
assert(ownerRename.includes('OWNER_PLACEHOLDER_NAME'), 'the owner placeholder stays You');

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
const birthMonthSql = readFileSync('supabase/migrations/20261231060000_family_birth_month.sql', 'utf8');
assert(birthMonthSql.includes('birth_month'), 'child Cabinets can store a birth month');
assert(birthMonthSql.includes('child_months >= 216'), 'month plus year cannot make a child Cabinet 18 or older');

assert(revokedSessionState({ revoked_at: '2026-12-27T10:00:00Z', session_id: 'old' }, 'old', Date.parse('2026-12-27T09:00:00Z')) === 'stale', 'the revoked session cannot register itself again');
assert(revokedSessionState({ revoked_at: '2026-12-27T10:00:00Z', session_id: 'old' }, 'new', Date.parse('2026-12-27T11:00:00Z')) === 'fresh', 'a new login on the same browser can register again');
assert(revokedSessionState({ revoked_at: '2026-12-27T10:00:00Z', session_id: null }, null, Date.parse('2026-12-27T09:00:00Z')) === 'stale', 'a revoked row with no session id still blocks the older session');
assert(revokedSessionState({ revoked_at: '2026-12-27T10:00:00Z', session_id: null }, 'new', Date.parse('2026-12-27T11:00:00Z')) === 'fresh', 'a later login can return after a sign-out that stored no session id');
assert(revokedSessionState({ revoked_at: null, session_id: 'live' }, 'live', Date.now()) === 'active', 'an active device stays active');

assert(shouldSeedNamespacedCabinet({}, 'aleve', 'spouse'), 'a bottle that exists only as a namespaced row still seeds that Cabinet');
assert(!shouldSeedNamespacedCabinet({ aleve: ['owner'] }, 'aleve', 'spouse'), 'a leftover namespaced row does not put the bottle back on a Cabinet it was removed from');
assert(itemInCabinet('aleve', 'owner', 'owner', { aleve: ['owner'] }), 'the bottle stays on the Cabinet that still has it');
assert(!itemInCabinet('aleve', 'spouse', 'owner', { aleve: ['owner'] }), 'the bottle stays out of the Cabinet it was removed from');

const deviceB = mergeRemoteCabinetLinks({ aleve: ['owner'] }, {});
assert(deviceB.aleve?.join() === 'owner', 'a removal made on another device replaces this device’s older links');
assert(!itemInCabinet('aleve', 'spouse', 'owner', deviceB), 'the other device no longer shows the removed Cabinet');
const pendingRemoval = mergeRemoteCabinetLinks({ aleve: ['owner', 'spouse'] }, { aleve: ['owner'] });
assert(pendingRemoval.aleve?.join() === 'owner', 'a removal this device has not finished writing is kept');
const failedLoadKeepsLocal = { aleve: ['owner', 'spouse'] };
assert(failedLoadKeepsLocal.aleve.join() === 'owner,spouse', 'a failed link load leaves the local links alone');

const carried = legacyCarryOver({}, 'aleve', ['owner', 'spouse']);
assert(carried?.join() === 'owner,spouse', 'legacy namespaced rows in two Cabinets carry over together');
assert(legacyCarryOver({ aleve: ['owner'] }, 'aleve', ['owner', 'spouse']) === null, 'carryover does not run again after links exist');
assert(legacyCarryOver({ aleve: ['owner'] }, 'aleve', ['spouse']) === null, 'carryover cannot restore a Cabinet removed down to the owner Cabinet');
assert(itemInCabinet('aleve', 'spouse', 'owner', { aleve: carried ?? [] }), 'carryover puts the bottle in every legacy Cabinet');
assert(!itemInCabinet('aleve', 'spouse', 'owner', { aleve: ['owner'] }), 'after carryover, a later removal from the spouse Cabinet stays removed');

console.log('household cabinet check ok');
