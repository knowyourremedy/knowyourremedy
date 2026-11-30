import { instantGradeFromLines, normalizeIngredient } from '../lib/scan/instantGrade';
import { INSTANT_LOCKS, INSTANT_UNMATCHED } from '../lib/scan/instantLockMap';

function show(name: string, lines: string[]) {
  const result = instantGradeFromLines(lines);
  const tiers = lines.map((line) => {
    const key = normalizeIngredient(line);
    return `${line}=${INSTANT_LOCKS[key] ?? (INSTANT_UNMATCHED[key] ? 'unmatched' : 'none')}`;
  });
  console.log(name, JSON.stringify({
    graded: result.graded,
    verdict: result.verdict,
    retake: result.retake,
    readFailures: result.readFailures,
    unknown: result.unknown,
    tiers,
  }));
}

const locked = [
  'magnesium stearate',
  'purified water',
  'microcrystalline cellulose',
  'glycerin',
  'silicon dioxide',
  'natural flavors',
];
for (const name of locked) show(name, [name]);
show('talc', ['talc']);
show('caramel color', ['caramel color']);
show('titanium dioxide', ['titanium dioxide']);
show('stearic acid', ['stearic acid']);
show('c-fragment', ['starch glycolate']);
show('d-unknown', ['xylophone dust']);
show('typo-carnuba', ['carnuba wax']);
show('typo-canauba', ['Canauba wax']);
show('contains-prefix', ['Contains one or more of the following: corn starch, povidone']);

const nine = [
  'carnauba wax',
  'corn starch',
  'croscarmellose sodium',
  'hypromellose',
  'polyethylene glycol',
  'povidone',
  'pregelatinized starch',
  'sodium starch glycolate',
  'stearic acid',
];
show('major-nine', nine);
console.log('locks', Object.keys(INSTANT_LOCKS).length);
console.log('unmatched', Object.keys(INSTANT_UNMATCHED).length);
