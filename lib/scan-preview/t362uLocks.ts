import { isColorOnlyBetaCarotene, isVitaminAFromBetaCarotene } from './limitedStackEligibility';
import { t220uLock } from './t220uLocks';
import { t240uNorm } from './t240uLocks';
import { t314uAlias } from './t314uLocks';
import type { T320uHit } from './t320uLocks';
import { t361uResolve } from './t361uLocks';

const WHY = 'Beta-carotene is a plant pigment. It is included for its plant compounds. Beta-carotene is graded Limited when it is used as a carotenoid part rather than as the vitamin A source (EFSA and FDA distinguish refined carotenoid fractions from whole-food sources).';

function isCarotenoidBetaCarotene(name: string): boolean {
  if (isVitaminAFromBetaCarotene(name)) return false;
  if (t240uNorm(name) === 'beta carotene') return true;
  const alias = t314uAlias(name);
  return Boolean(alias && t240uNorm(alias) === 'beta carotene');
}

/** The existing Limited, counting Beta-Carotene lock. The why applies only as a carotenoid part. */
export function t362uResolve(name: string, form?: string): T320uHit | undefined {
  const color = isColorOnlyBetaCarotene(name) ? t220uLock(name) : undefined;
  if (color) return { lock: color, mark: 't220u' };
  const hit = t361uResolve(name, form);
  if (!hit || !isCarotenoidBetaCarotene(name)) return hit;
  if (hit.lock.grade !== 'limited' || !hit.lock.counts) return hit;
  return { lock: { grade: 'limited', counts: true, why: WHY }, mark: 't362u' };
}

if (process.env.NODE_ENV !== 'production') {
const part = t362uResolve('Beta-Carotene', 'capsule');
if (part?.mark !== 't362u' || part.lock.grade !== 'limited' || !part.lock.counts || part.lock.why !== WHY) {
    throw new Error('t362u beta carotene');
  }
}

if (process.env.NODE_ENV !== 'production') {
const color = t362uResolve('Beta-Carotene (color)', 'capsule');
if (color?.mark !== 't220u' || color.lock.grade !== 'cleared' || color.lock.counts || color.lock.why === WHY) {
    throw new Error('t362u color');
  }
const forColor = t362uResolve('Beta Carotene (for color)', 'capsule');
if (forColor?.mark !== 't220u' || forColor.lock.grade !== 'cleared' || forColor.lock.counts) {
    throw new Error('t362u for color');
  }
}

if (process.env.NODE_ENV !== 'production') {
const source = t362uResolve('Vitamin A (as Beta-Carotene)', 'capsule');
if (source?.mark === 't362u' || source?.lock.grade !== 'cleared' || source.lock.why === WHY) throw new Error('t362u vitamin a');
if (t361uResolve('Beta-Carotene', 'capsule')?.lock.why) throw new Error('t362u overwrote t361');
if (t362uResolve('Rebaudioside A', 'tablet')?.mark === 't362u') throw new Error('t362u other limited');
}
