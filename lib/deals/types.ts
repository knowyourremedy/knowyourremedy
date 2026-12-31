import type { OfferType } from '@/lib/deals/offers';

export type DealOffer = {
  id: string;
  productId: string;
  storeName: string;
  productUrl: string;
  salePrice: number | null;
  regularPrice: number | null;
  pctOff: number;
  effectivePctOff: number;
  offerType: OfferType;
  offerText: string | null;
  promoId: string | null;
  couponNote: string | null;
  lastCheckedAt: string | null;
  expiresAt: string | null;
  inStock: boolean;
  isAffiliate: boolean;
  createdAt: string;
};

export type DealPromo = {
  id: string;
  brand: string;
  storeName: string;
  offerType: OfferType;
  offerText: string | null;
  promoUrl: string | null;
  lastCheckedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
};

export type DealProduct = {
  id: string;
  productName: string;
  brand: string;
  category: string;
  verdict: 'clean' | 'caution' | 'avoid';
  form: string;
  audience: 'adult' | 'kids' | '';
  minAge?: number;
  minAgeMonths?: number;
  maxAgeMonths?: number;
  imageUrl: string;
  imageIsBrandMark?: boolean;
  actives: string[];
};

export type RankedDeal = {
  product: DealProduct;
  offer: DealOffer;
  also: { storeName: string; salePrice: number }[];
  inCabinet: boolean;
  cleanSwap: boolean;
};

export type FeedItem =
  | { kind: 'product'; deal: RankedDeal }
  | { kind: 'brand'; brand: string; promo: DealPromo | null; products: RankedDeal[] };
