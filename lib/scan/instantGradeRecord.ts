import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import type { IngredientFlag, RatingRecord, RiskLevel } from '@/lib/ratingRecord';
import { canonicalBrand, leadingCanonicalBrand, splitLeadingRetiredBrand } from '@/lib/scan/brandNames';
import type { LabelIdentity } from '@/lib/scan/similarCatalog';

export type InstantGradeScan = {
  id: string;
  upc: string;
  verdict: Verdict | null;
  front: string;
  title?: string;
  identity?: LabelIdentity;
  panel?: InstantGradeLine[];
  honestNote?: string;
};

/** Compact graded line stored with a device scan. Names stay short on purpose. */
export type InstantGradeLine = {
  name: string;
  tier: RiskLevel;
};

export const INSTANT_GRADE_PANEL_CAP = 40;
export const INSTANT_GRADE_NAME_CAP = 80;

export const INSTANT_GRADE_PHOTO_NOTE = 'Graded from your label photo. This is not a verified catalog entry.';
export const INSTANT_GRADE_LEGACY_NOTE = 'Ingredient details weren’t saved on this older instant grade. Scan the label again to see the full breakdown.';

const PHOTO_SOURCE = 'Methodology exact token (instant grade)';

export function instantGradePanel(flags: readonly IngredientFlag[]): InstantGradeLine[] {
  const lines: InstantGradeLine[] = [];
  for (const flag of flags) {
    const name = flag.name.replace(/\s+/g, ' ').trim().slice(0, INSTANT_GRADE_NAME_CAP);
    if (!name) continue;
    lines.push({ name, tier: flag.riskLevel });
    if (lines.length >= INSTANT_GRADE_PANEL_CAP) break;
  }
  return lines;
}

export function readInstantGradePanel(value: unknown): InstantGradeLine[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const lines: InstantGradeLine[] = [];
  for (const row of value) {
    if (!row || typeof row !== 'object') continue;
    const item = row as { name?: unknown; tier?: unknown };
    if (typeof item.name !== 'string') continue;
    if (item.tier !== 'cleared' && item.tier !== 'limited' && item.tier !== 'moderate' && item.tier !== 'high') {
      continue;
    }
    const name = item.name.replace(/\s+/g, ' ').trim().slice(0, INSTANT_GRADE_NAME_CAP);
    if (!name) continue;
    lines.push({ name, tier: item.tier });
    if (lines.length >= INSTANT_GRADE_PANEL_CAP) break;
  }
  return lines.length > 0 ? lines : undefined;
}

function brandFrom(scan: InstantGradeScan, productName: string): string {
  const title = (scan.title ?? '').replace(/\s+/g, ' ').trim();
  const leading = splitLeadingRetiredBrand(title);
  if (leading) return leading.brand;
  const already = leadingCanonicalBrand(title);
  if (already) return already;
  const product = productName.replace(/\s+/g, ' ').trim();
  if (!title || !product) return '';
  if (title.toLowerCase() === product.toLowerCase()) return '';
  if (title.toLowerCase().endsWith(product.toLowerCase())) {
    return canonicalBrand(title.slice(0, title.length - product.length).trim());
  }
  return '';
}

/**
 * A graded device scan as the same record shape the product screen reads.
 * No catalog id, no alternatives, and no public honest note.
 */
export function instantGradeRecord(scan: InstantGradeScan): RatingRecord | null {
  if (scan.verdict !== 'clean' && scan.verdict !== 'caution' && scan.verdict !== 'avoid') return null;
  const productName = (scan.identity?.productName || scan.title || scan.upc).replace(/\s+/g, ' ').trim() || scan.upc;
  const panel = scan.panel ?? [];
  return {
    id: `instant-${scan.id}`,
    productName,
    brand: brandFrom(scan, productName),
    category: scan.identity?.category ?? '',
    barcode: scan.upc,
    form: '',
    activeIngredients: (scan.identity?.actives ?? [])
      .map((name) => name.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .slice(0, INSTANT_GRADE_PANEL_CAP)
      .map((name) => ({ name: name.slice(0, INSTANT_GRADE_NAME_CAP) })),
    inactiveIngredients: panel.map((line) => ({
      name: line.name,
      riskLevel: line.tier,
      source: PHOTO_SOURCE,
    })),
    verdict: scan.verdict,
    ...(scan.honestNote ? { honestNote: scan.honestNote } : {}),
    retailers: [],
    productImage: scan.front
      ? { url: scan.front, source: 'user', verifiedSku: false }
      : undefined,
    cleanAlternatives: [],
  };
}

export function instantGradePhotoNote(scan: InstantGradeScan): string {
  return scan.panel && scan.panel.length > 0 ? INSTANT_GRADE_PHOTO_NOTE : INSTANT_GRADE_LEGACY_NOTE;
}
