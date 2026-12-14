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

console.log('use-label-check ok');
