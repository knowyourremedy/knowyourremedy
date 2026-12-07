import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { INSTANT_LOCKS, INSTANT_UNMATCHED } from '../lib/scan/instantLockMap';

const path = 'lib/scan/instantLockMap.ts';
const before = readFileSync(path, 'utf8');
execSync('npx tsx scripts/build-instant-lock-map.ts', { stdio: 'pipe' });
const after = readFileSync(path, 'utf8');
if (before !== after) {
  writeFileSync(path, before);
  throw new Error('instant lock map differs from a fresh scripts/build-instant-lock-map.ts rebuild');
}

const rules = readFileSync('lib/scan/gradeRules.ts', 'utf8');
if (!rules.includes("from '@/lib/scan/instantLockMap'")) {
  throw new Error('gradeRules must consume the generated instant lock map');
}
if (/export const INSTANT_LOCKS/.test(rules)) {
  throw new Error('gradeRules must not replace the generated lock map');
}

const unmatched = Object.keys(INSTANT_UNMATCHED);
if (unmatched.length !== 16) {
  throw new Error(`INSTANT_UNMATCHED allowlist is ${unmatched.length}, expected 16`);
}
for (const token of unmatched) {
  if (INSTANT_LOCKS[token]) throw new Error(`${token} is locked and unmatched`);
}

console.log('instant lock drift check ok');
