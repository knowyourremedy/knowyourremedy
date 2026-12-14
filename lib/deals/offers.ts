export type OfferType = 'percent' | 'bogo_50' | 'bogo_free' | 'b2g1';

const TYPES = new Set<OfferType>(['percent', 'bogo_50', 'bogo_free', 'b2g1']);

export function offerTypeOf(value: unknown): OfferType {
  return typeof value === 'string' && TYPES.has(value as OfferType) ? value as OfferType : 'percent';
}

export function effectivePercent(type: OfferType, pctOff: number): number {
  if (type === 'bogo_50') return 25;
  if (type === 'bogo_free') return 50;
  if (type === 'b2g1') return 33.3;
  return pctOff;
}

export function offerLabel(type: OfferType, text: string | null): string {
  const custom = text?.trim();
  if (custom) return custom;
  if (type === 'bogo_50') return 'Buy 1, get 1 50% off';
  if (type === 'bogo_free') return 'Buy 1, get 1 free';
  if (type === 'b2g1') return 'Buy 2, get 1 free';
  return '';
}

export function offerHelper(type: OfferType): string | null {
  if (type === 'bogo_50') return 'About 25% off each when you buy 2';
  if (type === 'bogo_free') return 'About 50% off each when you buy 2';
  if (type === 'b2g1') return 'About 33% off each when you buy 3';
  return null;
}
