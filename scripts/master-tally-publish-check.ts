import {
  TALLY_FRONT_CAP,
  mergeTallyPayload,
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

console.log('master tally publish checks ok');
