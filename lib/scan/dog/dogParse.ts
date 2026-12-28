import { exactDogLock, lookupDogIngredient, lookupDogIngredientExactish, normalizeDogName } from '@/lib/scan/dog/dogCatalog';

const HEADER = /^(ingredients?|inactive ingredients?|other ingredients?|active ingredients?|actives|inactives|product facts|guaranteed analysis|calorie content|each (soft )?chew contains|each chewable tablet contains|each capsule contains|facts panel text|per (tablet|chew|capsule|scoop|serving))\b[:\s|]*/i;
const SKIP = /^(crude (protein|fat|fiber)|moisture|ash|calorie content|kcal|guaranteed analysis|product facts|small to medium dogs|large dogs|contains \d+% moisture|per (tablet|chew|capsule|scoop|serving|\d)|each (chew|tablet|capsule)|calculated|above ingredients|powered by|yielding|brush buddies|directions|feeding directions)\b/i;
const AMOUNT_ONLY = /^\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ug|g|kg|iu|%|cfu|ppm|kcal)?(?:\s*[▲▼†‡*])?$/i;
const HTMLISH = /svg|aria-|x-show|@click|isExpanded|class=/i;
const AMOUNT = /(?:\s*[-–—:]\s*|\s+)\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ug|g|kg|iu|%|cfu|million cfu|billion cfu|ppm)\b.*$/i;
const TRAILING_AMOUNT = /\s+\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ug|g|iu|%|ppm)\b.*$/i;

function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  for (const char of text) {
    if (char === '(' || char === '[' || char === '{') depth += 1;
    if ((char === ')' || char === ']' || char === '}') && depth > 0) depth -= 1;
    if ((char === ',' || char === '|' || char === ';') && depth === 0) {
      if (current.trim()) parts.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function stripBalancedGroups(value: string): string {
  let out = '';
  let depth = 0;
  for (const char of value) {
    if (char === '(' || char === '[') {
      depth += 1;
      continue;
    }
    if ((char === ')' || char === ']') && depth > 0) {
      depth -= 1;
      continue;
    }
    if (depth === 0) out += char;
  }
  return out.replace(/\s+/g, ' ').trim();
}

function nestedGroups(value: string): string[] {
  const groups: string[] = [];
  let depth = 0;
  let start = -1;
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (char === '(' || char === '[' || char === '{') {
      if (depth === 0) start = i + 1;
      depth += 1;
    } else if ((char === ')' || char === ']' || char === '}') && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        groups.push(value.slice(start, i));
        start = -1;
      }
    }
  }
  return groups;
}

function stripAmount(value: string): string {
  return value.replace(AMOUNT, '').replace(TRAILING_AMOUNT, '').replace(/\s+/g, ' ').trim();
}

function stripMarks(value: string): string {
  return value.replace(/[®™▴*†‡]/g, '').replace(/\s+/g, ' ').trim();
}

function looksLikeBlend(value: string): boolean {
  return /\b(blend|proprietary|complex|formula)\b/i.test(value) || nestedGroups(value).some((group) => group.includes(',') && !/^\s*\d+\s*,\s*\d+\s*$/.test(group));
}

function candidatesFor(raw: string): string[] {
  const cleaned = stripMarks(stripAmount(raw.replace(HEADER, '')));
  if (!cleaned) return [];
  const withoutParens = stripBalancedGroups(cleaned);
  const noOrganic = withoutParens.replace(/^(certified\s+)?organic\s+/i, '').trim();
  const asParens = cleaned.replace(/\[/g, '(').replace(/\]/g, ')');
  const names = [cleaned, asParens, withoutParens, noOrganic];
  for (const group of nestedGroups(cleaned)) {
    if (!group.includes(',')) names.push(group.trim());
  }
  return [...new Set(names.filter(Boolean))];
}

function resolveName(raw: string): string | null {
  for (const candidate of candidatesFor(raw)) {
    const hit = lookupDogIngredient(candidate);
    if (hit) return hit.canonicalName;
  }
  return null;
}

function junk(value: string): boolean {
  const key = normalizeDogName(value);
  return !key
    || AMOUNT_ONLY.test(value.trim())
    || SKIP.test(value)
    || HTMLISH.test(value)
    || key === 'n'
    || key === 'extract'
    || key === 'acids'
    || key.startsWith('from ')
    || key.includes('time released')
    || key.includes('kcal')
    || key.includes('minimum')
    || key.includes('cfu')
    || key.startsWith('per chew')
    || key.startsWith('only in')
    || key === 'dried'
    || key === 'per'
    || /^(lu|cmcu|pu)$/.test(key)
    || /^\d/.test(key)
    || key.startsWith('reported on')
    || key.includes('specification')
    || key.includes('farms')
    || key.includes('organic') && key.includes('palm')
    || key === 'fair trade'
    || key.includes('inactive ingredients')
    || key.includes('capsule contains')
    || key.includes('tablespoon')
    || key.includes('guarantees per')
    || key.includes('grizzly pet')
    || key.startsWith('per tablet')
    || key.startsWith('per capsule')
    || key.includes('each chew contains')
    || key.includes('feeding direction')
    || key.includes('calculated')
    || key === 'a preservative'
    || (/^\(\s*vitamin c\s*\)$/i.test(value.trim()))
    || key === 'i nactive ingredients';
}

export function parseDogLabelLines(input: string | string[], depth = 0): string[] {
  const text = Array.isArray(input) ? input.join(', ') : input;
  const stripped = text
    .replace(/\u00a0/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/ingredients?\s*\|/ig, '')
    .replace(/\bflea\s*&\s*tick\b/ig, '')
    .replace(/\b(actives|inactives)\s*:/ig, ',')
    .trim();
  const tokens = rejoinBrokenTokens(splitTopLevel(stripped));
  const lines: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const cleaned = stripMarks(stripAmount(token.replace(HEADER, ''))).replace(/^and\s+/i, '').trim();
    if (!cleaned || HEADER.test(cleaned) || junk(cleaned)) continue;
    if (ignoredTitleFragment(cleaned)) continue;
    if (exactDogLock(cleaned) || lookupDogIngredientExactish(cleaned)) {
      const hit = lookupDogIngredient(cleaned) ?? lookupDogIngredientExactish(cleaned);
      if (hit) {
        lines.push(hit.canonicalName);
        continue;
      }
    }
    const earlyResolved = resolveName(cleaned);
    if (earlyResolved && !/\b(blend|proprietary|complex|formula)\b/i.test(cleaned)) {
      lines.push(earlyResolved);
      continue;
    }
    if (looksLikeBlend(cleaned) || (cleaned.includes(',') && !chemicalSlash(cleaned) && !/\(\s*\d+\s*,\s*\d+\s*\)/.test(cleaned))) {
      const ownComponents = nestedGroups(cleaned)
        .filter((group) => group.includes(',') || /\band\b|&|\+|\/|\bwith\b/i.test(group) || lookupDogIngredient(group) || lookupDogIngredientExactish(group))
        .flatMap((group) => parseDogLabelLines(group, depth + 1));
      const next = tokens[index + 1]?.trim() ?? '';
      const nextGroup = ownComponents.length === 0 && isWholeParenGroup(next)
        ? next.replace(/^[\[(]+/, '').replace(/[\])]+(?:\s*[\d.,]+\s*(?:mg|mcg|g|kg|iu|%|cfu)?)?$/i, '')
        : '';
      const components = [
        ...ownComponents,
        ...(nextGroup ? parseDogLabelLines(nextGroup, depth + 1) : []),
      ];
      if (components.length > 0) {
        if (nextGroup) index += 1;
        lines.push(...components);
        continue;
      }
      const unwrapped = cleaned.replace(/^[(\[]+/, '').replace(/[)\]]+$/, '').trim();
      if (depth < 6 && unwrapped !== cleaned && unwrapped.includes(',') && !lookupDogIngredient(cleaned)) {
        lines.push(...parseDogLabelLines(unwrapped, depth + 1));
        continue;
      }
      if (/\bproprietary\b/i.test(cleaned) && !resolveName(cleaned)) {
        lines.push(cleaned);
        continue;
      }
    }
    if (!lookupDogIngredientExactish(cleaned) && !resolveName(cleaned)) {
      const joined = splitJoinedIngredients(cleaned);
      if (joined.length > 1) {
        for (const part of joined) lines.push(...parseDogLabelLines(part, depth + 1));
        continue;
      }
    }
    const resolved = resolveName(cleaned);
    if (resolved) {
      lines.push(resolved);
      continue;
    }
    const nested = nestedGroups(cleaned).flatMap((group) => (group.includes(',') ? parseDogLabelLines(group, depth + 1) : []));
    if (nested.length > 0) {
      lines.push(...nested);
      continue;
    }
    if (!junk(cleaned)) lines.push(cleaned.replace(/[.,:;]+$/g, '').trim());
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of lines) {
    const cleaned = line.replace(/[.,:;]+$/g, '').trim();
    const key = normalizeDogName(cleaned);
    if (!key || seen.has(key) || junk(cleaned)) continue;
    seen.add(key);
    out.push(lookupDogIngredient(cleaned)?.canonicalName ?? resolveName(cleaned) ?? cleaned);
  }
  return out;
}

function isWholeParenGroup(value: string): boolean {
  const trimmed = value.trim();
  if (!/^[\(\[]/.test(trimmed)) return false;
  let depth = 0;
  let closedAt = -1;
  for (let i = 0; i < trimmed.length; i += 1) {
    const char = trimmed[i];
    if (char === '(' || char === '[') depth += 1;
    if (char === ')' || char === ']') {
      depth -= 1;
      if (depth === 0) {
        closedAt = i;
        break;
      }
    }
  }
  if (closedAt < 0) return false;
  const tail = trimmed.slice(closedAt + 1).trim();
  return !tail || /^[\d.,]+\s*(?:mg|mcg|g|kg|iu|%|cfu)?$/i.test(tail);
}

function splitTopLevelJoiners(value: string, pattern: RegExp): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (char === '(' || char === '[' || char === '{') depth += 1;
    if ((char === ')' || char === ']' || char === '}') && depth > 0) depth -= 1;
    if (depth === 0) {
      pattern.lastIndex = i;
      const match = pattern.exec(value);
      if (match && match.index === i) {
        if (current.trim()) parts.push(current.trim());
        current = '';
        i += match[0].length - 1;
        continue;
      }
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function chemicalSlash(value: string): boolean {
  return /\(\s*\d+\s*,\s*\d+\s*\)\s*\/\s*\(\s*\d+\s*,\s*\d+\s*\)/.test(value);
}

function splitJoinedIngredients(value: string): string[] {
  if (chemicalSlash(value)) return [value];
  const hard = splitTopLevelJoiners(value, /\s*(?:&|\+|\/|\band\b)\s*/iy);
  if (hard.length > 1) return hard;
  const withParts = splitTopLevelJoiners(value, /\s+\bwith\b\s+/iy);
  if (withParts.length < 2) return [value];
  const sides = withParts.map((part) => lookupDogIngredient(part) ?? lookupDogIngredientExactish(part));
  if (sides.every(Boolean)) return withParts;
  const hidesRisk = withParts.some((part) => {
    const hit = lookupDogIngredient(part) ?? lookupDogIngredientExactish(part);
    return !hit || hit.grade === 'Not clean' || hit.blocksGrading || hit.grade === 'Not rated yet';
  });
  return hidesRisk ? withParts : [value];
}

function ignoredTitleFragment(value: string): boolean {
  const title = /(?:health bacon|hip\s*&\s*joint|skin\s*&\s*coat|coat oil|omega-?3\s*&\s*salmon oil|coated tablets for|tablets for (?:cats|dogs|small dogs|large dogs)|fresh sticks|support sticks|multivitamin (?:oil|senior|puppy|max strength)|allergy support max strength)/i.test(value)
    || /:\s*$/.test(value.trim());
  if (!title) return false;
  if ((lookupDogIngredient(value) || lookupDogIngredientExactish(value)) && !/(?:&|\band\b|:)/i.test(value)) return false;
  const parts = [
    ...splitJoinedIngredients(value),
    ...splitTopLevelJoiners(value, /\s+\bwith\b\s+/iy),
    ...value.split(/\s+/),
  ];
  return !parts.some((part) => {
    const hit = lookupDogIngredient(part) ?? lookupDogIngredientExactish(part);
    return hit?.grade === 'Not clean';
  });
}

const LINE_BREAK_TAIL = /^(sulfates?|sulphates?|acids?|oxides?|chlorides?|citrates?|carbonates?|hydrochlorides?|mononitrates?|phosphates?|gluconates?|ascorbates?|stearates?|acetates?|hydroxides?)\b/i;

function rejoinBrokenTokens(tokens: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    let current = tokens[i];
    while (i + 1 < tokens.length) {
      const next = tokens[i + 1];
      const joined = `${current} ${next}`.replace(/\s+/g, ' ').trim();
      const joinedHit = lookupDogIngredient(joined) ?? (resolveName(joined) ? lookupDogIngredient(resolveName(joined)!) : null);
      const currentHit = lookupDogIngredient(current) ?? (resolveName(current) ? lookupDogIngredient(resolveName(current)!) : null);
      const nextHit = lookupDogIngredient(next);
      const nextIsTail = LINE_BREAK_TAIL.test(next.trim());
      if (!joinedHit) break;
      if (!nextIsTail && (currentHit || nextHit)) break;
      current = joined;
      i += 1;
    }
    out.push(current);
  }
  return out;
}
