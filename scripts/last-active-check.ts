import { lastUsedLine, localDay } from '../lib/account/lastUsed';

const day = localDay(new Date(2026, 11, 7, 15, 4));
if (day !== '2026-12-07') throw new Error(`local day ${day}`);

const redeemed = '2026-12-05T17:21:31.000Z';
const active = '2026-12-07T15:04:00.000Z';
const shown = (iso: string) => `FMT ${iso}`;
if (lastUsedLine('a@example.com', null, redeemed, shown) !== `Last used by a@example.com · FMT ${redeemed}`) {
  throw new Error('missing activity did not fall back to the redeemed time');
}
if (lastUsedLine('a@example.com', active, redeemed, shown) !== `Last used by a@example.com · FMT ${active}`) {
  throw new Error('last activity was not shown');
}
if (lastUsedLine(null, null, null, shown) !== 'Last used by a tester') {
  throw new Error('empty used card copy changed');
}
if (lastUsedLine('a@example.com', active, redeemed, shown).includes('Redeemed by')) {
  throw new Error('used card still says Redeemed by');
}

console.log('last active checks ok');
