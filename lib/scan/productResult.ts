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

/**
 * A group of 5 or fewer opens. A cleared-only group still opens when it is longer.
 * A flagged group longer than 5 stays closed until tapped.
 */
export function inactiveGroupStartsOpen(
  count: number,
  kind: 'high' | 'limited' | 'cleared',
  onlyCleared: boolean,
): boolean {
  if (count <= 0) return false;
  if (count <= 5) return true;
  return kind === 'cleared' && onlyCleared;
}
