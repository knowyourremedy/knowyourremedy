/**
 * Instant Grade entry points. The rules live in gradeRules.ts.
 * These names stay so an older import still grades the same way.
 */

export {
  gradeInactiveLines,
  gradeWithConfirmedCandidate,
  inactiveGradeBlocksPublish,
  instantGradeFromLines,
  normalizeIngredient,
  readFailureSentence,
  SAVED_PHOTOS_LINE,
  splitLockedCompound,
  unknownSentence,
  unsettledSentence,
  type ConfirmCandidate,
  type InstantGradeResult,
} from '@/lib/scan/gradeRules';
