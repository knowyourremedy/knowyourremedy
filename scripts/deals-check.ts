import assert from 'node:assert/strict';
import { isProductPageUrl, percentOff, qualifiesDeal } from '../lib/deals/productUrl';
import { groupOffers, rankCabinetDeals, rankCleanDeals } from '../lib/deals/rankDeals';
import type { DealOffer, DealProduct } from '../lib/deals/types';

assert.equal(isProductPageUrl('https://www.amazon.com/dp/B00TEST1234'), true);
assert.equal(isProductPageUrl('https://www.amazon.com/'), false);
assert.equal(isProductPageUrl('https://www.amazon.com/s?k=vitamin'), false);
assert.equal(isProductPageUrl('https://www.walmart.com/search?q=vitamin'), false);
assert.equal(isProductPageUrl('https://www.walmart.com/ip/Vitamin-D/123456789'), true);
assert.equal(isProductPageUrl('https://www.target.com/p/vitamin/-/A-12345678'), true);
assert.equal(isProductPageUrl('https://www.target.com/s?searchTerm=vitamin'), false);
assert.equal(percentOff(8.49, 11.99, null) >= 15, true);
assert.equal(qualifiesDeal(10, 'SAVE5'), true);
assert.equal(qualifiesDeal(10, ''), false);

function product(id: string, brand: string, verdict: DealProduct['verdict'], extra: Partial<DealProduct> = {}): DealProduct {
  return {
    id,
    productName: `${brand} ${id}`,
    brand,
    category: extra.category ?? 'Allergy',
    verdict,
    form: extra.form ?? 'tablet',
    audience: extra.audience ?? 'adult',
    imageUrl: '',
    actives: extra.actives ?? ['Loratadine'],
  };
}

function offer(id: string, productId: string, sale: number, regular: number, affiliate = false): DealOffer {
  return {
    id,
    productId,
    storeName: id,
    productUrl: 'https://www.walmart.com/ip/Vitamin-D/123456789',
    salePrice: sale,
    regularPrice: regular,
    pctOff: Math.round(((regular - sale) / regular) * 1000) / 10,
    couponNote: null,
    lastCheckedAt: new Date().toISOString(),
    expiresAt: null,
    inStock: true,
    isAffiliate: affiliate,
    createdAt: new Date().toISOString(),
  };
}

const products = [
  product('a', 'Alpha', 'clean'),
  product('b', 'Alpha', 'clean'),
  product('c', 'Beta', 'clean'),
  product('d', 'Gamma', 'caution'),
  product('e', 'Delta', 'avoid'),
];
const offers = [
  offer('a1', 'a', 8, 12, false),
  offer('a2', 'a', 8.02, 12, true),
  offer('b1', 'b', 5, 10),
  offer('c1', 'c', 7, 10),
  offer('d1', 'd', 6, 10),
  offer('e1', 'e', 4, 10),
];
const grouped = groupOffers(offers);
assert.equal(grouped.get('a')?.offer.isAffiliate, true);
const ranked = rankCleanDeals(products, offers, {
  cabinetIds: new Set(['a']),
  brands: new Set(['alpha']),
  categories: new Set(['allergy']),
  queries: [],
  popularity: new Map(),
}, 'top', [product('scanned', 'Other', 'avoid')]);
assert.equal(ranked.some((row) => row.product.verdict !== 'clean'), false);
assert.equal(ranked.some((row) => row.product.id === 'e'), false);
assert.equal(ranked[0]?.product.brand === ranked[1]?.product.brand, false);
const cabinet = rankCabinetDeals(products, offers, [product('d', 'Gamma', 'caution')], {
  cabinetIds: new Set(['d']),
  brands: new Set(),
  categories: new Set(),
  queries: [],
  popularity: new Map(),
});
assert.equal(cabinet.onSale[0]?.product.id, 'd');
assert.equal(cabinet.similar.every((row) => row.product.verdict === 'clean'), true);
assert.ok(cabinet.onSale.length + cabinet.similar.length <= 10);
console.log('deals-check ok');
