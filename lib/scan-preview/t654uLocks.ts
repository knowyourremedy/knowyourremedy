import type { T320uHit } from './t320uLocks';
import { t412uResolve } from './t412uLocks';

type Lock = { grade: 'cleared' | 'limited' | 'moderate' | 'high'; counts: boolean; why: string };

const RESISTANT =
  'Resistant dextrin is a soluble fiber, usually made from corn or wheat starch. It is used as a prebiotic fiber or carrier.';
const PREBIOTIC =
  'Prebiotic fiber is a soluble plant fiber that feeds beneficial gut bacteria. The label does not name which specific prebiotic fiber is used.';
const MCT =
  'MCT (from coconut oil) is a refined medium-chain triglyceride oil from coconut oil. It is used as a carrier oil in softgels and capsules.';

const CLEARED: Array<[string, string]> = [
  ['Resistant dextrin', RESISTANT],
  ['Prebiotic fiber', PREBIOTIC],
  ['MCT (from coconut oil)', MCT],
];

function keyOf(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const BY_KEY = new Map<string, Lock>();
for (const [name, why] of CLEARED) {
  const key = keyOf(name);
  if (BY_KEY.has(key)) throw new Error(`t654u duplicate ${name}`);
  if (process.env.NODE_ENV !== 'production') {
    if (t412uResolve(name, 'softgel') || t412uResolve(name, 'gummy')) throw new Error(`t654u conflict ${name}`);
  }
  BY_KEY.set(key, { grade: 'cleared', counts: false, why });
}

/** Cleared locks for resistant dextrin, prebiotic fiber, and MCT from coconut oil. A prior lock wins. */
export function t654uResolve(name: string, form?: string): T320uHit | undefined {
  const exact = BY_KEY.get(keyOf(name));
  if (exact) return { lock: exact, mark: 't654u' };
  return t412uResolve(name, form);
}

if (process.env.NODE_ENV !== 'production') {
  for (const [name, why] of CLEARED) {
    const hit = t654uResolve(name, 'softgel');
    if (hit?.mark !== 't654u' || hit.lock.grade !== 'cleared' || hit.lock.counts || hit.lock.why !== why) {
      throw new Error(`t654u ${name}`);
    }
  }
  if (t654uResolve('dextrin', 'softgel')?.mark === 't654u') throw new Error('t654u bare dextrin');
  if (t654uResolve('wheat dextrin', 'softgel')?.mark === 't654u') throw new Error('t654u wheat dextrin');
  if (t654uResolve('digestion-resistant maltodextrin', 'softgel')?.mark === 't654u') throw new Error('t654u digestion resistant');
  if (t654uResolve('fibersol (maltodextrin)', 'softgel')?.mark === 't654u') throw new Error('t654u fibersol');
  if (t654uResolve('MCT', 'softgel')?.mark === 't654u') throw new Error('t654u bare mct');
  if (t654uResolve('Medium Chain Triglycerides', 'softgel')?.mark === 't654u') throw new Error('t654u unlabeled mct');
  if (t654uResolve('goMCT®', 'softgel')?.mark === 't654u') throw new Error('t654u gomct');
  if (t654uResolve('Organic MCT Oil', 'softgel')?.mark === 't654u') throw new Error('t654u organic mct');
  if (t654uResolve('MCT oil (from coconut oil)', 'softgel')?.mark === 't654u') throw new Error('t654u mct oil print');
}
