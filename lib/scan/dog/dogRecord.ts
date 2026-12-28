import type { IngredientFlag, RatingRecord, RiskLevel } from '@/lib/ratingRecord';
import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import { barcodeCandidates } from '@/lib/scan/barcodeCandidates';
import {
  dogIngredientById,
  dogProductByBarcode,
  dogProducts,
  lookupDogIngredient,
  type DogFlagNote,
  type DogGrade,
  type DogIngredient,
  type DogProduct,
} from '@/lib/scan/dog/dogCatalog';
import { gradeDogProduct } from '@/lib/scan/dog/dogGrade';

export type DogDetailCard = {
  name: string;
  role: string;
  grade: DogGrade;
  whatItIs: string;
  why: string;
  risks: string[];
  doseNote: string | null;
  opacityNote: string | null;
  flagNote: { text: string; sources: { label: string; url: string }[] } | null;
  sources: { label: string; url: string }[];
};

export function dogRecordNotRated(record: { honestNote?: string | null }): boolean {
  return record.honestNote === 'Not rated yet';
}

export function dogFlagNote(note: string | DogFlagNote | null | undefined): { text: string; sources: { label: string; url: string }[] } | null {
  if (!note) return null;
  if (typeof note === 'string') {
    const text = note.trim();
    return text ? { text, sources: [] } : null;
  }
  const text = note.text?.trim() ?? '';
  if (!text) return null;
  return {
    text,
    sources: (note.sources ?? []).flatMap((source) => (
      source?.url ? [{ label: source.label || source.name, url: source.url }] : []
    )),
  };
}

export const DOG_RECORD_PREFIX = 'dog:';

export function isDogRecordId(id: string): boolean {
  return id.startsWith(DOG_RECORD_PREFIX);
}

export function dogRecordId(productId: string): string {
  return `${DOG_RECORD_PREFIX}${productId}`;
}

export function dogProductIdFromRecord(id: string): string {
  return id.startsWith(DOG_RECORD_PREFIX) ? id.slice(DOG_RECORD_PREFIX.length) : id;
}

export function dogGradeToVerdict(grade: DogGrade): Verdict {
  if (grade === 'Not clean') return 'avoid';
  if (grade === 'Usable') return 'caution';
  return 'clean';
}

export function dogGradeToRisk(grade: DogGrade): RiskLevel {
  if (grade === 'Not clean') return 'high';
  if (grade === 'Usable') return 'moderate';
  return 'cleared';
}

export function dogIngredientFlag(ingredient: DogIngredient, printedName?: string): IngredientFlag {
  if (ingredient.grade === 'Not rated yet' || ingredient.blocksGrading) {
    return {
      name: printedName || ingredient.displayName,
      riskLevel: 'cleared',
      source: 'Not rated yet',
    };
  }
  return {
    name: printedName || ingredient.displayName,
    riskLevel: dogGradeToRisk(ingredient.grade),
    why: ingredient.card.why,
    source: ingredient.card.role,
  };
}

export function dogUnratedFlag(name: string): IngredientFlag {
  return { name, riskLevel: 'cleared', source: 'Not rated yet' };
}

export function dogUnratedCard(name: string): DogDetailCard {
  return {
    name,
    role: 'Not rated yet',
    grade: 'Not rated yet',
    whatItIs: `${name} has not been rated for dogs yet.`,
    why: `${name} is not rated yet for dogs.`,
    risks: [],
    doseNote: null,
    opacityNote: null,
    flagNote: null,
    sources: [],
  };
}

export function dogCardForFlag(flag: { name: string; source?: string }): DogDetailCard {
  if (flag.source === 'Not rated yet') return dogUnratedCard(flag.name);
  const row = lookupDogIngredient(flag.name);
  if (!row || row.grade === 'Not rated yet' || row.blocksGrading) return dogUnratedCard(flag.name);
  const flagNote = dogFlagNote(row.card.flagNote);
  return {
    name: row.displayName,
    role: row.card.role,
    grade: row.grade,
    whatItIs: row.card.whatItIs,
    why: row.card.why,
    risks: row.card.risks.filter((risk) => !flagNote || risk.trim() !== flagNote.text),
    doseNote: row.card.doseNote,
    opacityNote: row.card.opacityNote,
    flagNote,
    sources: row.card.sources.map((source) => ({ label: source.label, url: source.url })),
  };
}

export function dogCardsForFlags(flags: Array<{ name: string; source?: string }>): Record<string, DogDetailCard> {
  return Object.fromEntries(flags.map((flag) => [flag.name, dogCardForFlag(flag)]));
}

export function dogRecordForBarcode(barcode: string, weightLbs: number | null): RatingRecord | null {
  const candidates = barcodeCandidates(barcode);
  for (const candidate of candidates.length > 0 ? candidates : [barcode]) {
    const hit = dogProductByBarcode(candidate);
    if (hit) return dogProductRecord(hit, weightLbs);
  }
  return null;
}

export function dogFlagsFromLabelLines(lines: string[]): IngredientFlag[] {
  return lines.map((name) => {
    const hit = lookupDogIngredient(name);
    if (!hit || hit.grade === 'Not rated yet' || hit.blocksGrading) return dogUnratedFlag(name);
    return dogIngredientFlag(hit, name);
  });
}

export function dogProductRecord(product: DogProduct, weightLbs: number | null): RatingRecord {
  const grade = gradeDogProduct(product, weightLbs);
  const flags: IngredientFlag[] = [];
  for (const row of product.ingredients) {
    const ingredient = dogIngredientById(row.id);
    if (!ingredient) {
      flags.push(dogUnratedFlag(row.canonicalName));
      continue;
    }
    flags.push(dogIngredientFlag(ingredient, ingredient.displayName));
  }
  return {
    id: dogRecordId(product.id),
    productName: product.name,
    brand: product.brand,
    category: product.category ?? 'Dog',
    barcode: product.barcode ?? undefined,
    form: product.form ?? undefined,
    sizeOrCount: product.sizeOrCount ?? undefined,
    activeIngredients: [],
    inactiveIngredients: flags,
    verdict: dogGradeToVerdict(grade === 'Not rated yet' ? 'Clean' : grade),
    honestNote: grade === 'Not rated yet' ? 'Not rated yet' : product.why,
    retailers: [],
    productImage: product.imageUrl
      ? { url: product.imageUrl, source: 'catalog', verifiedSku: Boolean(product.barcode), brandMark: product.isBrandMark === true }
      : undefined,
    cleanAlternatives: dogCleanAlternatives(product, weightLbs),
  };
}

function dogCleanAlternatives(product: DogProduct, weightLbs: number | null): { productId: string; rankReason: string }[] {
  const grade = gradeDogProduct(product, weightLbs);
  if (grade === 'Clean' || grade === 'Not rated yet') return [];
  const category = product.category ?? '';
  const matches = dogProducts()
    .filter((other) => other.id !== product.id && (other.category ?? '') === category && gradeDogProduct(other, weightLbs) === 'Clean')
    .slice(0, 5);
  return matches.map((other) => ({
    productId: dogRecordId(other.id),
    rankReason: 'Same category, Clean for this dog',
  }));
}

export function dogScanLines(scan: {
  panel?: Array<{ name: string }>;
  blocked?: string[];
  identity?: { actives?: string[] };
}): string[] {
  const lines = scan.panel && scan.panel.length > 0
    ? scan.panel.map((line) => line.name)
    : [...(scan.identity?.actives ?? []), ...(scan.blocked ?? [])];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of lines) {
    const key = line.replace(/\s+/g, ' ').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return out;
}

export function dogScanPhotoNote(scan: { panel?: unknown[]; blocked?: string[]; identity?: { actives?: string[] } }): string {
  if ((scan.panel && scan.panel.length > 0) || (scan.blocked && scan.blocked.length > 0) || (scan.identity?.actives && scan.identity.actives.length > 0)) {
    return 'Graded from your label photo. This is not a verified catalog entry.';
  }
  return 'Ingredient details weren’t saved on this older instant grade. Scan the label again to see the full breakdown.';
}

export function dogScanRecord(scan: {
  id: string;
  upc: string;
  verdict: 'clean' | 'caution' | 'avoid' | null;
  front: string;
  title?: string;
  identity?: { productName?: string; category?: string; actives?: string[]; form?: string };
  panel?: Array<{ name: string }>;
  blocked?: string[];
  honestNote?: string;
  sizeOrCount?: string;
}): RatingRecord {
  const lines = dogScanLines(scan);
  const notRated = scan.honestNote === 'Not rated yet' || scan.verdict == null;
  return {
    id: scan.id,
    productName: scan.identity?.productName || scan.title || 'Dog product',
    brand: '',
    category: scan.identity?.category || 'Dog',
    barcode: scan.upc || undefined,
    form: scan.identity?.form,
    sizeOrCount: scan.sizeOrCount,
    activeIngredients: [],
    inactiveIngredients: dogFlagsFromLabelLines(lines),
    verdict: scan.verdict ?? 'clean',
    honestNote: notRated ? 'Not rated yet' : scan.honestNote,
    retailers: [],
    productImage: scan.front ? { url: scan.front, source: 'user', verifiedSku: false } : undefined,
    cleanAlternatives: [],
  };
}

export function dogInstantRecord(options: {
  id: string;
  brand: string;
  productName: string;
  grade: DogGrade;
  rows: DogIngredient[];
  front?: string;
}): RatingRecord {
  return {
    id: options.id,
    productName: options.productName,
    brand: options.brand,
    category: 'Dog',
    activeIngredients: [],
    inactiveIngredients: options.rows.map((row) => dogIngredientFlag(row)),
    verdict: dogGradeToVerdict(options.grade === 'Not rated yet' ? 'Clean' : options.grade),
    honestNote: options.grade === 'Not rated yet' ? 'Not rated yet' : undefined,
    retailers: [],
    productImage: options.front ? { url: options.front, source: 'user', verifiedSku: false } : undefined,
    cleanAlternatives: [],
  };
}
