import type { ProductImage } from '../lib/ratingRecord';
import { brandThumbKey, canonicalBrandThumbnails, type BrandThumbRecord } from '../lib/scan-preview/brandThumbnail';

const logo: ProductImage = { url: '/scan-preview/afrin-mark.png', source: 'catalog', verifiedSku: false };
const bottle: ProductImage = { url: '/scan-preview/afrin-bottle.jpg', source: 'catalog', verifiedSku: true };
const photoA: ProductImage = { url: '/scan-preview/zzz-a.jpg', source: 'catalog', verifiedSku: true };
const photoB: ProductImage = { url: '/scan-preview/zzz-b.jpg', source: 'catalog', verifiedSku: true };

function row(id: string, brand: string, image?: ProductImage): BrandThumbRecord {
  return { id, brand, productImage: image };
}

const catalog: BrandThumbRecord[] = [
  row('afrin-cold', 'Afrin', logo),
  row('afrin-allergy', 'Afrin', bottle),
  row('zzz-b', 'Zzz', photoB),
  row('zzz-a', 'Zzz', photoA),
  row('plain-1', 'Plain'),
];

const thumbs = canonicalBrandThumbnails(catalog);
const afrin = thumbs.get(brandThumbKey('Afrin'))?.url;
const zzz = thumbs.get(brandThumbKey('Zzz'))?.url;
const plain = thumbs.get(brandThumbKey('Plain'));

if (afrin !== logo.url) throw new Error(`Afrin logo ${afrin}`);
if (zzz !== photoA.url) throw new Error(`Zzz fallback ${zzz}`);
if (plain) throw new Error('Plain should keep the monogram');

const allergiesOnly = canonicalBrandThumbnails(catalog.filter((item) => item.id !== 'afrin-cold'));
if (allergiesOnly.get(brandThumbKey('Afrin'))?.url === logo.url) {
  throw new Error('allergy-only subset should not invent a logo that is not in that subset');
}
const fullAgain = canonicalBrandThumbnails(catalog);
if (fullAgain.get(brandThumbKey('Afrin'))?.url !== afrin || fullAgain.get(brandThumbKey('Zzz'))?.url !== zzz) {
  throw new Error('thumbnail changed on a second pass');
}

console.log('brand thumb checks ok');
