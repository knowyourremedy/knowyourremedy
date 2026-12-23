import assert from 'node:assert/strict';
import { parseCabinetKey } from '../lib/account/familyCabinet';
import { isProductPageUrl, percentOff, qualifiesDeal } from '../lib/deals/productUrl';
import { brandStoreLine, categoryKey, collapsedBrandForProduct, groupOffers, pickBestOffer, rankCabinetDeals, rankCleanDeals, rankTopDeals } from '../lib/deals/rankDeals';
import type { DealOffer, DealProduct, DealPromo } from '../lib/deals/types';

assert.equal(isProductPageUrl('https://www.amazon.com/dp/B00TEST1234'), true);
assert.equal(isProductPageUrl('https://www.amazon.com/'), false);
assert.equal(isProductPageUrl('https://www.amazon.com/s?k=vitamin'), false);
assert.equal(isProductPageUrl('https://www.walmart.com/search?q=vitamin'), false);
assert.equal(isProductPageUrl('https://www.walmart.com/ip/Vitamin-D/123456789'), true);
assert.equal(isProductPageUrl('https://www.target.com/p/vitamin/-/A-12345678'), true);
assert.equal(isProductPageUrl('https://www.target.com/s?searchTerm=vitamin'), false);
assert.equal(isProductPageUrl('https://www.cvs.com/shop/loratadine-tablets-prodid-1012145'), true);
assert.equal(isProductPageUrl('https://www.cvs.com/shop/vitamins/nature-s-bounty/prodid-883421'), true);
assert.equal(isProductPageUrl('https://www.cvs.com/shop'), false);
assert.equal(isProductPageUrl('https://www.cvs.com/shop/vitamins'), false);
assert.equal(isProductPageUrl('https://www.cvs.com/search?searchTerm=loratadine'), false);
assert.equal(isProductPageUrl('https://www.walmart.com/ip/107831527'), true);
assert.equal(isProductPageUrl('https://www.walmart.com/ip/Garden-of-Life-RAW-B-12/107831527'), true);
assert.equal(isProductPageUrl('https://www.vitaminshoppe.com/p/garden-of-life-raw-b-12/GO-107831'), true);
assert.equal(isProductPageUrl('https://www.amazon.com/s?k=vitamin'), false);
assert.equal(isProductPageUrl('https://touchstoneessentials.com/shop/product/fulvic-minerals-plus'), true);
assert.equal(isProductPageUrl('https://www.northamericanherbandspice.com/shop/chag-o-power-drops'), true);
assert.equal(isProductPageUrl('https://touchstoneessentials.com/shop'), false);
assert.equal(isProductPageUrl('https://touchstoneessentials.com/shop/'), false);
assert.equal(isProductPageUrl('https://touchstoneessentials.com/shop/category/x'), false);
assert.equal(isProductPageUrl('https://touchstoneessentials.com/shop/collections/x'), false);
assert.equal(isProductPageUrl('https://touchstoneessentials.com/shop?s=x'), false);
assert.equal(isProductPageUrl('https://touchstoneessentials.com/shop/product/fulvic-minerals-plus?s=x'), false);
assert.equal(isProductPageUrl('https://touchstoneessentials.com/shop/page/2'), false);
assert.equal(isProductPageUrl('https://touchstoneessentials.com/shop/all'), false);
assert.equal(isProductPageUrl('https://touchstoneessentials.com/shop/vitamins'), false);
assert.equal(isProductPageUrl('https://touchstoneessentials.com/shop/cart'), false);
assert.equal(isProductPageUrl('https://touchstoneessentials.com/shop/account'), false);
assert.equal(isProductPageUrl('https://www.amazon.com/shop/product/fulvic-minerals-plus'), false);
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
    effectivePctOff: Math.round(((regular - sale) / regular) * 1000) / 10,
    offerType: 'percent',
    offerText: null,
    promoId: null,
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
assert.equal(pickBestOffer([offers[0], offers[1]])?.id, 'a2');
assert.equal(pickBestOffer([offers[0], { ...offers[0], id: 'cheap', salePrice: 6 }])?.id, 'cheap');
assert.equal(pickBestOffer([]), null);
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
assert.equal(categoryKey('Allergies'), categoryKey('Allergy'));
assert.equal(categoryKey('Immune Support'), categoryKey('Immune'));
assert.equal(parseCabinetKey('profile-1::kirkland-aller-fex').rawKey, 'kirkland-aller-fex');

const allerFex = product('aller-fex', 'Kirkland', 'avoid', {
  category: 'Allergies',
  actives: ['Fexofenadine'],
  form: 'tablet',
  audience: 'adult',
});
const loratadine = product('loratadine', 'Claritin', 'clean', {
  category: 'Allergy',
  actives: ['Loratadine'],
  form: 'tablet',
  audience: 'adult',
});
const sameActive = product('fexo-clean', 'Allegra', 'clean', {
  category: 'Allergies',
  actives: ['Fexofenadine'],
  form: 'tablet',
  audience: 'adult',
});
const otherForm = product('cetirizine', 'Zyrtec', 'clean', {
  category: 'Allergies',
  actives: ['Cetirizine'],
  form: 'liquid',
  audience: 'adult',
});
const vitamin = product('vitamin-d', 'Now', 'clean', {
  category: 'Vitamins',
  actives: ['Vitamin D'],
  form: 'softgel',
  audience: 'adult',
});
const kidsAllergy = product('kids-loratadine', 'Claritin', 'clean', {
  category: 'Allergies',
  actives: ['Loratadine'],
  form: 'gummy',
  audience: 'kids',
});
const allergyOffers = [
  offer('lor', 'loratadine', 8, 10),
  offer('fexo', 'fexo-clean', 9, 10),
  offer('cet', 'cetirizine', 5, 10),
  offer('vit', 'vitamin-d', 4, 10),
  offer('kid', 'kids-loratadine', 3, 10),
];
const emptySignals = {
  cabinetIds: new Set<string>(),
  brands: new Set<string>(),
  categories: new Set<string>(),
  queries: [],
  popularity: new Map<string, number>(),
};
const similarAllergy = rankCabinetDeals(
  [loratadine, sameActive, otherForm, vitamin, kidsAllergy],
  allergyOffers,
  [allerFex],
  emptySignals,
);
assert.equal(similarAllergy.onSale.length, 0);
assert.deepEqual(similarAllergy.similar.map((row) => row.product.id), ['fexo-clean', 'loratadine', 'cetirizine']);
assert.equal(similarAllergy.similar.some((row) => row.product.id === 'vitamin-d'), false);
assert.equal(similarAllergy.similar.some((row) => row.product.id === 'kids-loratadine'), false);

const ritual = product('r1', 'Ritual', 'clean');
const ritualTwo = product('r2', 'Ritual', 'clean');
const other = product('o1', 'Other', 'clean');
const bogo = offer('rb', 'r1', 20, 20);
bogo.offerType = 'bogo_free';
bogo.effectivePctOff = 50;
bogo.promoId = 'promo-1';
bogo.salePrice = null;
const bogoTwo = offer('rb2', 'r2', 20, 20);
bogoTwo.offerType = 'bogo_free';
bogoTwo.effectivePctOff = 50;
bogoTwo.promoId = 'promo-1';
bogoTwo.salePrice = null;
const plain = offer('ob', 'o1', 7, 10);
const promo: DealPromo = {
  id: 'promo-1',
  brand: 'Ritual',
  storeName: 'Target',
  offerType: 'bogo_50',
  offerText: 'Buy 1, get 1 50% off',
  promoUrl: null,
  lastCheckedAt: new Date().toISOString(),
  expiresAt: null,
  createdAt: new Date().toISOString(),
};
const top = rankTopDeals(
  [ritual, ritualTwo, other],
  [bogo, bogoTwo, plain],
  { cabinetIds: new Set(), brands: new Set(), categories: new Set(), queries: [], popularity: new Map() },
  [promo],
);
assert.equal(top[0]?.kind, 'brand');
assert.equal(top.filter((item) => item.kind === 'brand').length, 1);
if (top[0]?.kind === 'brand') assert.equal(top[0].products.length, 2);
assert.equal(top.filter((item) => item.kind === 'product' && item.deal.product.brand === 'Ritual').length, 0);
if (top[0]?.kind === 'brand') {
  assert.equal(top[0].products.length, 2);
  assert.equal(top[0].promo?.id, 'promo-1');
}

const herbA = product('hp1', 'Herb Pharm', 'clean', { category: 'Herbs', actives: ['Herbal extract'] });
const herbB = product('hp2', 'Herb Pharm', 'clean', { category: 'Herbs', actives: ['Herbal extract'] });
const solo = product('solo', 'Solo Brand', 'clean');
const offerA = offer('Herb Pharm (brand site)', 'hp1', 34.01, 56.98);
const offerB = offer('Amazon', 'hp2', 20, 50);
const offerSolo = offer('Amazon', 'solo', 5, 10);
const collapsed = rankTopDeals(
  [herbA, herbB, solo],
  [offerA, offerB, offerSolo],
  emptySignals,
);
assert.equal(collapsed[0]?.kind, 'brand');
if (collapsed[0]?.kind === 'brand') {
  assert.equal(collapsed[0].products.map((row) => row.product.id).join(','), 'hp2,hp1');
}
assert.equal(collapsed[1]?.kind, 'product');
if (collapsed[1]?.kind === 'product') assert.equal(collapsed[1].deal.product.id, 'solo');
if (collapsed[0]?.kind === 'brand') {
  assert.equal(brandStoreLine(['Herb Pharm (brand site)', 'Amazon']), 'Herb Pharm (brand site) · Amazon');
}
assert.equal(brandStoreLine(['Amazon']), 'Amazon');
assert.equal(brandStoreLine(['Amazon', 'CVS', 'Target']), '3 stores');
assert.equal(collapsedBrandForProduct(collapsed, 'hp1')?.kind, 'brand');
assert.equal(collapsedBrandForProduct(collapsed, 'solo'), null);

const mixedPromo = product('r3', 'Ritual', 'clean');
const mixedOffer = offer('Amazon', 'r3', 6, 10);
const mixed = rankTopDeals(
  [ritual, ritualTwo, mixedPromo],
  [bogo, bogoTwo, mixedOffer],
  emptySignals,
  [promo],
);
assert.equal(mixed.length, 1);
assert.equal(mixed[0]?.kind, 'brand');
if (mixed[0]?.kind === 'brand') {
  assert.equal(mixed[0].products.length, 3);
  assert.equal(mixed[0].products.some((row) => row.offer.promoId === 'promo-1'), true);
  assert.equal(mixed[0].products.some((row) => row.product.id === 'r3'), true);
}
console.log('deals-check ok');
