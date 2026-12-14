export type DealOffer = {
  id: string;
  productId: string;
  storeName: string;
  productUrl: string;
  salePrice: number;
  regularPrice: number | null;
  pctOff: number;
  couponNote: string | null;
  lastCheckedAt: string | null;
  expiresAt: string | null;
  inStock: boolean;
  isAffiliate: boolean;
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
  imageUrl: string;
  actives: string[];
};

export type RankedDeal = {
  product: DealProduct;
  offer: DealOffer;
  also: { storeName: string; salePrice: number }[];
  inCabinet: boolean;
  cleanSwap: boolean;
};
