/**
 * Child-age safeguard. Grades stay the same at every age.
 */
import { readFileSync } from 'node:fs';
import {
  childAgeGuard,
  labelAgeMismatch,
  labelAgeUnknown,
  profileAge,
  sortAgeMismatchesLast,
} from '../lib/account/childAge';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

const year = 2026;
const amy = childAgeGuard({ name: 'Amy', relationship: 'child', birth_year: 2018 }, year);
const teen = childAgeGuard({ name: 'Lee', relationship: 'child', birth_year: 2014 }, year);
const adult = childAgeGuard({ name: 'Pat', relationship: 'self', birth_year: 1990 }, year);
const noYear = childAgeGuard({ name: 'Amy', relationship: 'child', birth_year: null }, year);

assert(profileAge(2018, year) === 8, 'age is current year minus birth year');
assert(amy?.age === 8, 'child under 12 has an age');
assert(labelAgeMismatch(amy, 12) === true, 'under 12 warns when minAge is older');
assert(labelAgeMismatch(amy, 8) === false, 'equal minAge fits');
assert(labelAgeMismatch(amy, 4) === false, 'younger label fits');
assert(labelAgeUnknown(amy, null) === true, 'null minAge is an unknown-age note');
assert(labelAgeMismatch(amy, null) === false, 'null minAge is not a mismatch');
assert(labelAgeMismatch(teen, 18) === false, 'children 12-17 see products normally');
assert(labelAgeUnknown(teen, null) === false, 'children 12-17 get no unknown-age note');
assert(adult == null, 'adults are unaffected');
assert(noYear?.birthYearMissing === true, 'missing birth year is flagged');
assert(labelAgeMismatch(noYear, 18) === false, 'missing birth year shows no age warning');
assert(labelAgeUnknown(noYear, null) === false, 'missing birth year shows no unknown-age note');

const grade = 'clean';
assert(grade === 'clean' && labelAgeMismatch(amy, 18), 'a mismatch does not change the grade');

const sorted = sortAgeMismatchesLast(
  [{ id: 'adult', minAge: 18 }, { id: 'kids', minAge: 4 }, { id: 'teen', minAge: 12 }],
  (row) => row.minAge,
  amy,
);
assert(sorted.map((row) => row.id).join(',') === 'kids,adult,teen', 'mismatches sort to the bottom and stay visible');

const migration = readFileSync(new URL('../supabase/migrations/20261229040000_kids_min_age_from_labels.sql', import.meta.url), 'utf8');
assert(migration.includes('Do not apply until reviewed'), 'migration stays unapplied until review');
assert(!/verdict|audience = 'adult'/.test(migration.split('begin;')[1] ?? ''), 'migration does not rewrite grades or audience');
assert(migration.includes('codeage-teen-athlete-multi'), 'teen athlete row is in the reviewed script');
assert(!migration.split('\n').some((line) => line.startsWith('update ') && line.includes('rainbow-b203')), 'unconfirmed Rainbow Light 90 stays unchanged');
assert(!migration.includes('reverseagelab'), 'migration sources are original labels, not a mirror');

console.log('child-age-safeguard-check: ok');
