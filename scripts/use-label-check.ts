import assert from 'node:assert/strict';
import { categoryKey, dealUseLabel } from '../lib/deals/useLabel';

assert.equal(categoryKey('Allergies'), categoryKey('Allergy'));
assert.equal(categoryKey('Immune Support'), categoryKey('Immune'));

assert.equal(dealUseLabel('Allergies', ['Quercetin']), 'Allergy & sinus support');
assert.equal(dealUseLabel('Allergy', []), 'Allergy & sinus support');
assert.equal(dealUseLabel('Allergies', []), 'Allergy & sinus support');
assert.equal(dealUseLabel('Vitamins', ['Biotin']), 'Hair, skin & nails support');
assert.equal(dealUseLabel('Herbs', ['Rhodiola']), null);
assert.equal(dealUseLabel('Vitamins', []), null);

assert.equal(dealUseLabel('Vitamins', ['Rose hips', 'Quercetin']), 'Allergy & sinus support');
assert.equal(dealUseLabel('Sleep', ['Vitamin C', 'Zinc']), 'Sleep support');
assert.equal(dealUseLabel('Digestive', ['Calcium carbonate']), 'Digestive support');
assert.equal(dealUseLabel('Digestive', ['Magnesium hydroxide']), 'Digestive support');
assert.equal(dealUseLabel('First Aid', ['Zinc oxide']), 'First aid');
assert.equal(dealUseLabel('Vitamins', ['Vitamin D3']), 'Bone & immune support');
assert.equal(dealUseLabel('Vitamins', ['Evening primrose oil']), "Women's health support");

assert.equal(dealUseLabel('Herbs', ['Herbal extract'], 'Valerian Root'), 'Traditionally used for sleep');
assert.equal(dealUseLabel('Herbs', ['Herbal extract'], 'Witch Hazel'), 'Traditional use: topical astringent (skin only)');
assert.equal(dealUseLabel('Herbs', ['Damiana'], 'Damiana (4 OZ.)'), 'Traditional herbal use');
assert.equal(dealUseLabel('Herbs', ['Herbal extract'], 'Rue'), null);
assert.equal(dealUseLabel('Herbs', ['Wild Geranium'], 'Wild Geranium'), null);
assert.equal(dealUseLabel('Sleep', ['Valerian'], 'Valerian'), 'Sleep support');
assert.equal(dealUseLabel('Herbs', ['Herbal extract'], 'Uva-Ursi (4 OZ.)'), null);

console.log('use-label-check ok');
