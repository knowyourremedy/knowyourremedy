import type { RiskLevel } from '@/lib/ratingRecord';

export function cleanPassSummary(input: {
  verdict: 'clean' | 'caution' | 'avoid';
  inactiveCount: number;
  clearedCount: number;
}): string | null {
  if (input.verdict !== 'clean') return null;
  if (input.inactiveCount <= 0) return 'No Caution or Avoid inactive additives listed.';
  if (input.clearedCount !== input.inactiveCount || input.clearedCount <= 0) return null;
  const noun = input.clearedCount === 1 ? 'ingredient is' : 'ingredients are';
  return `All ${input.clearedCount} inactive ${noun} Cleared — no Caution or Avoid additives found.`;
}

/** Open the active list on a short page. */
export function activesStartOpen(activeCount: number, inactiveCount: number): boolean {
  if (activeCount <= 0) return false;
  return inactiveCount <= 5 || activeCount <= 5;
}

export type InactiveGroupKind = 'high' | 'limited' | 'cleared';

/** Same buckets PostScanProductScreen renders. Moderate stays in limited. */
export function postScanInactiveBuckets<T extends { riskLevel: RiskLevel }>(ingredients: readonly T[]): {
  high: T[];
  limited: T[];
  cleared: T[];
} {
  return {
    high: ingredients.filter((ingredient) => ingredient.riskLevel === 'high'),
    limited: ingredients.filter((ingredient) => ingredient.riskLevel === 'limited' || ingredient.riskLevel === 'moderate'),
    cleared: ingredients.filter((ingredient) => ingredient.riskLevel === 'cleared'),
  };
}

/**
 * One non-empty inactive category opens. Two or more categories start collapsed.
 */
export function defaultOpenInactiveGroups(counts: {
  high?: number;
  limited?: number;
  cleared?: number;
}): InactiveGroupKind[] {
  const present = (['high', 'limited', 'cleared'] as const).filter((kind) => (counts[kind] ?? 0) > 0);
  return present.length === 1 ? [present[0]] : [];
}
