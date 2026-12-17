import { instantGradeFromLines, splitLockedCompound } from '../lib/scan/gradeRules';

function graded(line: string) {
  return instantGradeFromLines([line]);
}

function assertClean(line: string) {
  const grade = graded(line);
  if (!grade.graded || grade.verdict !== 'clean' || grade.unknown.length > 0 || grade.readFailures.length > 0) {
    throw new Error(`${line} did not grade clean ${grade.verdict} unknown=${grade.unknown.join('|')} retake=${grade.readFailures.join('|')}`);
  }
}

assertClean('vegetarian capsule (cellulose, water)');
assertClean('vegetarian capsules (cellulose, water)');
assertClean('pullulan capsule (pullulan)');
assertClean('capsule (cellulose, purified water)');
assertClean('vegetarian capsule (cellulose, USP purified water)');
assertClean('cellulose capsule (cellulose, water)');
assertClean('hypromellose capsule (hypromellose, water)');

const color = graded('Beta-Carotene (color)');
if (!color.graded || color.verdict !== 'caution' || color.flags.length !== 1 || color.flags[0]?.riskLevel !== 'moderate') {
  throw new Error(`Beta-Carotene (color) changed ${color.verdict} ${color.flags.map((flag) => flag.name).join('|')}`);
}
if (splitLockedCompound('Beta-Carotene (color)') !== null) {
  throw new Error('Beta-Carotene (color) was split');
}

const unlocked = graded('vegetarian capsule (cellulose, mysterywax999)');
if (unlocked.graded || unlocked.unknown.join(' ') !== 'vegetarian capsule (cellulose, mysterywax999)' || unlocked.readFailures.length > 0) {
  throw new Error(`unlocked inner was split or retaken ${unlocked.unknown.join('|')} ${unlocked.readFailures.join('|')}`);
}
if (splitLockedCompound('vegetarian capsule (cellulose, mysterywax999)') !== null) {
  throw new Error('unlocked inner split');
}

const capsule = graded('capsule (cellulose, water)');
if (capsule.readFailures.length > 0 || capsule.unknown.length > 0 || capsule.verdict !== 'clean') {
  throw new Error(`capsule retake ${capsule.readFailures.join('|')} ${capsule.unknown.join('|')}`);
}

const glaze = splitLockedCompound('Vegetable oil (with carnauba wax)');
if (!glaze || glaze.length < 2) throw new Error('glaze split changed');

const panel = instantGradeFromLines([
  'vegetarian capsule (cellulose, water)',
  'ascorbyl palmitate',
  'hypoallergenic plant fiber (cellulose)',
]);
if (panel.unknown.some((line) => /vegetarian capsule/i.test(line)) || panel.readFailures.some((line) => /vegetarian capsule/i.test(line))) {
  throw new Error(`Pure Encapsulations capsule line still blocked ${panel.unknown.join('|')}`);
}

const magnesium = instantGradeFromLines([
  'Vegetable Oil (Soybean Oil and/or Medium Chain Triglycerides Oil)',
  'Gelatin',
  'Glycerin',
  'Lecithin',
  'Yellow Beeswax',
  'Colors Added (Including Carmine)',
]);
if (magnesium.verdict !== 'caution' || magnesium.unknown.length > 0 || magnesium.readFailures.length > 0) {
  throw new Error(`magnesium citrate ${magnesium.verdict} unknown=${magnesium.unknown.join('|')} retake=${magnesium.readFailures.join('|')}`);
}
const oil = magnesium.flags.find((flag) => /vegetable oil/i.test(flag.name));
const colors = magnesium.flags.find((flag) => /colors added/i.test(flag.name));
if (!oil || oil.riskLevel !== 'limited' || magnesium.flags.filter((flag) => /vegetable oil/i.test(flag.name)).length !== 1) {
  throw new Error(`oil line ${oil?.riskLevel} ${magnesium.flags.map((flag) => flag.name).join('|')}`);
}
if (!colors || colors.riskLevel !== 'limited' || !/carmine/i.test(colors.why ?? '')) {
  throw new Error(`colors line ${colors?.riskLevel} ${colors?.why}`);
}
if (!/soybean oil is cleared/i.test(oil.why ?? '') || !/medium chain triglycerides oil is limited/i.test(oil.why ?? '')) {
  throw new Error(`oil note ${oil.why}`);
}
if (!magnesium.honestNote.includes(oil.why ?? 'missing') || magnesium.flags.some((flag) => flag.name === 'Vegetable Oil')) {
  throw new Error('named-inside stacked the base or dropped the note');
}
const clearedRest = ['Gelatin', 'Glycerin', 'Lecithin', 'Yellow Beeswax'];
for (const name of clearedRest) {
  const flag = magnesium.flags.find((item) => item.name === name);
  if (!flag || flag.riskLevel !== 'cleared') throw new Error(`${name} was not Cleared`);
}

const juice = graded('lemon fruit juice (to preserve freshness)');
if (!juice.graded || juice.verdict !== 'clean' || juice.flags.length !== 1 || juice.flags[0]?.riskLevel !== 'cleared') {
  throw new Error(`lemon juice ${juice.verdict} ${juice.unknown.join('|')} ${juice.readFailures.join('|')}`);
}
if (juice.flags[0]?.name !== 'lemon fruit juice') throw new Error(`purpose paren stayed ${juice.flags[0]?.name}`);

const hfcs = graded('high fructose corn syrup');
if (hfcs.verdict === 'clean' || hfcs.flags[0]?.riskLevel === 'cleared') {
  throw new Error('HFCS was cleared by the juice rule');
}
const damning = graded('partially hydrogenated mysteryoil');
if (damning.graded || damning.verdict === 'clean') throw new Error('a damning modifier was guessed');
const lozenge = graded('lemon oil in lozenges');
if (lozenge.verdict === 'clean') throw new Error('in lozenges inherited lemon oil');
const shellfish = graded('glucosamine (from shellfish)');
if (shellfish.flags[0]?.name === 'glucosamine' && shellfish.verdict === 'clean') {
  throw new Error('an identity parenthesis was stripped');
}

console.log('capsule compound checks ok');
