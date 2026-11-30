import { instantGradeFromLines } from '../lib/scan/instantGrade';
import { INSTANT_LOCKS } from '../lib/scan/instantLockMap';

const appRead = [
  'carnuba wax',
  'corn starch',
  'polyethylene glycol',
  'pregelatinized starch',
  'starch glycolate',
  'may contain one or more of these ingredients',
];

const label = 'carnauba wax, corn starch*, croscarmellose sodium*, hypromellose, polyethylene glycol, povidone, pregelatinized starch, sodium starch glycolate*, stearic acid *may contain one or more of these ingredients';

const nine = label
  .replace(/\*may contain[\s\S]*$/i, '')
  .split(',')
  .map((part) => part.replace(/[*†‡]/g, '').trim())
  .filter(Boolean);

function show(name: string, lines: string[]) {
  const result = instantGradeFromLines(lines);
  console.log(name, JSON.stringify({
    graded: result.graded,
    verdict: result.verdict,
    retake: result.retake,
    readFailures: result.readFailures,
    unknown: result.unknown,
  }));
}

show('a-app-read', appRead);
show('a-nine-clean', nine);
show('b-label-text', [label]);
show('c-fragment', ['starch glycolate']);
show('d-unknown', ['xylophone dust']);
show('e-high', ['titanium dioxide']);

const top = Object.keys(INSTANT_LOCKS);
console.log('lock count', top.length);
console.log('titanium', INSTANT_LOCKS['titanium dioxide']);
console.log('peg', INSTANT_LOCKS['polyethylene glycol']);
console.log('stearic', INSTANT_LOCKS['stearic acid']);
