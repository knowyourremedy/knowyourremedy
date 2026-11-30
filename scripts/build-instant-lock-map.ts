/**
 * Rebuild lib/scan/instantLockMap.ts.
 *
 * Lock files and METHODOLOGY §5 are the source. Each lock carries its t-number.
 * The highest t-number wins. An older source that grades the same token
 * differently is not a conflict. A token is unmatched only when the latest
 * round is tied, or every source is undated and the tiers disagree.
 * Catalog grades fill tokens those locks do not cover.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { exactLockedInactive } from '../lib/scan/exactLockedInactive';

type Tier = 'cleared' | 'moderate' | 'limited' | 'high';
type Hit = { tier: Tier; round: number | null; source: string };

function norm(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[*†‡•§]+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function roundOf(text: string): number | null {
  const match = /t(\d{2,3})[ue]?(?!\d)/i.exec(text);
  return match ? Number(match[1]) : null;
}

function add(bucket: Map<string, Hit[]>, key: string, hit: Hit) {
  if (!key || key.length < 3 || key.length > 80 || /^\d+$/.test(key) || key === 'unspecified') return;
  if (/^(additive|notes|locked|exact token|also appears|why high risk|why limited risk)$/.test(key)) return;
  const hits = bucket.get(key) ?? [];
  if (hits.some((item) => item.source === hit.source && item.tier === hit.tier && item.round === hit.round)) return;
  hits.push(hit);
  bucket.set(key, hits);
}

function cleanToken(raw: string): string {
  return raw
    .replace(/["“”]/g, '')
    .replace(/\((?:oral|bare|other ingredient|oi|locked[^)]*|v1\.[^)]*)\)/gi, ' ')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function keepToken(raw: string): boolean {
  const name = cleanToken(raw);
  if (name.length < 3 || name.length > 70) return false;
  if (/^(no |not |same |exact |when |distinct |do not |see |was |the )/i.test(name)) return false;
  if (/undisclosed class|confirmed class|locked|v1\.6/i.test(name)) return false;
  return true;
}

const primary = new Map<string, Hit[]>();
const lockDir = 'lib/scan-preview';
const tierOfName: Record<string, Tier> = {
  CLEARED: 'cleared',
  LIMITED: 'limited',
  CAUTION: 'moderate',
  MODERATE: 'moderate',
  HIGH: 'high',
  AVOID: 'high',
};

function tierFromLabel(label: string): Tier | null {
  const word = label.split('_').find((part) => tierOfName[part]);
  return word ? tierOfName[word] : null;
}

function titleTokens(title: string): string[] {
  const cleaned = title.replace(/\*\*/g, '').split(/—| - /)[0];
  if (/caramel color,\s*confirmed class/i.test(cleaned)) return [];
  if (/copolymer|acrylamide|acrylates/i.test(cleaned)) return [cleanToken(cleaned)].filter(keepToken);
  return cleaned.split(/,| \/ /).map(cleanToken).filter(keepToken);
}

const gradeMap = /\[(?:'([^']+)'|"([^"]+)")\s*,\s*\{[^[\]]*grade:\s*'(cleared|limited|moderate|high)'/g;
const namedMap = /const\s+(CLEARED|LIMITED|CAUTION|MODERATE|HIGH|AVOID)\s*=\s*new Map(?:<[^>]*>)?\(\s*\[([\s\S]*?)\]\s*\)/g;
const tuple = /\[(?:'([^']+)'|"([^"]+)")\s*,\s*'(cleared|limited|moderate|high)'/g;
const setBlock = /const\s+(T(\d+)[A-Z0-9_]*)\s*=\s*new Set(?:<[^>]*>)?\(\s*\[([\s\S]*?)\]\s*\)/g;

for (const file of readdirSync(lockDir)) {
  if (!/Locks\.ts$/.test(file) && file !== 'limitedStackEligibility.ts') continue;
  const text = readFileSync(join(lockDir, file), 'utf8');
  const fileRound = roundOf(file);
  for (const match of text.matchAll(gradeMap)) {
    add(primary, norm(match[1] ?? match[2] ?? ''), {
      tier: match[3] as Tier,
      round: fileRound,
      source: `lock:${file}`,
    });
  }
  for (const match of text.matchAll(namedMap)) {
    const tier = tierOfName[match[1]];
    for (const key of match[2].matchAll(/\[(?:'([^']+)'|"([^"]+)")/g)) {
      add(primary, norm(key[1] ?? key[2] ?? ''), {
        tier,
        round: fileRound,
        source: `lock:${file}:${match[1]}`,
      });
    }
  }
  if (/Locks\.ts$/.test(file)) {
    for (const match of text.matchAll(tuple)) {
      add(primary, norm(match[1] ?? match[2] ?? ''), {
        tier: match[3] as Tier,
        round: fileRound,
        source: `lock:${file}`,
      });
    }
  }
  if (file === 'limitedStackEligibility.ts') {
    for (const match of text.matchAll(setBlock)) {
      const tier = tierFromLabel(match[1]);
      if (!tier) continue;
      const round = Number(match[2]);
      for (const key of match[3].matchAll(/'([^']+)'|"([^"]+)"/g)) {
        add(primary, norm(key[1] ?? key[2] ?? ''), {
          tier,
          round,
          source: `set:t${round}`,
        });
      }
    }
  }
}

function statedTier(title: string, why: string, section: Tier): Tier {
  const titleHead = title.replace(/\*\*/g, '');
  const whyHead = why.trim().slice(0, 180);
  if (/struck/i.test(titleHead) && /cleared/i.test(`${titleHead} ${whyHead}`)) return 'cleared';
  if (/exact tokens?\.\s*cleared\b|^cleared\b/i.test(whyHead)) return 'cleared';
  if (/exact tokens?\.\s*limited\b|^limited\b/i.test(whyHead)) return 'limited';
  if (/exact tokens?\.\s*caution\b|^caution\b/i.test(whyHead)) return 'moderate';
  if (/exact tokens?\.\s*avoid\b|^avoid\b|high\/avoid|founder restamp[\s\S]{0,48}avoid|avoid \(not clean\)/i.test(whyHead)) return 'high';
  if (/locked limited/i.test(titleHead)) return 'limited';
  if (/locked cleared/i.test(titleHead)) return 'cleared';
  return section;
}

function aliasTokens(cell: string, title: string): string[] {
  if (cell.length > 140 && /not named|does not map|do not |distinct from|founder reading splits/i.test(cell)) return [];
  const pieces = /copolymer|acrylamide|acrylates/i.test(cell) ? cell.split(',') : cell.split(/[,/]/);
  return pieces.map(cleanToken).filter((name) => {
    if (!keepToken(name)) return false;
    if (/^caramel colour$/i.test(name)) return false;
    if (/caramel color,\s*confirmed class/i.test(title) && /^caramel color$/i.test(name)) return false;
    return true;
  });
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
for (const chunk of section.split(/^### /m).slice(1)) {
  const heading = `### ${chunk.slice(0, 40)}`;
  const found = sectionTier.find(([pattern]) => pattern.test(heading));
  if (!found) continue;
  const tier = found[1];
  for (const row of chunk.matchAll(/^\| ([^|\n]+) \| ([^|\n]+) \|([^|\n]*)\|/gm)) {
    if (row[1].includes('---') || row[1].trim() === 'Additive') continue;
    if (/moved[\s\S]{0,240}to limited|see limited table|founder reading splits|unclosed-bracket/i.test(`${row[1]} ${row[3] ?? ''}`)) continue;
    const why = row[3] ?? '';
    const alias = row[2] ?? '';
    const gradeSource = /exact tokens?\.\s*(cleared|limited|caution|avoid)|^(cleared|limited|caution|avoid)\b|founder restamp|high\/avoid|avoid \(not clean\)/i.test(why.trim().slice(0, 180))
      ? why
      : /founder restamp|avoid \(not clean\)|exact tokens?\./i.test(alias) ? alias : why;
    const stated = statedTier(row[1], gradeSource, tier);
    const round = roundOf(row[1]);
    const tokens = [...titleTokens(row[1]), ...aliasTokens(row[2], row[1])];
    for (const name of tokens) {
      add(primary, norm(name), { tier: stated, round, source: `methodology${round ? `:t${round}` : ''}` });
    }
  }
  if (tier === 'cleared') {
    for (const row of chunk.matchAll(/^\| ([^|\n]+) \| ([^|\n]+) \|\s*$/gm)) {
      if (row[1].includes('---') || row[1].trim() === 'Additive') continue;
      const stated = statedTier(row[1], row[2], 'cleared');
      for (const name of titleTokens(row[1])) {
        add(primary, norm(name), { tier: stated, round: roundOf(row[1]), source: 'methodology:cleared-table' });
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
    if (!key || key.length < 3 || /^(cleared|limited|moderate|high|avoid|caution|usable)$/.test(key)) continue;
    catalogNames.add(match[1]);
    const counts = catalogGrades.get(key) ?? new Map<Tier, number>();
    const grade = match[2] as Tier;
    counts.set(grade, (counts.get(grade) ?? 0) + 1);
    catalogGrades.set(key, counts);
  }
}

const bareShell = readFileSync('lib/scan-preview/t125uBareShell.ts', 'utf8');
const bareBody = /const BARE_SHELL = new Set\(\[([\s\S]*?)\]\)/.exec(bareShell);
for (const key of bareBody?.[1].matchAll(/'([^']+)'/g) ?? []) {
  add(primary, norm(key[1]), { tier: 'cleared', round: 125, source: 'lock:t125uBareShell.ts' });
}

for (const name of catalogNames) {
  const hit = exactLockedInactive(name);
  if (!hit.matched || hit.flag.riskLevel === undefined) continue;
  add(primary, norm(name), { tier: hit.flag.riskLevel, round: null, source: 'october' });
}

function winning(hits: Hit[]): { tier: Tier; hits: Hit[] } | { conflict: Hit[] } {
  const dated = hits.filter((hit) => hit.round != null);
  const pool = dated.length > 0 ? dated : hits;
  const max = dated.length > 0 ? Math.max(...dated.map((hit) => hit.round ?? 0)) : null;
  const top = max == null ? pool : pool.filter((hit) => hit.round === max);
  const tiers = [...new Set(top.map((hit) => hit.tier))];
  if (tiers.length === 1) return { tier: tiers[0], hits: top };
  return { conflict: top };
}

const locks = new Map<string, Tier>();
const conflicts: Array<{ token: string; tiers: string[] }> = [];
for (const [key, hits] of primary) {
  const result = winning(hits);
  if ('tier' in result) locks.set(key, result.tier);
  else {
    conflicts.push({
      token: key,
      tiers: result.conflict.map((hit) => `${hit.source} ${hit.tier}${hit.round == null ? '' : ` t${hit.round}`}`),
    });
  }
}

// Founder t496: bare caramel color stays the undisclosed-class Avoid lock.
// The Limited reading is the Class I/II row, including the t251u map of that reading.
const caramelBefore = locks.get('caramel color') ?? 'unmatched';
locks.set('caramel color', 'high');
for (let index = conflicts.length - 1; index >= 0; index -= 1) {
  if (conflicts[index].token === 'caramel color') conflicts.splice(index, 1);
}

const catalogOnly: string[] = [];
for (const [key, counts] of catalogGrades) {
  if (locks.has(key) || conflicts.some((item) => item.token === key)) continue;
  const tiers = [...counts.keys()];
  if (tiers.length === 1) {
    locks.set(key, tiers[0]);
    catalogOnly.push(key);
  } else {
    conflicts.push({ token: key, tiers: tiers.map((grade) => `catalog ${grade} ${counts.get(grade)}`) });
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

const freq = new Map<string, number>();
for (const [key, counts] of catalogGrades) {
  freq.set(key, [...counts.values()].reduce((sum, count) => sum + count, 0));
}
const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 300).map(([key]) => key);
const lockConflicts = conflicts.filter((item) => item.tiers.some((tier) => !tier.startsWith('catalog ')));
const watch = [
  'sugar', 'dextrose', 'mineral oil', 'starch', 'zinc oxide', 'tocopheryl acetate', 'tapioca dextrin',
  'flavor', 'flavors', 'sodium lauryl sulfate', 'simethicone', 'iron oxide', 'rice flour', 'rice bran',
  'stearic acid', 'talc', 'caramel color', 'caramel colour', 'titanium dioxide',
  'alpha lipoic acid', 'ammonium hydroxide', 'lemon oil', 'menthol', 'natural lemon flavor',
  'natural peppermint flavor', 'silicon', 'xylitol', 'sucrose', 'natural flavor', 'natural flavors',
  'magnesium stearate', 'glycerin', 'polyethylene glycol',
];
const samples: Record<string, string> = {};
for (const key of watch) {
  const hits = primary.get(key) ?? [];
  const result = locks.get(key) ?? (conflicts.some((item) => item.token === key) ? 'unmatched' : 'missing');
  samples[key] = `${result} :: ${hits.map((hit) => `${hit.source}:${hit.tier}${hit.round == null ? '' : `@${hit.round}`}`).join(' | ')}`;
}
console.log(JSON.stringify({
  locks: locks.size,
  lockConflicts: lockConflicts.length,
  catalogConflicts: conflicts.length - lockConflicts.length,
  catalogOnly: catalogOnly.length,
  top300: top.filter((key) => locks.has(key)).length,
  caramelBefore,
  conflicts: lockConflicts,
  samples,
}, null, 2));
