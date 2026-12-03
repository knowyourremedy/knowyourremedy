import { HEADER_CONTENT_ROW_PX, normalizeProfileName, PROFILE_MENU_MAX_HEIGHT, PROFILE_MENU_WIDTH } from '../lib/account/profileName';
import { cabinetScopeFor, legacyOwnerId } from '../lib/account/familyCabinet';

if (normalizeProfileName('  ') !== null) throw new Error('blank name');
if (normalizeProfileName('B') !== 'B') throw new Error('initial');
if (normalizeProfileName('  JD  ') !== 'JD') throw new Error('initials');
if (normalizeProfileName("Mary-Jane") !== 'Mary-Jane') throw new Error('hyphen');
if (normalizeProfileName('a'.repeat(41)) !== null) throw new Error('long name');
if (normalizeProfileName('ok!') !== null) throw new Error('punctuation');
if (HEADER_CONTENT_ROW_PX !== 46) throw new Error('header row');
if (!PROFILE_MENU_WIDTH.includes('100vw - 24px')) throw new Error('menu width');
if (!PROFILE_MENU_MAX_HEIGHT.includes('safe-area-inset-top') || !PROFILE_MENU_MAX_HEIGHT.includes('safe-area-inset-bottom')) {
  throw new Error('menu height');
}
const first = { id: 'self', created_at: '2026-01-01T00:00:00.000Z' };
const later = { id: 'kid', created_at: '2026-02-01T00:00:00.000Z' };
if (legacyOwnerId([later, first]) !== 'self') throw new Error('legacy owner');
const scope = cabinetScopeFor([first], 'self');
if (!scope.legacyOwner || scope.profileId !== 'self') throw new Error('self keeps the cabinet');

console.log('profile menu checks ok');
