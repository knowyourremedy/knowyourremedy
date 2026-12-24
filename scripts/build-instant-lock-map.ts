/**
 * Rebuild lib/scan/instantLockMap.ts.
 *
 * Every lock-file grade format is read. The latest lock by commit date wins.
 * Dates come from scripts/instant-lock-dates.json so the map rebuilds the
 * same way without a git checkout. t160u–t171u still beat older §5 text.
 * An active-only or single-form lock is not an inactive grade.
 * Catalog grades fill tokens those locks do not cover.
 */
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { exactLockedInactive } from '../lib/scan/exactLockedInactive';

type Tier = 'cleared' | 'moderate' | 'limited' | 'high';
type Scope = 'inactive' | 'active' | 'form';
type Hit = { tier: Tier; round: number | null; at: number; source: string; scope: Scope };

const dateTable = JSON.parse(readFileSync('scripts/instant-lock-dates.json', 'utf8')) as Record<string, number>;
const previousLockText = existsSync('lib/scan/instantLockMap.ts')
  ? readFileSync('lib/scan/instantLockMap.ts', 'utf8').split('export const INSTANT_UNMATCHED')[0]
  : '';
const previousLocks = new Set([...previousLockText.matchAll(/^  "([^"]+)":/gm)].map((match) => match[1]));

function fileDate(file: string): number {
  return dateTable[`lib/scan-preview/${file}`] ?? dateTable[file] ?? 0;
}

function roundDate(round: number | null): number {
  if (round == null) return 0;
  return fileDate(`t${round}uLocks.ts`) || fileDate(`t${round}eLocks.ts`) || fileDate('limitedStackEligibility.ts');
}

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

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

function calendarAt(text: string): number {
  const match = /(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2}),\s+(\d{4})/i.exec(text);
  if (!match) return 0;
  return Date.UTC(Number(match[3]), MONTHS[match[1].slice(0, 3).toLowerCase()], Number(match[2]), 12) / 1000;
}

function add(bucket: Map<string, Hit[]>, key: string, hit: Hit) {
  if (!key || key.length < 3 || key.length > 80 || /^\d+$/.test(key) || key === 'unspecified') return;
  if (/^(additive|notes|locked|exact token|also appears|why high risk|why limited risk)$/.test(key)) return;
  const hits = bucket.get(key) ?? [];
  if (hits.some((item) => item.source === hit.source && item.tier === hit.tier && item.at === hit.at && item.scope === hit.scope)) return;
  hits.push(hit);
  bucket.set(key, hits);
}

function scopeOf(file: string, name: string, why = ''): Scope {
  if (file === 't308uLocks.ts') return 'active';
  const text = `${name} ${why}`;
  if (/included as a source of|included for its hormone|is a hormone the body produces|supplement facts active stays ungraded|as a supplement facts active/i.test(text)) {
    return 'active';
  }
  if (/only when the form is|gummy only|chewable only|fast-dissolve tablet only|leave-on cream only|topical only|\(gummy\)|\(chewable|\(softgel fill\)|\(topical\)/i.test(text)) {
    return 'form';
  }
  return 'inactive';
}

const NAMED_FRUITS = [
  'lemon', 'lime', 'orange', 'berry', 'berries', 'strawberry', 'raspberry', 'blueberry',
  'blackberry', 'cherry', 'apple', 'grape', 'mango', 'peach', 'pineapple', 'watermelon',
  'banana', 'cranberry', 'pomegranate', 'passionfruit', 'grapefruit', 'tangerine', 'pear',
  'plum', 'apricot', 'kiwi', 'melon', 'guava', 'papaya', 'coconut', 'acai', 'citrus',
];

/** Dec 17, 2026. A flavor that names a fruit is Cleared on its own. Not natural flavors. */
export function isNamedFruitFlavorKey(key: string): boolean {
  if (!/\bflavou?r$/.test(key)) return false;
  if (/^(organic |natural )?(and )?flavou?r$/.test(key)) return false;
  if (key === 'natural flavor' || key === 'natural flavors' || key === 'organic flavor' || key === 'organic flavors' || key === 'flavor' || key === 'flavors') return false;
  if (/\bartificial\b|\bother natural\b|\bnatural flavors\b/.test(key)) return false;
  return NAMED_FRUITS.some((fruit) => key.includes(fruit));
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
      at: roundDate(fileRound) || fileDate(file),
      source: `lock:${file}`,
      scope: scopeOf(file, match[1] ?? match[2] ?? ''),
    });
  }
  for (const match of text.matchAll(namedMap)) {
    const tier = tierOfName[match[1]];
    for (const key of match[2].matchAll(/\[(?:'([^']+)'|"([^"]+)")/g)) {
      add(primary, norm(key[1] ?? key[2] ?? ''), {
        tier,
        round: fileRound,
        at: roundDate(fileRound) || fileDate(file),
        source: `lock:${file}:${match[1]}`,
        scope: scopeOf(file, key[1] ?? key[2] ?? ''),
      });
    }
  }
  if (/Locks\.ts$/.test(file)) {
    for (const match of text.matchAll(tuple)) {
      add(primary, norm(match[1] ?? match[2] ?? ''), {
        tier: match[3] as Tier,
        round: fileRound,
        at: roundDate(fileRound) || fileDate(file),
        source: `lock:${file}`,
        scope: scopeOf(file, match[1] ?? match[2] ?? ''),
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
          at: roundDate(round),
          source: `set:t${round}`,
          scope: 'inactive',
        });
      }
    }
  }
}

const helperTier: Record<string, Tier> = {
  cleared: 'cleared',
  limited: 'limited',
  moderate: 'moderate',
  caution: 'moderate',
  high: 'high',
  avoid: 'high',
};
const recordGrade = /(?:^|[\n,{])\s*(?:'([^'\n]+)'|"([^"\n]+)")\s*:\s*\{[^{}]{0,500}?grade:\s*'(cleared|limited|moderate|high)'/g;
const normGrade = /t240uNorm\(\s*'([^']+)'\s*\)\s*,\s*\{[^{}]{0,500}?grade:\s*'(cleared|limited|moderate|high)'/g;
const helperGrade = /\[(?:'([^']+)'|"([^"]+)")\s*,\s*(cleared|limited|moderate|caution|high|avoid)\s*\(/g;
const setGrade = /\.set\(\s*(?:'([^']+)'|"([^"]+)")\s*,\s*\{[^{}]{0,240}?grade:\s*'(cleared|limited|moderate|high)'/g;
const loopGrade = /for\s*\(\s*const\s+\w+\s+of\s*\[([\s\S]*?)\]\s*\)\s*\{[\s\S]{0,220}?grade:\s*'(cleared|limited|moderate|high)'/g;

const listTier: Record<string, Tier> = {
  CLEARED: 'cleared',
  LIMITED: 'limited',
  CAUTION: 'moderate',
  MODERATE: 'moderate',
  HIGH: 'high',
  AVOID: 'high',
};

function isFlavorKey(key: string): boolean {
  return key === 'flavor' || key === 'flavors' || key === 'natural flavor' || key === 'natural flavors' || /\bflavor\b/.test(key);
}

function isActiveWhy(why: string): boolean {
  return /included as a source of|included for its |added for its plant compounds/i.test(why);
}

function isFormWhy(why: string): boolean {
  return /as a fill(?!er)|when it is the base|only a fill(?!er)|only when the form|softgel fill|chewable or gummy/i.test(why);
}

function constText(text: string, name: string): string {
  const match = new RegExp(`const ${name} =\\s*(?:'((?:\\\\'|[^'])*)'|"((?:\\\\"|[^"])*)"|\`([^\`]*)\`)`).exec(text);
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? '').replace(/\\'/g, "'").replace(/\\"/g, '"');
}

function listScope(why: string): Scope {
  if (isFormWhy(why)) return 'form';
  if (isActiveWhy(why)) return 'active';
  return 'inactive';
}

function addListed(
  file: string,
  round: number | null,
  at: number,
  name: string,
  tier: Tier,
  why: string,
  kind: string,
) {
  const key = norm(name);
  if (!key || key.startsWith('named ') || key.includes('placeholder')) return;
  if (isFlavorKey(key) && primary.has(key)) return;
  add(primary, key, {
    tier,
    round,
    at,
    source: `lock:${file}:${kind}`,
    scope: listScope(why),
  });
}

function parseSharedLists(file: string, text: string, round: number | null, at: number) {
  const arrays = /const\s+([A-Z][A-Z0-9_]*)\s*(?::\s*Array<[^>\n]+>)?\s*=\s*\[([\s\S]*?)\n\](?:\s*as\s+const)?;/g;
  for (const match of text.matchAll(arrays)) {
    const label = match[1];
    const body = match[2];
    const namedTier = listTier[label];
    const loopTier = /grade:\s*'(cleared|limited|moderate|high)'/.exec(text.slice((match.index ?? 0) + match[0].length, (match.index ?? 0) + match[0].length + 2500));
    const tier = namedTier ?? (label === 'LOCKS' || label === 'NAMES' || label === 'MUSHROOMS' || label === 'BLANKET_NAMES'
      ? (loopTier?.[1] as Tier | undefined)
      : undefined);
    if (!tier) continue;
    for (const pair of body.matchAll(/\[\s*'((?:\\'|[^'])*)'\s*,\s*([A-Za-z_][A-Za-z0-9_]*)\s*[\],]/g)) {
      addListed(file, round, at, pair[1].replace(/\\'/g, "'"), tier, constText(text, pair[2]), 'shared');
    }
    if (!body.includes('[')) {
      const filled = loopFill(text, label);
      const why = filled?.why
        ?? (label === 'BLANKET_NAMES' ? constText(text, 'BLANKET') : 'It is included for its plant or nutrient compounds.');
      const usedTier = filled?.tier ?? tier;
      for (const name of body.matchAll(/'((?:\\'|[^'])*)'/g)) {
        const printed = name[1].replace(/\\'/g, "'");
        if (file === 't295uLocks.ts' && label === 'PLANT') {
          add(primary, norm(printed), {
            tier: usedTier,
            round,
            at,
            source: `lock:${file}:plant`,
            scope: 'active',
          });
          continue;
        }
        addListed(file, round, at, printed, usedTier, why, filled ? 'loop' : 'shared');
      }
    }
  }
  if (file === 't398uLocks.ts') {
    for (const [printed, whyName] of [
      ['Organic Cassava Syrup', 'CASSAVA'],
      ['Organic Coconut Glycerin', 'GLYCERIN'],
      ['Organic Coconut Nectar', 'NECTAR'],
    ] as const) {
      addListed(file, round, at, printed, 'limited', constText(text, whyName), 'organic');
    }
  }
  const loops = /for\s*\(\s*const\s+\w+\s+of\s+([A-Z][A-Z0-9_]*)\s*\)\s*[A-Za-z0-9_.]*\.set\(\s*(?:t240uNorm\(\s*\w+\s*\)|\w+)\s*,\s*\{[^{}]{0,220}?grade:\s*'(cleared|limited|moderate|high)'[^{}]{0,180}?why:\s*([^}\n]+)/g;
  for (const loop of text.matchAll(loops)) {
    const filled = loopFill(text, loop[1]);
    if (!filled) continue;
    const array = new RegExp(`const ${loop[1]}(?:\\s*:\\s*Array<[^>]+>)?\\s*=\\s*\\[([\\s\\S]*?)\\n\\](?:\\s*as\\s+const)?;`).exec(text);
    if (!array || array[1].includes('[')) continue;
    for (const name of array[1].matchAll(/'((?:\\'|[^'])*)'/g)) {
      const printed = name[1].replace(/\\'/g, "'");
      if (file === 't295uLocks.ts' && loop[1] === 'PLANT') {
        add(primary, norm(printed), {
          tier: filled.tier,
          round,
          at,
          source: `lock:${file}:plant`,
          scope: 'active',
        });
        continue;
      }
      addListed(file, round, at, printed, filled.tier, filled.why, 'loop');
    }
  }
}

function functionWhy(text: string, name: string): string {
  const match = new RegExp(`function ${name}\\([^)]*\\)\\s*(?::\\s*[^{]+)?\\{([\\s\\S]*?)\\n\\}`).exec(text);
  if (!match) return '';
  const template = /return\s+`([^`]*)`/.exec(match[1]) ?? /return\s+'((?:\\'|[^'])*)'/.exec(match[1]);
  return (template?.[1] ?? '').replace(/\\'/g, "'");
}

function loopFill(text: string, label: string): { tier: Tier; why: string } | undefined {
  const match = new RegExp(
    `for\\s*\\(\\s*const\\s+\\w+\\s+of\\s+${label}\\s*\\)\\s*[A-Za-z0-9_.]*\\.set\\(\\s*(?:t240uNorm\\(\\s*\\w+\\s*\\)|\\w+)\\s*,\\s*\\{[^{}]{0,220}?grade:\\s*'(cleared|limited|moderate|high)'[^{}]{0,180}?why:\\s*([^}\\n]+)`,
  ).exec(text);
  if (!match) return undefined;
  const expr = match[2].trim().replace(/,$/, '');
  const call = /^([A-Za-z_][A-Za-z0-9_]*)\(/.exec(expr);
  const ident = /^([A-Za-z_][A-Za-z0-9_]*)$/.exec(expr);
  const why = call ? functionWhy(text, call[1]) : ident ? constText(text, ident[1]) : '';
  return { tier: match[1] as Tier, why };
}

function parseSingleChecks(file: string, text: string, round: number | null, at: number) {
  const early = /if\s*\(\s*t240uNorm\(name\)\s*!==\s*'([^']+)'\s*\)\s*return undefined;\s*return\s*\{\s*grade:\s*'(cleared|limited|moderate|high)'[\s\S]{0,220}?why:\s*([A-Za-z_][A-Za-z0-9_]*)/g;
  for (const match of text.matchAll(early)) {
    addListed(file, round, at, match[1], match[2] as Tier, constText(text, match[3]), 'single');
  }
  const direct = /if\s*\(\s*key\s*===\s*'([^']+)'\s*\)\s*return\s*\{\s*grade:\s*'(cleared|limited|moderate|high)'[\s\S]{0,180}?why:\s*([A-Za-z_][A-Za-z0-9_]*)/g;
  for (const match of text.matchAll(direct)) {
    addListed(file, round, at, match[1], match[2] as Tier, constText(text, match[3]), 'single');
  }
  const blocked = /if\s*\(\s*key\s*===\s*'([^']+)'\s*\)\s*\{([\s\S]{0,360}?)\}/g;
  for (const match of text.matchAll(blocked)) {
    const grade = /return\s*\{\s*grade:\s*'(cleared|limited|moderate|high)'/.exec(match[2]);
    const whyName = /why:\s*([A-Za-z_][A-Za-z0-9_]*)/.exec(match[2]);
    if (!grade) continue;
    const why = whyName ? constText(text, whyName[1]) : '';
    const formGated = /gummy|softgel|chew|liquid|\boil\b|base|capsule/.test(match[2]);
    const key = norm(match[1]);
    if (isFlavorKey(key) && primary.has(key)) continue;
    add(primary, key, {
      tier: grade[1] as Tier,
      round,
      at,
      source: `lock:${file}:single`,
      scope: formGated || isFormWhy(why) ? 'form' : listScope(why),
    });
  }
}

for (const file of readdirSync(lockDir)) {
  if (!/^t\d+.*\.ts$/.test(file) && file !== 'limitedStackEligibility.ts') continue;
  const text = readFileSync(join(lockDir, file), 'utf8');
  const fileRound = roundOf(file);
  const at = roundDate(fileRound) || fileDate(file);
  const take = (name: string, tier: Tier, source: string) => {
    add(primary, norm(name), {
      tier,
      round: fileRound,
      at,
      source,
      scope: scopeOf(file, name),
    });
  };
  for (const match of text.matchAll(recordGrade)) take(match[1] ?? match[2] ?? '', match[3] as Tier, `lock:${file}:record`);
  for (const match of text.matchAll(normGrade)) take(match[1], match[2] as Tier, `lock:${file}:norm`);
  for (const match of text.matchAll(helperGrade)) take(match[1] ?? match[2] ?? '', helperTier[match[3]], `lock:${file}:helper`);
  for (const match of text.matchAll(setGrade)) take(match[1] ?? match[2] ?? '', match[3] as Tier, `lock:${file}:set`);
  for (const match of text.matchAll(loopGrade)) {
    for (const name of match[1].matchAll(/'([^']+)'|"([^"]+)"/g)) {
      take(name[1] ?? name[2] ?? '', match[2] as Tier, `lock:${file}:loop`);
    }
  }
  if (file === 't225uLocks.ts' && /STRENGTH\.has[\s\S]{0,240}?grade:\s*'cleared'/.test(text)) {
    const body = /const STRENGTH = new Set\(\[([\s\S]*?)\]\);/.exec(text);
    for (const name of body?.[1].matchAll(/'([^']+)'|"([^"]+)"/g) ?? []) {
      take(name[1] ?? name[2] ?? '', 'cleared', `lock:${file}:strength`);
    }
  }
  if (file === 't308uLocks.ts') {
    for (const name of text.matchAll(/\['([^']+)',\s*'/g)) {
      add(primary, norm(name[1]), {
        tier: 'cleared',
        round: fileRound,
        at,
        source: `lock:${file}:active`,
        scope: 'active',
      });
    }
  }
  parseSharedLists(file, text, fileRound, at);
  parseSingleChecks(file, text, fileRound, at);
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
    // "(Sept 28, 2026)" splits on the comma. The year half is not an ingredient.
    if (/^2026\b/.test(norm(name))) return false;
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
      add(primary, norm(name), {
        tier: stated,
        round,
        at: roundDate(round) || calendarAt(`${row[1]} ${row[3] ?? ''}`) || dateTable['docs/METHODOLOGY.md'] || 0,
        source: `methodology${round ? `:t${round}` : ''}`,
        scope: scopeOf('METHODOLOGY.md', name, row[3] ?? ''),
      });
    }
  }
  if (tier === 'cleared') {
    for (const row of chunk.matchAll(/^\| ([^|\n]+) \| ([^|\n]+) \|\s*$/gm)) {
      if (row[1].includes('---') || row[1].trim() === 'Additive') continue;
      const stated = statedTier(row[1], row[2], 'cleared');
      for (const name of titleTokens(row[1])) {
        add(primary, norm(name), {
          tier: stated,
          round: roundOf(row[1]),
          at: roundDate(roundOf(row[1])) || calendarAt(row[1]) || dateTable['docs/METHODOLOGY.md'] || 0,
          source: 'methodology:cleared-table',
          scope: scopeOf('METHODOLOGY.md', name, row[2]),
        });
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
  add(primary, norm(key[1]), {
    tier: 'cleared',
    round: 125,
    at: fileDate('t125uBareShell.ts'),
    source: 'lock:t125uBareShell.ts',
    scope: 'inactive',
  });
}

for (const name of catalogNames) {
  const hit = exactLockedInactive(name);
  if (!hit.matched || hit.flag.riskLevel === undefined) continue;
  add(primary, norm(name), {
    tier: hit.flag.riskLevel,
    round: null,
    at: fileDate('limitedStackEligibility.ts'),
    source: 'october',
    scope: 'inactive',
  });
}

function winning(hits: Hit[], field: 'at' | 'round'): { tier: Tier; hits: Hit[] } | { conflict: Hit[] } {
  const dated = hits.filter((hit) => (field === 'at' ? hit.at > 0 : hit.round != null));
  const pool = dated.length > 0 ? dated : hits;
  const max = dated.length > 0
    ? Math.max(...dated.map((hit) => (field === 'at' ? hit.at : hit.round ?? 0)))
    : null;
  const top = max == null ? pool : pool.filter((hit) => (field === 'at' ? hit.at : hit.round) === max);
  const tiers = [...new Set(top.map((hit) => hit.tier))];
  if (tiers.length === 1) return { tier: tiers[0], hits: top };
  return { conflict: top };
}

const excluded: Array<{ token: string; scope: Scope; source: string }> = [];
for (const [key, hits] of [...primary.entries()]) {
  const inactive = hits.filter((hit) => hit.scope === 'inactive');
  const dropped = hits.filter((hit) => hit.scope !== 'inactive');
  for (const hit of dropped) {
    if (!excluded.some((item) => item.token === key && item.source === hit.source)) {
      excluded.push({ token: key, scope: hit.scope, source: hit.source });
    }
  }
  if (inactive.length === 0) primary.delete(key);
  else if (dropped.length > 0) primary.set(key, inactive);
}

const byRound = new Map<string, Tier | 'unmatched'>();
for (const [key, hits] of primary) {
  const result = winning(hits, 'round');
  byRound.set(key, 'tier' in result ? result.tier : 'unmatched');
}

const locks = new Map<string, Tier>();
const conflicts: Array<{ token: string; tiers: string[] }> = [];
const dateChanges: Array<{ token: string; from: string; to: string }> = [];
for (const [key, hits] of primary) {
  const result = winning(hits, 'at');
  const previous = byRound.get(key) ?? 'missing';
  const next = 'tier' in result ? result.tier : 'unmatched';
  if (previous !== next) dateChanges.push({ token: key, from: previous, to: next });
  if ('tier' in result) locks.set(key, result.tier);
  else {
    conflicts.push({
      token: key,
      tiers: result.conflict.map((hit) => `${hit.source} ${hit.tier} @${hit.at}`),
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

const newlyAdded = [...locks.keys()].filter((key) => !previousLocks.has(key)).sort();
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

// t519u. Brandon's token approvals. These win over a page override and a rebuild.
const T519U_PINNED = new Map<string, Tier>([
  ['natural peppermint flavor', 'cleared'],
  ['spearmint flavor', 'cleared'],
  ['hydrochloric acid and or sodium hydroxide', 'cleared'],
  ['sodium hydroxide and or hydrochloric acid', 'cleared'],
  ['spirulina for color', 'limited'],
  ['methacrylic acid and ethyl acrylate copolymer dispersion', 'moderate'],
]);

// Product-page grades. A token whose page grade agrees on 90% or more of the
// rows it appears on takes that grade. scripts/page-grade-scan.ts writes the file.
const pageOverridePath = 'scripts/page-grade-overrides.json';
const pageNoncounting: string[] = [];
const pageCounting: string[] = [];
const formOnly = new Set(excluded.filter((item) => item.scope === 'form').map((item) => item.token));
const activeOnly = new Set(excluded.filter((item) => item.scope === 'active').map((item) => item.token));
if (existsSync(pageOverridePath)) {
  const pageOverrides = JSON.parse(readFileSync(pageOverridePath, 'utf8')) as Record<string, { grade: Tier; counts: boolean }>;
  for (const [key, override] of Object.entries(pageOverrides)) {
    if (
      key === 'beta carotene'
      || key === 'caramel color'
      || key === 'caramel liquid'
      || key === 'natural caramel color'
      || T519U_PINNED.has(key)
      || formOnly.has(key)
    ) continue;
    if (activeOnly.has(key) && !locks.has(key)) continue;
    locks.set(key, override.grade);
    for (let index = conflicts.length - 1; index >= 0; index -= 1) {
      if (conflicts[index].token === key) conflicts.splice(index, 1);
    }
    if (override.counts) pageCounting.push(key);
    else if (override.grade === 'limited') pageNoncounting.push(key);
  }
}

// Dec 17, 2026, about 1:51 AM PT. Beta-carotene used only as a color is Cleared.
// The for-color strings were Limited in T164U_LIMITED and T166U_LIMITED. Those sets
// are removed. This keeps every color spelling Cleared after catalog fill.
for (const key of [
  'beta carotene color',
  'beta carotene coloring',
  'beta carotene colour',
  'beta carotene colouring',
  'beta carotene for color',
  'beta carotene for coloring',
  'beta carotene for colour',
  'beta carotene for colouring',
  'beta carotene as a color additive',
  'beta carotene as a colour additive',
  'beta carotene as color',
  'beta carotene as colour',
]) {
  locks.set(key, 'cleared');
  for (let index = conflicts.length - 1; index >= 0; index -= 1) {
    if (conflicts[index].token === key) conflicts.splice(index, 1);
  }
}
locks.set('beta carotene', 'limited');
// Undisclosed-class caramel color is Avoid, including Caramel Liquid (Dec 17, 2026).
// Plain caramel with no color word stays the cooked-sugar Cleared lock below.
locks.set('natural caramel color', 'high');
locks.set('caramel liquid', 'high');
// t514u. Plain caramel with no color word is cooked sugar, Cleared.
// Caramel (Color) normalizes to "caramel color" and stays Avoid.
locks.set('caramel', 'cleared');
for (const shell of ['vegan capsule', 'veggie softgel', 'vegetable capsule', 'vegetarian capsule']) {
  locks.set(shell, 'cleared');
}
for (let index = conflicts.length - 1; index >= 0; index -= 1) {
  if (conflicts[index].token === 'natural caramel color') conflicts.splice(index, 1);
}
for (const key of [...locks.keys()]) {
  if (!isNamedFruitFlavorKey(key)) continue;
  locks.set(key, 'cleared');
  for (let index = conflicts.length - 1; index >= 0; index -= 1) {
    if (conflicts[index].token === key) conflicts.splice(index, 1);
  }
}
for (const [key, grade] of T519U_PINNED) {
  locks.set(key, grade);
  for (let index = conflicts.length - 1; index >= 0; index -= 1) {
    if (conflicts[index].token === key) conflicts.splice(index, 1);
  }
}

// t544u. Brand-only locks do not set the global scanner grade.
// t271u is Purely Inspired batch424 only. t250u is Barlean's batch411 only.
const T544U_CLEAN = [
  'cane sugar',
  'tapioca syrup',
  'crospovidone',
  'cellulose coating',
  'oat fiber',
  'lactic acid',
  'organic sugar',
  'croscarmellose',
  'ethylcellulose',
  'tapioca fiber',
  'fumaric acid',
];
const T544U_PINNED = new Map<string, Tier>([
  ...T544U_CLEAN.map((key) => [key, 'cleared'] as const),
  ['xylitol', 'limited'],
  ['potassium sorbate', 'moderate'],
  ['pea starch', 'moderate'],
  ['safflower oil as softgel fill', 'moderate'],
  ['safflower oil softgel fill', 'moderate'],
  ['flax seed oil as fill oi', 'moderate'],
]);
for (const [key, grade] of T544U_PINNED) {
  locks.set(key, grade);
  for (let index = conflicts.length - 1; index >= 0; index -= 1) {
    if (conflicts[index].token === key) conflicts.splice(index, 1);
  }
}

// Dec 21, 2026, t570s2657. Brandon approved these 29 already-locked Clean
// Other Ingredient strings. This is a narrow exception to the Nov 30 t498u
// and t499u build notes. isActiveWhy() and the t295u PLANT active-only scope
// stay in place, so Supplement Facts actives stay out of inactive grading.
const T570S2657_PINNED = new Map<string, Tier>([
  ['citrus bioflavonoids', 'cleared'],
  ['tangerine oil', 'cleared'],
  ['bamboo leaf extract', 'cleared'],
  ['organic hazelnut butter', 'cleared'],
  ['konjac', 'cleared'],
  ['almond oil', 'cleared'],
  ['apple pectin', 'cleared'],
  ['organic sprouted almond butter', 'cleared'],
  ['tocopherol extract', 'cleared'],
  ['beta pectin', 'cleared'],
  ['blue green algae', 'cleared'],
  ['berry fruit conc', 'cleared'],
  ['citrus bioflavinoids', 'cleared'],
  ['rose hip fruit extract rosa canina', 'cleared'],
  ['lime extract', 'cleared'],
  ['organic blackberry extract', 'cleared'],
  ['organic raspberry extract', 'cleared'],
  ['organic lemon extract', 'cleared'],
  ['organic cardamom powder', 'cleared'],
  ['vanilla extract concentrate', 'cleared'],
  ['himalayan sea salt', 'cleared'],
  ['organic cacao extract', 'cleared'],
  ['silicate minerals', 'cleared'],
  ['rosemary leaf extract', 'cleared'],
  ['certified organic defatted flax seed', 'cleared'],
  ['hibiscus extract', 'cleared'],
  ['passion fruit flavor', 'cleared'],
  ['pineapple puree', 'cleared'],
  ['organic red beet juice crystals', 'cleared'],
]);
for (const [key, grade] of T570S2657_PINNED) {
  locks.set(key, grade);
  for (let index = conflicts.length - 1; index >= 0; index -= 1) {
    if (conflicts[index].token === key) conflicts.splice(index, 1);
  }
}
// Dec 21, 2026, t578u. Manuka Health Lemon Ginger keeps this named flavor Limited and counting.
locks.set('natural flavors lemon oil ginger extract', 'limited');
for (let index = conflicts.length - 1; index >= 0; index -= 1) {
  if (conflicts[index].token === 'natural flavors lemon oil ginger extract') conflicts.splice(index, 1);
}
if (!pageCounting.includes('natural flavors lemon oil ginger extract')) {
  pageCounting.push('natural flavors lemon oil ginger extract');
}
// Dec 21, 2026, t579u and t582u. Vague organic natural flavors is Limited and counting.
locks.set('organic natural flavors', 'limited');
for (let index = conflicts.length - 1; index >= 0; index -= 1) {
  if (conflicts[index].token === 'organic natural flavors') conflicts.splice(index, 1);
}
if (!pageCounting.includes('organic natural flavors')) {
  pageCounting.push('organic natural flavors');
}
// Dec 22, 2026, Batch 2. Plural natural flavors that name fruit stay Limited and counting.
for (const token of [
  'natural flavors blueberry cherry orange',
  'natural flavors lemon orange strawberry',
  'natural flavors pineapple coconut and orange',
  'natural flavors raspberry lemon',
]) {
  locks.set(token, 'limited');
  for (let index = conflicts.length - 1; index >= 0; index -= 1) {
    if (conflicts[index].token === token) conflicts.splice(index, 1);
  }
  if (!pageCounting.includes(token)) pageCounting.push(token);
}
// Dec 21, 2026, t590s2813. Hydroxypropyl cellulose is Clean. Rice powder is Clean
// except the eight product-scoped Limited rows in gradeRules.ts.
for (const [token, grade] of [
  ['hydroxypropyl cellulose', 'cleared'],
  ['rice powder', 'cleared'],
] as const) {
  locks.set(token, grade);
  for (let index = conflicts.length - 1; index >= 0; index -= 1) {
    if (conflicts[index].token === token) conflicts.splice(index, 1);
  }
}
// Dec 22, 2026, Batch 2. These tokens agree on the live page. Mixed tokens stay
// product-scoped in gradeRules.ts. Bare fruit flavors without "natural" that are
// Usable on every row are pinned here. Natural <fruit> flavor stays Cleared.
const BATCH2_PINNED = new Map<string, Tier>([
  ['alfalfa', 'cleared'],
  ['barley grass powder', 'cleared'],
  ['beta glucan', 'cleared'],
  ['bifidobacterium bifidum', 'cleared'],
  ['blood orange extract', 'cleared'],
  ['broccoli sprout', 'cleared'],
  ['chrysin', 'cleared'],
  ['gamma oryzanol', 'cleared'],
  ['hesperidin', 'cleared'],
  ['kale', 'cleared'],
  ['l glutamine', 'cleared'],
  ['lactase', 'cleared'],
  ['melatonin', 'cleared'],
  ['molasses', 'cleared'],
  ['msm methylsulfonylmethane', 'cleared'],
  ['natural flavor organic orange oil', 'cleared'],
  ['onion extract', 'cleared'],
  ['phosphatidylserine', 'cleared'],
  ['proline', 'cleared'],
  ['prune', 'cleared'],
  ['resveratrol', 'cleared'],
  ['sweet orange extract', 'cleared'],
  ['tremella mushroom extract tremella fuciformis fruiting body 200 1', 'cleared'],
  ['vitamin a as beta carotene', 'cleared'],
  ['wild bilberry extract', 'cleared'],
  ['banana flavor', 'moderate'],
  ['certified organic flax seed oil', 'moderate'],
  ['colors added organic annatto extract organic black carrot juice concentrate', 'moderate'],
  ['colors added organic annatto extract organic turmeric extract organic black carrot juice concentrate', 'moderate'],
  ['cranberry as flavor', 'moderate'],
  ['elderberry flavor', 'moderate'],
  ['glutamic acid', 'moderate'],
  ['grape flavor', 'moderate'],
  ['l glutamic acid', 'moderate'],
  ['lemon as flavor', 'moderate'],
  ['natural color annatto and elderberry juice', 'moderate'],
  ['orange as flavor', 'moderate'],
  ['orange flavor', 'moderate'],
  ['raspberry flavor', 'moderate'],
  ['soy protein isolate', 'moderate'],
  ['spearmint flavor', 'moderate'],
  ['turmeric root extract', 'moderate'],
]);
for (const [token, grade] of BATCH2_PINNED) {
  locks.set(token, grade);
  for (let index = conflicts.length - 1; index >= 0; index -= 1) {
    if (conflicts[index].token === token) conflicts.splice(index, 1);
  }
}
const noncounting = pageNoncounting
  .filter((key) => key !== 'beta carotene' && locks.get(key) === 'limited')
  .sort();
const counting = pageCounting.filter((key) => locks.get(key) === 'limited').sort();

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
lines.push(
  '};',
  '',
  '/** Limited tokens the product page does not count toward the 3+ stack. */',
  'export const INSTANT_PAGE_NONCOUNTING: ReadonlySet<string> = new Set([',
);
for (const key of noncounting) lines.push(`  ${JSON.stringify(key)},`);
lines.push(
  ']);',
  '',
  '/** Limited tokens the product page counts toward the 3+ stack. */',
  'export const INSTANT_PAGE_COUNTS: ReadonlySet<string> = new Set([',
);
for (const key of counting) lines.push(`  ${JSON.stringify(key)},`);
lines.push(']);', '');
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
  'carbomer', 'sodium hydroxide', 'carmine color', 'polyvinylpyrrolidone', 'brown rice protein',
  'beta carotene color', 'grain alcohol 10', 'grain alcohol 40 45', 'd limonene oil', 'magnesium oxide',
];
const samples: Record<string, string> = {};
for (const key of watch) {
  const hits = primary.get(key) ?? [];
  const result = locks.get(key) ?? (conflicts.some((item) => item.token === key) ? 'unmatched' : 'missing');
  samples[key] = `${result} :: ${hits.map((hit) => `${hit.source}:${hit.tier}${hit.round == null ? '' : `@${hit.round}`}`).join(' | ')}`;
}
let dateDrift: string[] = [];
if (existsSync('.git')) {
  const log = execSync(
    'git log --reverse --diff-filter=A --pretty=format:\'COMMIT %at\' --name-only -- lib/scan-preview docs/METHODOLOGY.md',
    { encoding: 'utf8' },
  );
  const fresh: Record<string, number> = {};
  let current = 0;
  for (const line of log.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('COMMIT ')) {
      current = Number(trimmed.split(' ')[1]);
      continue;
    }
    if (current && fresh[trimmed] == null) fresh[trimmed] = current;
  }
  dateDrift = Object.keys({ ...dateTable, ...fresh }).filter((key) => dateTable[key] !== fresh[key]).sort();
}

const activeExcluded = excluded.filter((item) => item.scope === 'active');
const formExcluded = excluded.filter((item) => item.scope === 'form');
console.log(JSON.stringify({
  locks: locks.size,
  lockConflicts: lockConflicts.length,
  catalogConflicts: conflicts.length - lockConflicts.length,
  catalogOnly: catalogOnly.length,
  top300: top.filter((key) => locks.has(key)).length,
  caramelBefore,
  dateChanges,
  dateDrift,
  newlyAdded,
  activeExcluded: [...new Set(activeExcluded.map((item) => item.token))].sort(),
  formExcluded: [...new Set(formExcluded.map((item) => item.token))].sort(),
  conflicts: lockConflicts,
  samples,
}, null, 2));
