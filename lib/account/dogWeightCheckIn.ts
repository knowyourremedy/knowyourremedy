export const DOG_WEIGHT_CHECKIN_DAYS = 14;

export function dogWeightCheckInDue(input: {
  isGrowing?: boolean | null;
  weightUpdatedAt?: string | null;
  now?: number;
}): boolean {
  if (input.isGrowing !== true) return false;
  if (!input.weightUpdatedAt) return false;
  const then = Date.parse(input.weightUpdatedAt);
  if (!Number.isFinite(then)) return false;
  const now = input.now ?? Date.now();
  return now - then >= DOG_WEIGHT_CHECKIN_DAYS * 24 * 60 * 60 * 1000;
}

export function dogWeightRelativeTime(iso: string, now = Date.now()): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return 'recently';
  const elapsed = Math.max(0, now - then);
  if (elapsed < 60_000) return 'just now';
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 60) return minutes === 1 ? '1 min ago' : `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? '1 hr ago' : `${hours} hrs ago`;
  const days = Math.floor(hours / 24);
  if (days < 14) return days === 1 ? '1 day ago' : `${days} days ago`;
  const weeks = Math.floor(days / 7);
  return weeks === 1 ? '1 week ago' : `${weeks} weeks ago`;
}

export function dogWeightUpdatedToast(name: string, weightLbs: number): string {
  return `${name}'s weight updated to ${weightLbs} lbs. Grades in ${name}'s Cabinet and history now use the new weight.`;
}

export function dogWeightCheckInDismissKey(profileId: string): string {
  return `kyr-dog-weight-checkin-dismissed:${profileId}`;
}
