export const LAST_ACTIVE_HOUR_MS = 60 * 60 * 1000;
export const LAST_ACTIVE_MATCH_MS = 10_000;

/** True when the last successful save is missing or at least an hour old. */
export function lastActiveDue(savedAt: string | null, nowMs: number): boolean {
  if (!savedAt) return true;
  const then = Date.parse(savedAt);
  if (!Number.isFinite(then)) return true;
  return nowMs - then >= LAST_ACTIVE_HOUR_MS;
}

/** True when the row that came back is this write, within a few seconds. */
export function lastActiveLanded(sentIso: string, returnedIso: string | null): boolean {
  if (!returnedIso) return false;
  const sent = Date.parse(sentIso);
  const got = Date.parse(returnedIso);
  if (!Number.isFinite(sent) || !Number.isFinite(got)) return false;
  return Math.abs(got - sent) <= LAST_ACTIVE_MATCH_MS;
}

/**
 * Same rule as guard_profile_last_active for a signed-in update.
 * The stored time is the server clock when the previous time is empty or more than an hour old.
 */
export function guardedLastActive(oldAt: string | null, nowIso: string): string {
  if (oldAt) {
    const oldMs = Date.parse(oldAt);
    const nowMs = Date.parse(nowIso);
    if (Number.isFinite(oldMs) && Number.isFinite(nowMs) && oldMs >= nowMs - LAST_ACTIVE_HOUR_MS) {
      return oldAt;
    }
  }
  return nowIso;
}
