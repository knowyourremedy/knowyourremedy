/**
 * Instant-grade rule for one scan. Does not write a catalog row.
 * Locked tokens come only from the existing exact-set checks.
 *
 * "Not clean" here is the existing Avoid label (verdict `avoid`).
 * It is not a new grade and it is not Usable.
 * A fully locked panel with no Avoid token uses the existing rollup.
 * Unlocked tokens block every grade except a locked Avoid token
 * (`riskLevel` high). Three Limited tokens still roll up to Avoid
 * only when every token on the panel is locked.
 */

import type { IngredientFlag } from '@/lib/ratingRecord';
import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import { exactLockedInactive } from '@/lib/scan/exactLockedInactive';
import { computeVerdictFromInactiveIngredients } from '@/lib/scan-preview/verdictFromFlags';

export type InstantGradeResult =
  | { graded: true; verdict: Verdict }
  | { graded: false; blocked: string[] };

export function instantGradeFromLines(lines: string[]): InstantGradeResult {
  const locked: IngredientFlag[] = [];
  const blocked: string[] = [];
  let any = false;
  for (const line of lines) {
    if (typeof line !== 'string' || !line.trim()) continue;
    any = true;
    const match = exactLockedInactive(line.trim());
    if (match.matched) locked.push(match.flag);
    else blocked.push(line);
  }
  if (!any) return { graded: false, blocked: [] };

  const hasAvoid = locked.some((flag) => flag.riskLevel === 'high');
  if (hasAvoid) return { graded: true, verdict: 'avoid' };
  if (blocked.length > 0) return { graded: false, blocked };

  return {
    graded: true,
    verdict: computeVerdictFromInactiveIngredients(locked).verdict,
  };
}
