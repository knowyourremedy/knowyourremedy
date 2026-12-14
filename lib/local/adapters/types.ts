export type LocalStore = {
  chain: string;
  storeId: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  zip: string;
  state: string;
  /** Kroger Locations `chain` value, such as FRED or RALPHS. */
  banner: string;
};

export type LocalPrice = {
  regular: number;
  sale: number;
  inStock: boolean;
  offerType: 'percent' | 'bogo_50' | 'bogo_free' | 'b2g1';
  offerText: string | null;
  productUrl: string;
};

/** priced = the store returned a price. absent = a successful response did not include it. failed = the request or the daily budget failed. */
export type LocalPriceRead =
  | { outcome: 'priced'; price: LocalPrice }
  | { outcome: 'absent' }
  | { outcome: 'failed' };

export type LocalChainAdapter = {
  chain: string;
  enabled: () => boolean;
  findStores: (zip: string, radiusMiles: number) => Promise<LocalStore[] | null>;
  getPrice: (storeId: string, upc: string, banner?: string) => Promise<LocalPrice | null>;
  getPrices?: (storeId: string, upcs: string[], banner?: string) => Promise<Record<string, LocalPriceRead> | null>;
};
