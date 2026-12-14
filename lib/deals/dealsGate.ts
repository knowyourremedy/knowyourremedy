/** Founding access is the profile plan the server writes. The client only reads it. */
export function isFoundingPlan(planStatus: string | null | undefined): boolean {
  return planStatus === 'founding_free';
}

/** Live Deal$ for Master, a founding member, or a Vercel preview. Everyone else sees the banner. */
export function showLiveDeals(input: {
  isMaster: boolean;
  isFounding: boolean;
  signedIn: boolean;
  dealsPreview?: boolean;
}): boolean {
  if (input.dealsPreview) return true;
  if (input.isMaster) return true;
  return input.signedIn && input.isFounding;
}
