import {
  cabinetScopeFor,
  keyInCabinetScope,
  legacyOwnerId,
  namespaceCabinetKey,
  nextProfileId,
  parseCabinetKey,
  pickerNeeded,
  rawKeysInScope,
  resolveActiveProfileId,
} from '../lib/account/familyCabinet';

const ray = { id: 'ray', created_at: '2026-01-01T00:00:00Z' };
const sam = { id: 'sam', created_at: '2026-02-01T00:00:00Z' };
const profiles = [sam, ray];

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

assert(resolveActiveProfileId([], 'ray') === null, 'zero profiles has no active profile');
assert(pickerNeeded(0, null) === false, 'zero profiles does not show the picker');

assert(resolveActiveProfileId([ray], null) === 'ray', 'one profile is selected automatically');
assert(pickerNeeded(1, 'ray') === false, 'one profile does not show the picker');

assert(resolveActiveProfileId(profiles, null) === 'sam', 'two profiles open on the first Cabinet');
assert(pickerNeeded(2, null) === true, 'two profiles show the picker');
assert(resolveActiveProfileId(profiles, 'sam') === 'sam', 'a stored choice stays active');
assert(pickerNeeded(2, 'sam') === false, 'a stored choice hides the picker');
assert(resolveActiveProfileId(profiles, 'missing') === 'sam', 'a missing stored id opens the first Cabinet');

assert(legacyOwnerId(profiles) === 'ray', 'the oldest profile owns unprefixed saves');
const rayScope = cabinetScopeFor(profiles, 'ray');
const samScope = cabinetScopeFor(profiles, 'sam');
assert(namespaceCabinetKey('sam', 'aleve') === 'sam::aleve', 'profile keys are namespaced');
assert(parseCabinetKey('sam::aleve').rawKey === 'aleve', 'a namespaced key parses');
assert(parseCabinetKey('aleve').profileId === null, 'an older key stays unprefixed');
assert(keyInCabinetScope('aleve', rayScope), 'the first profile still sees older saves');
assert(!keyInCabinetScope('aleve', samScope), 'another profile does not take older saves');
assert(keyInCabinetScope('sam::aleve', samScope), 'a profile sees its own namespaced key');
assert(!keyInCabinetScope('sam::aleve', rayScope), 'a namespaced key stays on that profile');
const raw = rawKeysInScope(['aleve', 'sam::aleve', 'ray::tylenol'], samScope);
assert(raw.length === 1 && raw[0] === 'aleve', 'scope parsing returns only that profile raw key');

assert(nextProfileId(['ray', 'sam'], 'ray', 1) === 'sam', 'swipe next moves forward');
assert(nextProfileId(['ray', 'sam'], 'sam', 1) === 'ray', 'swipe next wraps');
assert(nextProfileId(['ray', 'sam'], 'ray', -1) === 'sam', 'swipe previous wraps');
assert(nextProfileId(['ray', 'sam', 'ava'], 'sam', -1) === 'ray', 'swipe previous moves back');

console.log('family profile check ok');
