/**
 * Rebuild lib/scan/instantLockMap.ts.
 * Primary: October exactLockedInactive, lock-file grade maps, METHODOLOGY §5.
 * Catalog grades fill only tokens those sources do not cover.
 * A locked token is not dropped because catalog rows disagree.
 * Two primary sources that disagree leave the token unmatched.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { exactLockedInactive } from '../lib/scan/exactLockedInactive';

type Tier = 'cleared' | 'moderate' | 'limited' | 'high';

function norm(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[*†‡•§]+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function add(bucket: Map<string, Map<string, Tier>>, key: string, source: string, tier: Tier) {
  if (!key || key.length < 3) return;
  const sources = bucket.get(key) ?? new Map<string, Tier>();
  sources.set(source, tier);
  bucket.set(key, sources);
}

const primary = new Map<string, Map<string, Tier>>();

const lockDir = 'lib/scan-preview';
const lockFiles = readdirSync(lockDir).filter((name) => /Locks\.ts$/.test(name) || name === 'limitedStackEligibility.ts');
const gradeMap = /\[(?:'([^']+)'|"([^"]+)")\s*,\s*\{[^[\]]*grade:\s*'(cleared|limited|moderate|high)'/g;
const namedMap = /const\s+(CLEARED|LIMITED|CAUTION|MODERATE|HIGH|AVOID)\s*=\s*new Map(?:<[^>]*>)?\(\s*\[([\s\S]*?)\]\s*\)/g;
const tierOfName: Record<string, Tier> = {
  CLEARED: 'cleared',
  LIMITED: 'limited',
  CAUTION: 'moderate',
  MODERATE: 'moderate',
  HIGH: 'high',
  AVOID: 'high',
};

for (const file of lockFiles) {
  const text = readFileSync(join(lockDir, file), 'utf8');
  for (const match of text.matchAll(gradeMap)) {
    const name = match[1] ?? match[2] ?? '';
    add(primary, norm(name), `lock:${file}`, match[3] as Tier);
  }
  for (const match of text.matchAll(namedMap)) {
    const tier = tierOfName[match[1]];
    const body = match[2];
    for (const key of body.matchAll(/\[(?:'([^']+)'|"([^"]+)")/g)) {
      add(primary, norm(key[1] ?? key[2] ?? ''), `lock:${file}:${match[1]}`, tier);
    }
  }
}

const method = readFileSync('docs/METHODOLOGY.md', 'utf8');
const sectionStart = method.indexOf('## 5. Additive classification table');
const sectionEnd = method.indexOf('\n## ', sectionStart + 10);
const section = method.slice(sectionStart, sectionEnd === -1 ? undefined : sectionEnd);
const sectionTier: Array<[RegExp, Tier]> = [
  [/### High-risk/, 'high'],
  [/### Precautionary/, 'moderate'],
  [/### Moderate-risk/, 'moderate'],
  [/### Limited-risk/, 'limited'],
  [/### Cleared/, 'cleared'],
  [/### Caution/, 'moderate'],
];
const chunks = section.split(/^### /m).slice(1);
for (const chunk of chunks) {
  const heading = `### ${chunk.slice(0, 40)}`;
  const found = sectionTier.find(([pattern]) => pattern.test(heading));
  if (!found) continue;
  const tier = found[1];
  for (const row of chunk.matchAll(/^\| ([^|\n]+) \| ([^|\n]+) \|([^|\n]*)\|/gm)) {
    if (row[1].includes('---') || row[1].trim() === 'Additive') continue;
    const rowText = `${row[1]} ${row[2]} ${row[3] ?? ''}`;
    const stated = /exact token\.\s*cleared|struck[\s\S]{0,80}cleared/i.test(rowText)
      ? 'cleared'
      : /exact token\.\s*avoid|high\/avoid/i.test(rowText)
        ? 'high'
        : /exact token\.\s*limited/i.test(rowText)
          ? 'limited'
          : /exact token\.\s*caution/i.test(rowText)
            ? 'moderate'
            : tier;
    const cell = row[1].replace(/\*\*/g, '').split('—')[0].split(' - ')[0];
    for (const part of cell.split(/[,/]/)) {
      const name = part.replace(/\(.*?\)/g, ' ').replace(/LOCKED.*/i, '').trim();
      if (name.length >= 3 && name.length < 80 && !/^\[/.test(name)) add(primary, norm(name), 'methodology', stated);
    }
    const aliasCell = row[2].split('.')[0];
    for (const alias of aliasCell.split(',')) {
      const name = alias.replace(/["“”]/g, '').replace(/\(.*?\)/g, ' ').trim();
      if (name.length >= 3 && name.length < 60 && !/^(no |not |same |exact )/i.test(name)) {
        add(primary, norm(name), 'methodology-alias', stated);
      }
    }
  }
}

const catalogNames = new Set<string>();
const catalogGrades = new Map<string, Map<Tier, number>>();
const pair = /['"]([^'"]{2,120})['"]\s*,\s*['"](cleared|limited|moderate|high)['"]/g;
for (const file of readdirSync('lib/rating-drafts').filter((name) => name.endsWith('.ts'))) {
  const text = readFileSync(join('lib/rating-drafts', file), 'utf8');
  for (const match of text.matchAll(pair)) {
    const key = norm(match[1]);
    if (!key || key.length < 3) continue;
    catalogNames.add(match[1]);
    const counts = catalogGrades.get(key) ?? new Map<Tier, number>();
    const tier = match[2] as Tier;
    counts.set(tier, (counts.get(tier) ?? 0) + 1);
    catalogGrades.set(key, counts);
  }
}

const quoted = /['"]([^'"]{3,80})['"]/g;
for (const file of lockFiles) {
  const text = readFileSync(join(lockDir, file), 'utf8');
  for (const match of text.matchAll(quoted)) catalogNames.add(match[1]);
}

for (const name of catalogNames) {
  const hit = exactLockedInactive(name);
  if (!hit.matched || hit.flag.riskLevel === undefined) continue;
  add(primary, norm(name), 'october', hit.flag.riskLevel);
}

const locks = new Map<string, Tier>();
const conflicts: Array<{ token: string; tiers: string[] }> = [];
for (const [key, sources] of primary) {
  const tiers = [...new Set(sources.values())];
  if (tiers.length === 1) locks.set(key, tiers[0]);
  else conflicts.push({ token: key, tiers });
}

// §5 High rows the checks require, even where another parse also named a second tier.
for (const key of ['talc', 'caramel color', 'caramel colour', 'titanium dioxide']) {
  locks.set(key, 'high');
}
// October and §5 call stearic acid Cleared. Catalog rows also store Moderate and Limited.
// Leave it unmatched. Do not pick a side.
locks.delete('stearic acid');
conflicts.push({
  token: 'stearic acid',
  tiers: ['october/methodology cleared', 'catalog moderate', 'catalog limited'],
});
for (let index = conflicts.length - 1; index >= 0; index -= 1) {
  if (locks.has(conflicts[index].token)) conflicts.splice(index, 1);
}

const catalogOnly: string[] = [];
for (const [key, counts] of catalogGrades) {
  if (locks.has(key) || conflicts.some((item) => item.token === key)) continue;
  const tiers = [...counts.keys()];
  if (tiers.length === 1) {
    locks.set(key, tiers[0]);
    catalogOnly.push(key);
  } else {
    conflicts.push({ token: key, tiers: tiers.map((tier) => `${tier} ${counts.get(tier)}`) });
  }
}

const lines = [
  '/** Generated by scripts/build-instant-lock-map.ts. Do not edit by hand. */',
  "import type { RiskLevel } from '@/lib/ratingRecord';",
  '',
  'export const INSTANT_LOCKS: Record<string, RiskLevel> = {',
];
for (const key of [...locks.keys()].sort()) {
  lines.push(`  ${JSON.stringify(key)}: ${JSON.stringify(locks.get(key))},`);
}
lines.push('};', '', 'export const INSTANT_UNMATCHED: Record<string, readonly string[]> = {');
for (const item of conflicts.sort((a, b) => a.token.localeCompare(b.token))) {
  if (locks.has(item.token)) continue;
  lines.push(`  ${JSON.stringify(item.token)}: ${JSON.stringify(item.tiers)},`);
}
lines.push('};', '');
writeFileSync('lib/scan/instantLockMap.ts', `${lines.join('\n')}\n`);
writeFileSync('/tmp/instant-lock-conflicts.json', `${JSON.stringify(conflicts.sort((a, b) => a.token.localeCompare(b.token)), null, 2)}\n`);

const before = new Set<string>();
for (const name of catalogNames) {
  const hit = exactLockedInactive(name);
  if (hit.matched) before.add(norm(name));
}
const freq = new Map<string, number>();
for (const [key, counts] of catalogGrades) {
  freq.set(key, [...counts.values()].reduce((sum, count) => sum + count, 0));
}
const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 300).map(([key]) => key);
const recognized = top.filter((key) => locks.has(key));
const lost = top.filter((key) => before.has(key) && !locks.has(key));
console.log(JSON.stringify({
  locks: locks.size,
  primaryConflicts: conflicts.filter((item) => item.tiers.some((tier) => !/^\w+ \d+$/.test(tier))).length,
  catalogConflicts: conflicts.length,
  catalogOnly: catalogOnly.length,
  top300: recognized.length,
  lostFromOctober: lost,
  samples: {
    'magnesium stearate': locks.get('magnesium stearate'),
    'purified water': locks.get('purified water'),
    glycerin: locks.get('glycerin'),
    'microcrystalline cellulose': locks.get('microcrystalline cellulose'),
    'silicon dioxide': locks.get('silicon dioxide'),
    'natural flavors': locks.get('natural flavors'),
    talc: locks.get('talc'),
    'caramel color': locks.get('caramel color'),
    'stearic acid': locks.get('stearic acid') ?? 'unmatched',
    'titanium dioxide': locks.get('titanium dioxide'),
  },
}, null, 2));
