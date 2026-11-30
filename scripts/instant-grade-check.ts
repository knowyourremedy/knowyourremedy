import { instantGradeFromLines, normalizeIngredient, unknownSentence, unsettledSentence } from '../lib/scan/instantGrade';
import { INSTANT_LOCKS, INSTANT_UNMATCHED } from '../lib/scan/instantLockMap';

function show(name: string, lines: string[]) {
  const result = instantGradeFromLines(lines);
  const tiers = lines.map((line) => {
    const key = normalizeIngredient(line);
    const tier = INSTANT_LOCKS[key] ?? (INSTANT_UNMATCHED[key] ? 'unmatched' : 'none');
    return `${line}=${tier}`;
  });
  console.log(name, JSON.stringify({
    graded: result.graded,
    verdict: result.verdict,
    retake: result.retake,
    readFailures: result.readFailures,
    unknown: result.unknown,
    unsettled: result.unsettled,
    tiers,
  }));
  return result;
}

function expectGrade(name: string, verdict: string, tier?: string) {
  const result = show(name, [name]);
  const key = normalizeIngredient(name);
  const got = INSTANT_LOCKS[key];
  if (!result.graded || result.verdict !== verdict || result.retake || result.unknown.length || result.unsettled.length) {
    throw new Error(`${name} expected ${verdict}, got ${JSON.stringify(result)}`);
  }
  if (tier && got !== tier) throw new Error(`${name} tier ${got} expected ${tier}`);
}

expectGrade('sugar', 'clean');
expectGrade('dextrose', 'clean');
expectGrade('mineral oil', 'clean');
expectGrade('starch', 'clean');
expectGrade('zinc oxide', 'clean');
expectGrade('tocopheryl acetate', 'clean');
expectGrade('tapioca dextrin', 'clean');
expectGrade('flavor', 'caution', 'limited');
expectGrade('flavors', 'caution', 'limited');
expectGrade('sodium lauryl sulfate', 'caution', 'limited');
expectGrade('simethicone', 'caution', 'limited');
expectGrade('iron oxide', 'caution', 'limited');
expectGrade('rice flour', 'caution', 'limited');
expectGrade('stearic acid', 'clean');
expectGrade('rice bran', 'clean');
expectGrade('talc', 'avoid');
expectGrade('caramel color', 'avoid');
expectGrade('titanium dioxide', 'avoid');
expectGrade('magnesium stearate', 'clean');
expectGrade('purified water', 'clean');
expectGrade('microcrystalline cellulose', 'clean');
expectGrade('glycerin', 'clean');
expectGrade('silicon dioxide', 'caution');
expectGrade('natural flavors', 'caution');

const conflict = show('conflict', ['annatto seed extract']);
if (conflict.graded || conflict.retake || conflict.unsettled.join(' ') !== 'annatto seed extract') {
  throw new Error(`conflict copy failed ${JSON.stringify(conflict)}`);
}
if (unsettledSentence('annatto seed extract') !== 'This ingredient doesn’t have a settled grade yet: annatto seed extract.') {
  throw new Error('settled sentence');
}
if (unknownSentence('annatto seed extract') === unsettledSentence('annatto seed extract')) {
  throw new Error('settled sentence matches the database sentence');
}

const dust = show('xylophone dust', ['xylophone dust']);
if (dust.graded || dust.retake || dust.unknown.join(' ') !== 'xylophone dust' || dust.unsettled.length) {
  throw new Error(`dust ${JSON.stringify(dust)}`);
}

const fragment = show('starch glycolate', ['starch glycolate']);
if (fragment.graded || !fragment.retake || fragment.readFailures.join(' ') !== 'starch glycolate') {
  throw new Error(`fragment ${JSON.stringify(fragment)}`);
}

const nine = show('major-nine', [
  'carnauba wax',
  'corn starch',
  'croscarmellose sodium',
  'hypromellose',
  'polyethylene glycol',
  'povidone',
  'pregelatinized starch',
  'sodium starch glycolate',
  'stearic acid',
]);
if (!nine.graded || nine.verdict == null) throw new Error(`major nine ${JSON.stringify(nine)}`);

const two = show('two-candidates', ['carnuba wax']);
if (two.graded || !two.retake) throw new Error(`two candidates matched ${JSON.stringify(two)}`);

const one = show('one-candidate', ['Canauba wax']);
if (!one.graded || one.verdict !== 'clean') throw new Error(`one candidate ${JSON.stringify(one)}`);

let lockedBad = 0;
for (const key of Object.keys(INSTANT_LOCKS)) {
  const result = instantGradeFromLines([key]);
  if (!result.graded || result.unknown.length || result.unsettled.length || result.retake) lockedBad += 1;
}
if (lockedBad) throw new Error(`${lockedBad} locked tokens did not grade`);

console.log('locks', Object.keys(INSTANT_LOCKS).length);
console.log('unmatched', Object.keys(INSTANT_UNMATCHED).length);
console.log('locked sweep', Object.keys(INSTANT_LOCKS).length - lockedBad);
