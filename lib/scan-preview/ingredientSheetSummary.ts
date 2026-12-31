export type IngredientSheetSummary = {
  takeaway: string | null;
  whyBullets: string[];
  concernBullets: string[];
  whyFallback: string | null;
  concernFallback: string[];
};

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
