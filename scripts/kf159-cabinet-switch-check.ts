import { readFileSync } from 'node:fs';
import { cabinetDisplayName, scannerDisplayName, switcherRowLabel } from '../lib/account/cabinetSwitcher';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

const ray = { name: 'Ray', relationship: 'self', birth_year: 1988 };
const mia = { name: 'Mia', relationship: 'child', birth_year: 2019, birth_month: 4 };
const scout = { name: 'Scout', relationship: 'dog', birth_year: null };
const unnamed = { name: 'You', relationship: 'self', birth_year: 1988 };

assert(scannerDisplayName(ray) === 'Ray', 'Scanner pill uses the owner name');
assert(scannerDisplayName(mia).startsWith('Mia · '), 'Scanner pill adds the child age');
assert(scannerDisplayName(scout) === 'Scout', 'Scanner pill uses the dog name');
assert(scannerDisplayName(unnamed) === 'You', 'an unnamed owner stays You on Scanner');
assert(cabinetDisplayName(ray) === "Ray's Cabinet", 'Cabinet Deal$ uses the Cabinet name');
assert(cabinetDisplayName(unnamed) === 'My Cabinet', 'a cleared owner name stays My Cabinet');
assert(switcherRowLabel(mia, 'name').startsWith('Mia'), 'Scanner switcher rows use names');
assert(switcherRowLabel(mia, 'cabinet') === "Mia's Cabinet", 'Cabinet switcher rows use Cabinet names');

const app = readFileSync('components/scan/ScanPreviewApp.tsx', 'utf8');
const deals = readFileSync('components/scan/DealsLiveScreen.tsx', 'utf8');
const cabinet = readFileSync('components/scan/CabinetScreen.tsx', 'utf8');
const host = readFileSync('components/account/CabinetSwitcherHost.tsx', 'utf8');

assert(app.includes('CabinetNamePill'), 'Scanner and Deal$ render the name pill');
assert(app.includes("tab === 'home' || tab === 'deals'"), 'the pill shows on Scanner and the whole Deal$ tab');
assert(!app.includes("tab === 'deals' && dealsSubtab === 'cabinet'"), 'the pill is no longer limited to Cabinet Deal$');
assert(!/pillShows[\s\S]{0,180}tab === 'search'/.test(app), 'the pill stays off Search, History, and Cabinet');
assert(app.includes('family.profiles.length >= 2'), 'the pill shows only with 2 or more Cabinets');
assert(app.includes('!pillShows ? <DogStrip') || app.includes('activeDog && !pillShows'), 'the dog strip hides while the pill shows');
assert(app.includes('dog={Boolean(activeDog)}'), 'the dog icon stays beside the logo');
assert(cabinet.includes('minHeight: 44'), 'the Cabinet title chip is at least 44px');
assert(cabinet.includes("openProfileSwitcher('cabinet')"), 'the Cabinet title opens the shared switcher');
assert(!cabinet.includes('setEditOwner(true)'), 'the Cabinet title no longer has an owner Edit button');
assert(host.includes('minHeight: 44') && host.includes('Edit'), 'each switcher row has a 44px Edit');
assert(host.includes('Add family member') && host.includes('Add a dog'), 'the switcher keeps add rows');
assert(host.includes('Delete {deleteTarget.name}'), 'Delete stays on a non-owner Cabinet');
assert(host.includes("relationship !== 'self'"), 'Delete stays off the owner Cabinet');
assert(host.includes('EditOwnerCabinet'), 'owner Edit still opens the owner rename flow');
assert(deals.includes('loadedRef'), 'human Deal$ keep the loaded snapshot for a Cabinet switch');
assert(deals.includes('scrollTop = 0'), 'a Cabinet switch scrolls Deal$ to the top');
assert(deals.includes('aria-label="Loading deal$"'), 'Deal$ still has a loading label for a first load');
assert(deals.includes('dogSwitch && !hold'), 'a dog switch keeps the current Deal$ list while the next list loads');

console.log('kf159 cabinet switch check ok');
