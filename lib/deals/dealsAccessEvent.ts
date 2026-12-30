/** Fired after a founding invite redeem writes the server plan. Quick Guide re-reads Deal$ access. */
export const DEALS_ACCESS_EVENT = 'kyr-deals-access';

export function notifyDealsAccessChanged() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(DEALS_ACCESS_EVENT));
}
