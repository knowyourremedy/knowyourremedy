import { lookupDogIngredient, lookupDogIngredientWhole, normalizeDogName, preprocessDogName } from '@/lib/scan/dog/dogCatalog';

const HEADER = /^(ingredients?|inactive ingredients?|other ingredients?|active ingredients?|actives|inactives|product facts|guaranteed analysis|calorie content|each (soft )?chew contains|each chewable tablet contains|each capsule contains|facts panel text|per (tablet|chew|capsule|scoop|serving))\b[:\s|]*/i;
const SKIP = /^(crude (protein|fat|fiber)|moisture|ash|calorie content|kcal|guaranteed analysis|product facts|small to medium dogs|large dogs|contains \d+% moisture|per (tablet|chew|capsule|scoop|serving|\d)|each (chew|tablet|capsule)|calculated|above ingredients|powered by|yielding|brush buddies|directions|feeding directions)\b/i;
const AMOUNT_ONLY = /^\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ug|g|kg|iu|%|cfu|ppm|kcal)?(?:\s*[▲▼†‡*])?$/i;
const HTMLISH = /svg|aria-|x-show|@click|isExpanded|class=/i;
const AMOUNT = /(?:\s*[-–—:]\s*|\s+)\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ug|g|kg|iu|%|cfu|million cfu|billion cfu|ppm)\b.*$/i;
const TRAILING_AMOUNT = /\s+\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ug|g|iu|%|ppm)\b.*$/i;
const HEADER_BEFORE_COLON = /(?:denamarin|denosyl).*(?:tablets|chewable)|tablets for |one \d+(?:\.\d+)?\s*ml scoop contains|scoop contains|ingredients|contains|product facts|guaranteed analysis|per (?:scoop|chew|tablet|capsule)/i;
const TITLE = /^(?:hip and joint\b.*|skin and coat oil|wild alaskan omega-?3 and salmon oil|multivitamin\b.*|dental fresh sticks|allergy support\b.*|allergy skin health|super pooper\b.*|scoot stopper|grass green\b.*|skin health omega)$/i;

function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '(' || char === '[' || char === '{') depth += 1;
    if ((char === ')' || char === ']' || char === '}') && depth > 0) depth -= 1;
    const thousands = char === ',' && /\d/.test(text[i - 1] ?? '') && /\d/.test(text[i + 1] ?? '');
    if ((char === ',' || char === '|' || char === ';') && depth === 0 && !thousands) {
      if (current.trim()) parts.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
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
  return value.replace(/[®™▴*†‡▲▼]/g, '').replace(/\s+/g, ' ').trim();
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
    || key === 'summary line'
    || key.startsWith('per ')
    || /^per\b/i.test(value.trim())
    || (/^\(\s*vitamin c\s*\)$/i.test(value.trim()))
    || key === 'i nactive ingredients';
}

function topLevelColon(value: string): number {
  let depth = 0;
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (char === '(' || char === '[' || char === '{') depth += 1;
    if ((char === ')' || char === ']' || char === '}') && depth > 0) depth -= 1;
    if (char === ':' && depth === 0) return i;
  }
  return -1;
}

function isHeaderOrTitle(value: string): boolean {
  const cleaned = value.replace(/[:\s]+$/g, '').trim();
  if (!cleaned) return true;
  if (lookupDogIngredientWhole(cleaned) || lookupDogIngredient(cleaned)) return false;
  if (/[\[\],]/.test(cleaned) || cleaned.length > 90) return false;
  return HEADER.test(cleaned) || TITLE.test(preprocessDogName(cleaned)) || HEADER_BEFORE_COLON.test(cleaned) || junk(cleaned);
}

function chemicalSlash(value: string): boolean {
  return /\(\s*\d+\s*,\s*\d+\s*\)\s*\/\s*\(\s*\d+\s*,\s*\d+\s*\)/.test(value);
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

function splitJoined(value: string): string[] {
  if (chemicalSlash(value)) return [value];
  const bare = value.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
  if (lookupDogIngredientWhole(value) || lookupDogIngredientWhole(bare) || lookupDogIngredientWhole(bare.replace(/&/g, ' '))) return [value];
  const andParts = splitTopLevelJoiners(value, /\s+(?:and|&)\s+/iy);
  if (andParts.length > 1) return andParts;
  const plusParts = splitTopLevelJoiners(value, /\s*\+\s*/iy);
  if (plusParts.length > 1) return plusParts;
  if (!/avocado\/soybean/i.test(value)) {
    const slashParts = splitTopLevelJoiners(value, /\s*\/\s*/iy);
    if (slashParts.length > 1) return slashParts;
  }
  const withParts = splitTopLevelJoiners(value, /\s+with\s+/iy);
  if (withParts.length > 1) return withParts;
  return [value];
}

function groupIsList(group: string): boolean {
  return group.includes(',') || /\band\b|&|\+|\bwith\b/i.test(group);
}

function isBlendOrTotal(value: string): boolean {
  return /\b(blend|proprietary|complex|formula|total enzymes|total microorganisms|total)\b/i.test(value);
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

function outerName(value: string): string {
  return value.replace(/[\(\[][\s\S]*$/, '').replace(/[:\s]+$/g, '').trim();
}

function sourceList(group: string): boolean {
  return /^(from|a source of|source of)\b/i.test(group.trim());
}

function parseToken(token: string, next: string | undefined, depth: number): { lines: string[]; consumeNext: boolean } {
  const other = token.search(/\b(?:other|inactive|active) ingredients?\s*:/i);
  if (other > 0) {
    return { lines: [...parseDogLabelLines(token.slice(0, other), depth + 1), ...parseDogLabelLines(token.slice(other), depth + 1)], consumeNext: false };
  }
  const rawToken = preprocessDogName(stripMarks(token.replace(HEADER, '')).replace(/^and\s+/i, '').replace(/\.\s*contains\b.*$/i, '').trim());
  const colon = topLevelColon(rawToken);
  let cleaned = stripAmount(rawToken);
  if (colon < 0 && (!cleaned || HEADER.test(cleaned) || junk(cleaned))) return { lines: [], consumeNext: false };

  if (colon >= 0) {
    const before = rawToken.slice(0, colon).trim();
    const after = rawToken.slice(colon + 1).trim();
    if (!after) {
      if (isHeaderOrTitle(before)) return { lines: [], consumeNext: false };
      cleaned = before;
    } else {
      const lines = [
        ...(isHeaderOrTitle(before) ? [] : parseDogLabelLines(before, depth + 1)),
        ...parseDogLabelLines(after, depth + 1),
      ];
      return { lines, consumeNext: false };
    }
  }

  if (!cleaned || junk(cleaned)) return { lines: [], consumeNext: false };

  const whole = lookupDogIngredientWhole(cleaned);
  if (whole) return { lines: [whole.canonicalName], consumeNext: false };

  const outerEarly = outerName(cleaned);
  const outerEarlyHit = outerEarly && outerEarly !== cleaned ? lookupDogIngredientWhole(outerEarly) ?? lookupDogIngredient(outerEarly) : null;
  const nested = nestedGroups(cleaned);
  const groups = nested.filter((group) => groupIsList(group) || sourceList(group));
  if (groups.length > 0 && !lookupDogIngredientWhole(cleaned)) {
    const lines: string[] = [];
    const outer = outerName(cleaned);
    const outerHit = outer ? lookupDogIngredientWhole(outer) ?? lookupDogIngredient(outer) : null;
    for (const group of groups) {
      if (outerHit && !isBlendOrTotal(outer)) lines.push(outerHit.canonicalName);
      if (sourceList(group)) {
        const sourceBody = group.replace(/^(from|a source of|source of)\b/i, '').trim();
        for (const part of parseDogLabelLines(sourceBody, depth + 1)) {
          if (lookupDogIngredientWhole(part) || lookupDogIngredient(part)) lines.push(part);
        }
        continue;
      }
      if (groupIsList(group) || !outerHit) lines.push(...parseDogLabelLines(group, depth + 1));
      else {
        for (const part of parseDogLabelLines(group, depth + 1)) {
          if (lookupDogIngredientWhole(part) || lookupDogIngredient(part)) lines.push(part);
        }
      }
    }
    if (lines.length > 0) return { lines, consumeNext: false };
  }

  if (outerEarlyHit && nested.length > 0 && !/\b(?:and|with)\b|[+&]/i.test(cleaned)) {
    const lines = [outerEarlyHit.canonicalName];
    for (const group of nested) {
      for (const part of parseDogLabelLines(group, depth + 1)) {
        if (lookupDogIngredientWhole(part) || lookupDogIngredient(part)) lines.push(part);
      }
    }
    return { lines, consumeNext: false };
  }

  if (isBlendOrTotal(cleaned) || /\bblend\b/i.test(cleaned)) {
    const own = nestedGroups(cleaned).flatMap((group) => parseDogLabelLines(group, depth + 1));
    const nextGroup = own.length === 0 && next && isWholeParenGroup(next)
      ? next.replace(/^[\[(]+/, '').replace(/[\])]+(?:\s*[\d.,]+\s*(?:mg|mcg|g|kg|iu|%|cfu)?)?$/i, '')
      : '';
    if (own.length > 0) return { lines: own, consumeNext: false };
    if (nextGroup) return { lines: parseDogLabelLines(nextGroup, depth + 1), consumeNext: true };
    if (/\bproprietary\b/i.test(cleaned) || /\bblend\b/i.test(cleaned)) return { lines: [cleaned], consumeNext: false };
  }

  if (/^[\(\[]/.test(cleaned) && /[\)\]]$/.test(cleaned.trim())) {
    const inner = cleaned.replace(/^[\[(]+/, '').replace(/[\])]+$/, '');
    if (inner && inner !== cleaned) return { lines: parseDogLabelLines(inner, depth + 1), consumeNext: false };
  }

  if (TITLE.test(cleaned) && nestedGroups(cleaned).length === 0 && topLevelColon(cleaned) < 0 && !/\b(xylitol|garlic|onion)\b/i.test(cleaned)) {
    return { lines: [], consumeNext: false };
  }

  const joined = splitJoined(cleaned);
  if (joined.length > 1) {
    return { lines: joined.flatMap((part) => parseDogLabelLines(part, depth + 1)), consumeNext: false };
  }

  const partial = lookupDogIngredient(cleaned);
  if (partial) return { lines: [partial.canonicalName], consumeNext: false };

  const inner = nestedGroups(cleaned);
  if (inner.length === 1 && !groupIsList(inner[0])) {
    const innerHit = lookupDogIngredient(inner[0]);
    if (innerHit) return { lines: [innerHit.canonicalName], consumeNext: false };
  }

  if (!junk(cleaned)) return { lines: [cleaned.replace(/[.,:;]+$/g, '').trim()], consumeNext: false };
  return { lines: [], consumeNext: false };
}

const LINE_BREAK_TAIL = /^(sulfates?|sulphates?|acids?|oxides?|chlorides?|citrates?|carbonates?|hydrochlorides?|mononitrates?|phosphates?|gluconates?|ascorbates?|stearates?|acetates?|hydroxides?)\b/i;

function rejoinBrokenTokens(tokens: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    let current = tokens[i];
    while (i + 1 < tokens.length) {
      const next = tokens[i + 1];
      const joined = `${current} ${next}`.replace(/\s+/g, ' ').trim();
      const nextIsTail = LINE_BREAK_TAIL.test(next.trim());
      const joinedHit = lookupDogIngredientWhole(joined) ?? (nextIsTail ? lookupDogIngredient(joined) : null);
      const currentHit = lookupDogIngredientWhole(current);
      const nextHit = lookupDogIngredientWhole(next);
      if (!joinedHit) break;
      if (!nextIsTail && (currentHit || nextHit)) break;
      current = joined;
      i += 1;
    }
    out.push(current);
  }
  return out;
}

function rejoinBrokenParens(tokens: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    let current = tokens[i];
    while (i + 1 < tokens.length && (current.split('(').length > current.split(')').length || current.split('[').length > current.split(']').length)) {
      current = `${current} ${tokens[i + 1]}`;
      i += 1;
    }
    out.push(current);
  }
  return out;
}

export function parseDogLabelLines(input: string | string[], depth = 0): string[] {
  const text = Array.isArray(input) ? input.join(', ') : input;
  const piped = text.replace(/\|/g, (match, offset, source) => {
    let depth = 0;
    for (let i = 0; i < offset; i += 1) {
      if (source[i] === '(' || source[i] === '[') depth += 1;
      if ((source[i] === ')' || source[i] === ']') && depth > 0) depth -= 1;
    }
    return depth > 0 ? ' ' : match;
  });
  const stripped = piped
    .replace(/\u00a0/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/ingredients?\s*\|/ig, '')
    .replace(/\bflea\s*&\s*tick\b/ig, '')
    .replace(/\b(actives|inactives)\s*:/ig, ',')
    .replace(/(\d),(\d{3})\b/g, '$1$2');
  const tokens = rejoinBrokenTokens(rejoinBrokenParens(splitTopLevel(stripped)));
  const lines: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const parsed = parseToken(tokens[index], tokens[index + 1], depth);
    if (parsed.consumeNext) index += 1;
    lines.push(...parsed.lines);
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of lines) {
    const cleaned = line.replace(/[.,:;]+$/g, '').trim();
    const key = normalizeDogName(cleaned);
    if (!key || seen.has(key) || junk(cleaned)) continue;
    seen.add(key);
    out.push(lookupDogIngredientWhole(cleaned)?.canonicalName ?? lookupDogIngredient(cleaned)?.canonicalName ?? cleaned);
  }
  return out;
}
