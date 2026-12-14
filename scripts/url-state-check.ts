import { applyViewToSearch, parseViewSearch, sanitizeCategory } from '../lib/scan/viewUrl';

function same(label: string, got: unknown, expected: unknown) {
  const a = JSON.stringify(got);
  const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${label}\n got ${a}\n expected ${b}`);
}

const parsed = parseViewSearch('?barcode=025866592988&tab=search&cat=Allergies&q=aleve&verdict=clean,nope,caution&form=Liquid+%26+Drops,Nope&item=aleve-liquid-gels');
same('parse', parsed, {
  tab: 'search',
  query: 'aleve',
  category: 'Allergies',
  verdicts: ['clean', 'caution'],
  forms: ['Liquid & Drops'],
  kids: false,
  item: 'aleve-liquid-gels',
  deal: null,
});

const round = applyViewToSearch('?barcode=025866592988&extra=1', parsed);
const again = parseViewSearch(round);
same('round trip', again, parsed);
if (!round.includes('barcode=025866592988') || !round.includes('extra=1')) {
  throw new Error(`unrelated params dropped ${round}`);
}

const history = applyViewToSearch(round, { ...parsed, tab: 'history', item: null });
if (/[?&](cat|q|verdict|form|kids|item|deal)=/.test(history)) throw new Error(`search params stayed ${history}`);
if (!history.includes('tab=history') || !history.includes('barcode=025866592988')) {
  throw new Error(`history url ${history}`);
}

same('bad tab', parseViewSearch('?tab=nope&cat=Allergies').tab, 'home');
same('missing tab', parseViewSearch('?q=aleve').tab, 'home');
same('home stays', parseViewSearch('?tab=home').tab, 'home');
same('deals tab', parseViewSearch('?tab=deals').tab, 'deals');
const deals = applyViewToSearch('?barcode=1', { ...parsed, tab: 'deals', item: null });
if (!deals.includes('tab=deals') || /[?&](cat|q|verdict|form|kids|item|deal)=/.test(deals)) {
  throw new Error(`deals url ${deals}`);
}
same('bad verdicts', parseViewSearch('?tab=search&verdict=usable,notclean').verdicts, []);
same('search hidden off tab', parseViewSearch('?tab=cabinet&cat=Allergies&q=aleve').category, null);

same('known category', sanitizeCategory('Allergies', ['Allergies', 'Cold & Flu']), 'Allergies');
same('unknown category', sanitizeCategory('Not a shelf', ['Allergies']), null);
same('catalog not ready', sanitizeCategory('Allergies', []), 'Allergies');

const filtered = applyViewToSearch('', {
  tab: 'search',
  query: 'tudca',
  category: 'Liver',
  verdicts: ['caution'],
  forms: ['Liquid & Drops'],
  kids: true,
  item: null,
  deal: null,
});
const cleared = applyViewToSearch(filtered, {
  tab: 'search',
  query: 'tudca',
  category: null,
  verdicts: [],
  forms: [],
  kids: false,
  item: null,
  deal: null,
});
const clearedView = parseViewSearch(cleared);
if (clearedView.category !== null || clearedView.verdicts.length > 0 || clearedView.forms.length > 0 || clearedView.kids) {
  throw new Error(`cleared category kept filters ${cleared}`);
}
if (cleared.includes('cat=') || cleared.includes('verdict=') || cleared.includes('form=') || cleared.includes('kids=')) {
  throw new Error(`cleared url kept filters ${cleared}`);
}
if (!filtered.includes('kids=1')) throw new Error(`kids filter was dropped ${filtered}`);
const highlighted = applyViewToSearch('?barcode=1', { ...parsed, tab: 'deals', item: null, deal: 'gol-vitamin-code-raw-b12' });
if (!highlighted.includes('tab=deals') || !highlighted.includes('deal=gol-vitamin-code-raw-b12')) {
  throw new Error(`deal highlight url ${highlighted}`);
}
same('deal param', parseViewSearch(highlighted).deal, 'gol-vitamin-code-raw-b12');

console.log('url state checks ok');
