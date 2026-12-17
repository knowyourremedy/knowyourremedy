import {
  catalogFrontObjectPath,
  catalogFrontProductImage,
  catalogFrontPublicUrl,
  publishedRatingInsert,
} from '../lib/scan/catalogFrontPhoto';
import { gradeInactiveLines } from '../lib/scan/gradeRules';
import { INSTANT_GRADE_PHOTO_ERROR, instantGradePhotosReady } from '../lib/scan/instantGradePhotos';
import { reviewGate, type ReviewGateInput } from '../lib/scan/reviewGate';
import {
  TALLY_FRONT_CAP,
  mergeTallyPayload,
  tallyDedupeKey,
  tallyFrontStoragePath,
  tallyPayloadFromCapture,
  tallyStatusAfterPublish,
  tallyToPublishRequest,
} from '../lib/scan/tallyPayload';

const rich = tallyPayloadFromCapture({
  brandName: 'Lidl',
  productName: 'Lidl Kids Gummy Vitamins',
  barcode: '0850042367926',
  dosageForm: 'gummy',
  packCount: '60',
  strength: 'Kids multi',
  facts: ['Vitamin C 20 mg', 'Vitamin D 10 mcg'],
  inactiveIngredients: [
    'Glucose syrup',
    'Sucrose',
    'Glucose',
    'Pectin',
    'Citric acid',
    'Sodium citrate',
    'Natural cherry flavor',
    'Natural strawberry flavor',
    'Natural orange flavor',
    'Vegetable oil (with carnauba wax)',
    'Purple carrot juice concentrate (color)',
    'Beta-carotene (color)',
  ],
  suggestedCategory: 'Vitamins',
  verdict: 'avoid',
  blocked: [],
  front: 'data:image/jpeg;base64,abc',
  capturedAt: '2026-12-03T00:00:00.000Z',
});
const empty = tallyPayloadFromCapture({ capturedAt: '2026-12-03T01:00:00.000Z' });
const kept = mergeTallyPayload(rich, empty);
if (kept.inactiveIngredients.length !== rich.inactiveIngredients.length || kept.productName !== rich.productName) {
  throw new Error('empty scan wiped a richer payload');
}
const huge = tallyPayloadFromCapture({
  brandName: 'Lidl',
  productName: 'Lidl Kids Gummy Vitamins',
  front: `data:image/jpeg;base64,${'a'.repeat(TALLY_FRONT_CAP)}`,
});
if (huge.front !== null) throw new Error('front over 80KB was stored');
const omega = tallyPayloadFromCapture({
  brandName: 'Omega XL',
  productName: 'Omega XL',
  barcode: '859454003046',
  dosageForm: 'soft gels',
  packCount: '60',
  facts: ['PCSO-524 300 mg'],
  inactiveIngredients: ['Gelatin', 'Glycerin'],
  suggestedCategory: 'Vitamins',
  verdict: 'caution',
});
const published = tallyToPublishRequest(omega, {});
if (published.brand !== 'Omega XL' || published.form !== 'soft gels' || !published.actives.includes('PCSO-524')) {
  throw new Error(`omega publish ${JSON.stringify(published)}`);
}
const lidlPublish = tallyToPublishRequest(rich, {});
if (!lidlPublish.inactiveLines.includes('Vegetable oil') || !lidlPublish.inactiveLines.includes('carnauba wax')) {
  throw new Error(`lidl publish lines ${lidlPublish.inactiveLines}`);
}
if (lidlPublish.inactiveLines.includes('Vegetable oil (with carnauba wax)')) {
  throw new Error('compound line was sent as one token');
}
if (tallyStatusAfterPublish('published') !== 'added') throw new Error('published did not move to added');
if (tallyStatusAfterPublish('inbox') !== null) throw new Error('inbox was marked added');
const fallback = tallyToPublishRequest(null, { brandName: 'Store', productName: 'Old scan', barcode: '012345678905' });
if (fallback.brand !== 'Store' || fallback.productName !== 'Old scan' || fallback.upc !== '012345678905') {
  throw new Error('missing payload did not use the tally row');
}
const olderRow = tallyToPublishRequest(null, {
  brand_name: 'Lidl',
  product_name: 'Kids Gummy Vitamins',
  barcode: '0850042367926',
});
if (olderRow.brand !== 'Lidl' || olderRow.productName !== 'Kids Gummy Vitamins' || olderRow.upc !== '0850042367926') {
  throw new Error(`older tally row did not prefill ${JSON.stringify(olderRow)}`);
}
const blankPayload = tallyToPublishRequest(
  tallyPayloadFromCapture({ barcode: '0850042367926', brandName: '', productName: '   ' }),
  { brand_name: 'Lidl', product_name: 'Kids Gummy Vitamins', barcode: '0850042367926' },
);
if (blankPayload.brand !== 'Lidl' || blankPayload.productName !== 'Kids Gummy Vitamins' || blankPayload.upc !== '0850042367926') {
  throw new Error(`empty payload names did not use the tally row ${JSON.stringify(blankPayload)}`);
}

function publishReady(lines: string[], extra: Partial<ReviewGateInput> = {}) {
  return reviewGate({
    upc: '041100580986',
    brand: 'Lidl',
    productName: 'Kids Gummy Vitamins',
    category: 'Vitamins',
    form: 'gummy',
    packCount: '60',
    inactiveLines: lines,
    frontBytes: 0,
    factsBytes: 0,
    frontType: '',
    factsType: '',
    photosRequired: false,
    verifiedConflict: false,
    ...extra,
  });
}

function flagKey(flags: { name: string; riskLevel: string }[]): string {
  return flags.map((flag) => `${flag.name}:${flag.riskLevel}`).join('|');
}

const commaLines = ['Gelatin, Glycerin, Purified water'];
const commaGrade = gradeInactiveLines(commaLines);
const commaGate = publishReady(commaLines);
if (!commaGrade.graded || commaGrade.verdict !== 'clean' || commaGrade.flags.length !== 3) {
  throw new Error(`comma preview ${commaGrade.verdict} ${flagKey(commaGrade.flags)}`);
}
if (!commaGate.pass || flagKey(commaGate.inactiveIngredients) !== flagKey(commaGrade.flags)) {
  throw new Error(`comma gate ${commaGate.reasons.join('; ')} ${flagKey(commaGate.inactiveIngredients)}`);
}
if (!commaGate.inactiveIngredients.every((flag) => flag.riskLevel === 'cleared')) {
  throw new Error('comma line was not three cleared locks');
}

const lidlLines = [
  'Sucrose',
  'Pectin',
  'Vegetable oil (with carnauba wax)',
  'Purple carrot juice concentrate (color)',
  'Beta-carotene (color)',
];
const lidlGrade = gradeInactiveLines(lidlLines);
const lidlGate = publishReady(lidlLines);
if (!lidlGrade.graded || lidlGrade.verdict !== 'avoid') {
  throw new Error(`lidl preview ${lidlGrade.verdict} ${lidlGrade.unknown.join('|')}`);
}
if (!lidlGate.pass || flagKey(lidlGate.inactiveIngredients) !== flagKey(lidlGrade.flags)) {
  throw new Error(`lidl gate ${lidlGate.reasons.join('; ')} ${flagKey(lidlGate.inactiveIngredients)}`);
}
if (!lidlGate.inactiveIngredients.some((flag) => flag.name === 'Vegetable oil' && flag.riskLevel === 'high')) {
  throw new Error('lidl gate dropped vegetable oil');
}
if (!lidlGate.inactiveIngredients.some((flag) => flag.name === 'carnauba wax' && flag.riskLevel === 'cleared')) {
  throw new Error('lidl gate dropped carnauba wax');
}

const unknownGate = publishReady(['Gelatin, mysterywax999']);
if (unknownGate.pass || unknownGate.inactiveIngredients.length > 0) {
  throw new Error('unknown ingredient was published');
}
if (!unknownGate.reasons.some((reason) => reason.includes('mysterywax999'))) {
  throw new Error(`unknown reason missing ${unknownGate.reasons.join('; ')}`);
}
const glazeGate = publishReady(['Vegetable oil (with mysterywax999)']);
if (glazeGate.pass) throw new Error('unknown glaze piece was published');
const conflictGate = publishReady(['Gelatin'], { verifiedConflict: true });
if (conflictGate.pass) throw new Error('verified barcode conflict was published');
const missingBrand = publishReady(['Gelatin'], { brand: ' ' });
if (missingBrand.pass) throw new Error('missing brand was published');

const lidlKey = tallyDedupeKey('', 'Lidl', 'Kids Gummy Vitamins');
const omegaKey = tallyDedupeKey('', 'OMEGA XL', 'JOINT & MUSCLE SUPPORT');
const blankKey = tallyDedupeKey('', '', '');
if (!lidlKey || !omegaKey || lidlKey === omegaKey) throw new Error(`screenshot keys ${lidlKey} ${omegaKey}`);
if (tallyDedupeKey('', ' lidl ', 'Kids Gummy Vitamins') !== lidlKey) throw new Error('name dedupe was not stable');
if (blankKey !== null) throw new Error('blank screenshot names collapsed to one key');
if (tallyDedupeKey('0850042367926', 'Lidl', 'Kids') !== 'upc:0850042367926') throw new Error('barcode key changed');
const shot = tallyPayloadFromCapture({ brandName: 'Lidl', productName: 'Kids', source: 'screenshot' });
if (shot.source !== 'screenshot') throw new Error('screenshot source was dropped');
const photo = new File([Uint8Array.from([9])], 'panel.jpg', { type: 'image/jpeg' });
if (!instantGradePhotosReady(photo, photo, photo)) throw new Error('all three photos were refused');
if (instantGradePhotosReady(photo, photo, new File([], 'blank.jpg'))) throw new Error('facts was optional');
if (INSTANT_GRADE_PHOTO_ERROR !== 'Add all 3 photos') throw new Error('400 copy changed');
const olderFront = tallyPayloadFromCapture({
  brandName: 'Lidl',
  productName: 'Kids',
  front: 'data:image/jpeg;base64,abc',
  frontPhotoPath: 'user/older/front',
});
const latestFront = mergeTallyPayload(olderFront, tallyPayloadFromCapture({
  brandName: 'Lidl',
  productName: 'Kids',
  front: 'data:image/jpeg;base64,abc',
  frontPhotoPath: 'user/latest/front',
}));
if (latestFront.frontPhotoPath !== 'user/latest/front' || latestFront.front !== olderFront.front) {
  throw new Error('latest full front did not replace the stored path');
}
const keptFront = mergeTallyPayload(olderFront, tallyPayloadFromCapture({ brandName: 'Lidl', productName: 'Kids' }));
if (keptFront.frontPhotoPath !== 'user/older/front' || keptFront.front !== olderFront.front) {
  throw new Error('a scan without a full photo dropped the stored front');
}
if (tallyFrontStoragePath('../secret') !== null || tallyFrontStoragePath('/abs/front') !== null) {
  throw new Error('unsafe front path was accepted');
}
if (tallyPayloadFromCapture({ frontPhotoPath: 'user/ok/front' }).frontPhotoPath !== 'user/ok/front') {
  throw new Error('full front path was dropped');
}

const bComplexId = 'photo-766298018218';
const publicFront = catalogFrontPublicUrl('https://example.supabase.co/', bComplexId);
const frontImage = publicFront ? catalogFrontProductImage(publicFront) : null;
if (catalogFrontObjectPath(bComplexId) !== 'photo-766298018218/front') throw new Error('catalog front path');
if (publicFront !== 'https://example.supabase.co/storage/v1/object/public/product-photos/photo-766298018218/front') {
  throw new Error(`catalog front url ${publicFront}`);
}
if (!frontImage || frontImage.source !== 'catalog' || frontImage.verifiedSku !== true) {
  throw new Error('catalog front would stay on the letter tile');
}
const alevePath = catalogFrontObjectPath('aleve-liquid-gels');
if (!alevePath || !/^shopper\/aleve-liquid-gels-[0-9a-f]{8}\/front$/.test(alevePath)) {
  throw new Error(`existing catalog id did not get a shopper front path: ${alevePath}`);
}
for (const id of ['photo-123', '../secret', 'photo-766298018218/front', 'Aleve', 'aleve/liquid']) {
  const path = catalogFrontObjectPath(id);
  const slug = path?.slice('shopper/'.length, -'/front'.length) ?? '';
  if (!path?.startsWith('shopper/') || slug.includes('.') || slug.includes('/') || slug !== slug.toLowerCase()) {
    throw new Error(`unsafe id got a public path: ${id} ${path}`);
  }
}
const inserted = publishedRatingInsert({
  id: bComplexId,
  productName: 'B-Complex Plus',
  brand: 'Example',
  category: 'Vitamins',
  barcode: '766298018218',
  form: 'capsule',
  recordStatus: 'provisional-pending-review',
  activeIngredients: [],
  inactiveIngredients: [],
  verdict: 'clean',
  honestNote: null,
  retailers: [],
  sourcesGeneral: ['Photo submission. This grade is from these photos and is pending verification.'],
  productImage: frontImage ?? undefined,
});
if (inserted.productImage?.url !== publicFront || 'userPhotos' in inserted) {
  throw new Error('new row did not keep only the public front');
}
if (inserted.recordStatus !== 'provisional-pending-review') throw new Error('publish status changed');

console.log('master tally publish checks ok');
