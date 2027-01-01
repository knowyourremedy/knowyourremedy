export type IngredientSheetSummary = {
  takeaway: string | null;
  whyBullets: string[];
  concernBullets: string[];
  whyFallback: string | null;
  concernFallback: string[];
};

export type IngredientSheetPresentation = {
  reason: string | null;
  whatItIs: string;
  concerns: string[];
  sources: Array<{ chip: string; name: string; href: string }> | null;
};

const SILICA_REASON =
  "A processed powder added only to keep the blend flowing. It adds nothing for you, and Europe's food safety agency (EFSA) couldn't fully confirm its safety in 2018 because data on very tiny particles was missing.";
const SILICA_WHAT =
  'Silicon dioxide, silica, and similar silicate minerals are mineral powders. Manufacturers add a small amount so a powder does not clump and a tablet blend can flow.';
const SILICA_CONCERN =
  'Food-additive specifications still do not require particle size to be listed, so the label does not show whether very small particles are present.';
const SILICA_SOURCES = [
  {
    chip: 'EFSA 2018 E 551',
    name: 'EFSA Journal 2018;16(1):5088',
    href: 'https://efsa.onlinelibrary.wiley.com/doi/10.2903/j.efsa.2018.5088',
  },
  {
    chip: 'EFSA food additives',
    name: 'European Food Safety Authority',
    href: 'https://www.efsa.europa.eu/en/topics/topic/food-additives',
  },
];

const DOG_SILICA_REASON =
  'A finely ground mineral powder added in small amounts so dog powders and tablets do not clump. The feed and safety sources checked list it as accepted, and none of them report harm to dogs.';
const DOG_SILICA_WHAT =
  'Silicon dioxide, also called silica, is a finely ground mineral powder. Makers add a small amount so a powder or tablet blend stays loose and does not cake.';

function keyOf(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function sentences(text: string): string[] {
  const protectedText = text
    .replace(/\bU\.S\./g, 'U.S∯')
    .replace(/\bU\.K\./g, 'U.K∯')
    .replace(/\bNo\./g, 'No∯')
    .replace(/\b[A-Z]\./g, (match) => match.replace('.', '∯'));
  return protectedText
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.replace(/∯/g, '.').trim())
    .filter(Boolean);
}

function clause(sentence: string): string | null {
  const marks = ['; ', ', and ', ', but ', ', so '];
  let cut = -1;
  for (const mark of marks) {
    const at = sentence.indexOf(mark);
    if (at >= 28 && (cut < 0 || at < cut)) cut = at;
  }
  if (cut < 0) return null;
  const left = sentence.slice(0, cut).trim();
  if (left.length < 28 || left.length > 150) return null;
  if (!sentence.startsWith(left)) return null;
  return left;
}

function shorten(sentence: string): string {
  if (sentence.length <= 160) return sentence;
  return clause(sentence) ?? sentence;
}

function unique(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function isGradeLine(sentence: string): boolean {
  return /^Know Your Remedy grades\b/i.test(sentence);
}

function isNoConcernLine(line: string): boolean {
  return /\bno (dog )?safety concerns?\b/i.test(line)
    || /\bno concerns? (were |was )?found\b/i.test(line)
    || /\bnone of (them|the sources).{0,40}report harm\b/i.test(line);
}

export function isHumanSilicaName(name: string): boolean {
  const key = keyOf(name);
  if (/\b(kaolin|clay|mica|talc)\b/.test(key)) return false;
  if (/\b(calcium|magnesium|aluminum|aluminium|potassium) silicate\b/.test(key)) return false;
  return /\bsilica\b/.test(key) || /\bsilicon dioxide\b/.test(key) || key === 'silicon';
}

export function isDogSiliconDioxideName(name: string): boolean {
  const key = keyOf(name);
  return key === 'silicon dioxide'
    || key === 'silica'
    || key === 'silica aerogel'
    || key === 'colloidal silicon dioxide';
}

export function summarizeIngredientSheet(input: {
  whatItIs: string;
  whyBody: string;
  risks: string[];
  extraNotes?: string[];
}): IngredientSheetSummary {
  const whySentences = sentences(input.whyBody).filter((sentence) => !isGradeLine(sentence));
  const whatSentences = sentences(input.whatItIs);
  const riskLines = unique(input.risks.map((risk) => risk.trim()).filter(Boolean));
  const noteSentences = (input.extraNotes ?? []).flatMap((note) => sentences(note));

  const takeawaySource = whySentences[0] || whatSentences[0] || '';
  const takeaway = takeawaySource ? shorten(takeawaySource) : null;

  const whyPool = whySentences.length > 1
    ? whySentences.slice(1)
    : takeaway && takeawaySource && takeaway !== takeawaySource
      ? [takeawaySource.slice(takeaway.length).replace(/^[,;]\s*(and |but )?/, '').trim()].filter(Boolean)
      : [];
  const whyBullets = unique(whyPool.map(shorten))
    .filter((bullet) => bullet !== takeaway)
    .slice(0, 3);

  const concernPool = riskLines.length > 0 ? riskLines : noteSentences;
  const concernBullets = unique(concernPool.map(shorten))
    .filter((bullet) => bullet !== takeaway && !whyBullets.includes(bullet))
    .slice(0, 3);

  const whyFallback = whyBullets.length === 0 && !takeaway && input.whyBody.trim() ? input.whyBody.trim() : null;
  const concernFallback = concernBullets.length === 0 && riskLines.length > 0 ? riskLines : [];

  return {
    takeaway,
    whyBullets,
    concernBullets,
    whyFallback,
    concernFallback,
  };
}

export function presentIngredientSheet(input: {
  name: string;
  grade: string;
  whatItIs: string;
  whyBody: string;
  risks: string[];
  dogMode?: boolean;
}): IngredientSheetPresentation {
  const humanSilica = !input.dogMode && isHumanSilicaName(input.name) && (input.grade === 'Usable' || input.grade === 'Limited');
  const dogSilica = Boolean(input.dogMode) && isDogSiliconDioxideName(input.name);

  if (humanSilica) {
    return {
      reason: SILICA_REASON,
      whatItIs: SILICA_WHAT,
      concerns: [SILICA_CONCERN],
      sources: SILICA_SOURCES,
    };
  }

  if (dogSilica) {
    return {
      reason: DOG_SILICA_REASON,
      whatItIs: DOG_SILICA_WHAT,
      concerns: [],
      sources: null,
    };
  }

  const whySentences = sentences(input.whyBody).filter((sentence) => !isGradeLine(sentence));
  const whatSentences = sentences(input.whatItIs);
  const reasonParts = (whySentences.length > 0 ? whySentences : whatSentences).slice(0, 2);
  const reason = reasonParts.length > 0 ? reasonParts.join(' ') : null;
  const reasonKeys = new Set(reasonParts.map((part) => part.toLowerCase()));
  const whatKept = whatSentences.filter((sentence) => !reasonKeys.has(sentence.toLowerCase()));
  const whatItIs = (whatKept.length > 0 ? whatKept : whatSentences).join(' ');
  const concerns = unique(input.risks.map((risk) => risk.trim()).filter(Boolean))
    .filter((risk) => !isNoConcernLine(risk))
    .filter((risk) => !reasonKeys.has(risk.toLowerCase()));

  return {
    reason,
    whatItIs,
    concerns,
    sources: null,
  };
}

export function summaryUsesOnlyExistingText(
  summary: IngredientSheetSummary,
  existing: string,
): boolean {
  const haystack = existing.replace(/\s+/g, ' ');
  const pieces = [
    summary.takeaway,
    ...summary.whyBullets,
    ...summary.concernBullets,
    summary.whyFallback,
    ...summary.concernFallback,
  ].filter((piece): piece is string => Boolean(piece));
  return pieces.every((piece) => haystack.includes(piece.replace(/\s+/g, ' ')));
}
