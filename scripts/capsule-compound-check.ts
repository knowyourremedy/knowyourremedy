import { instantGradeFromLines, splitLockedCompound } from '../lib/scan/instantGrade';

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
if (!color.graded || color.verdict !== 'clean' || color.flags.length !== 1 || color.flags[0]?.riskLevel !== 'cleared') {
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

console.log('capsule compound checks ok');
