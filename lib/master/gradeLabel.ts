import { VERDICT_LABELS, type Verdict } from '@/lib/clean-picks/verdictLabels';

/** Master lists store the internal verdict key. Shoppers see Clean, Usable, and Not clean. */
export function masterGradeLabel(value: string | null | undefined): string {
  if (!value) return 'ungraded';
  if (value === 'clean' || value === 'caution' || value === 'avoid') return VERDICT_LABELS[value as Verdict];
  if (value === 'Clean' || value === 'Usable' || value === 'Not clean' || value === 'Not rated yet') return value;
  return value;
}
