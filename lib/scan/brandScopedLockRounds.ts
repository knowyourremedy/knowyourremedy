/**
 * Lock rounds that apply on one brand's rows only.
 * PROJECT_NOTES says "rows only" or "other brands keep their stored grades",
 * or the apply function returns unless the row id matches that brand.
 * A scan has no brand, so these grades are not the global lock.
 * Global rounds stay, including t118u, t160u–t171u, and t220u.
 */
export const BRAND_SCOPED_LOCK_ROUNDS = new Set([
  240, 242, 243, 247, 248, 250, 251, 252, 253, 254, 255, 256, 259, 260,
  265, 266, 267, 270, 271, 272, 274, 275, 276, 277, 279, 280, 282, 283,
  285, 287, 288, 289, 291, 292, 293, 294, 295, 296, 298, 299, 300, 301,
  302, 303, 304, 306, 308, 310, 312, 314, 315, 320, 341,
]);

export function brandScopedLockMark(mark: string): boolean {
  const round = Number(/^t(\d+)[ue]$/.exec(mark)?.[1] ?? '');
  return BRAND_SCOPED_LOCK_ROUNDS.has(round);
}
