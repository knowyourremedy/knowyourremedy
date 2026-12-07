import type { RatingRecord } from '../lib/ratingRecord';
import { similarCleanOrUsable } from '../lib/scan/similarCatalog';

function row(partial: Pick<RatingRecord, 'id' | 'productName' | 'brand' | 'category' | 'verdict' | 'form'> & Partial<RatingRecord>): RatingRecord {
  return {
    activeIngredients: [],
    inactiveIngredients: [],
    retailers: [],
    ...partial,
  };
}

const align = row({
  id: 'align-b264-yogurt-bites-21',
  productName: 'Align Kids Yogurt Fruit Bites',
  brand: 'Align',
  category: 'Digestive',
  verdict: 'caution',
  form: 'chew',
  activeIngredients: [{ name: 'Bacillus coagulans' }],
});
const soothe = row({
  id: 'natures-way-bronchial-soothe',
  productName: 'Bronchial Soothe Ivy Leaf Extract Syrup',
  brand: "Nature's Way",
  category: 'Cold & Flu',
  verdict: 'caution',
  form: 'syrup',
  activeIngredients: [{ name: 'Ivy leaf extract' }],
});
const otherSyrup = row({
  id: 'other-cough-syrup',
  productName: 'Bronchial Cough Syrup',
  brand: 'Example',
  category: 'Herbs',
  verdict: 'clean',
  form: 'liquid',
});
const tablet = row({
  id: 'bronchial-tablet',
  productName: 'Bronchial Relief Tablets',
  brand: 'Example',
  category: 'Cold & Flu',
  verdict: 'clean',
  form: 'tablet',
});

const matches = similarCleanOrUsable(
  [align, tablet, soothe, otherSyrup],
  {
    productName: 'Bronchial Wellness Syrup',
    category: 'Herbs',
    form: 'syrup',
    actives: ['ivy leaf'],
  },
);
const ids = matches.map((record) => record.id);
if (ids.includes(align.id)) throw new Error('fruit matched Align Kids Yogurt Fruit Bites');
if (ids.includes(tablet.id)) throw new Error('a tablet matched a syrup');
if (ids[0] !== soothe.id) throw new Error(`bronchial syrup rank ${ids.join('|')}`);
if (!ids.includes(otherSyrup.id)) throw new Error('a cough syrup in Herbs was dropped');

const noForm = similarCleanOrUsable([soothe], {
  productName: 'Bronchial Wellness Syrup',
  category: 'Herbs',
  actives: ['ivy leaf'],
});
if (noForm.length !== 0) throw new Error('a missing form still listed alternatives');

console.log('similar catalog checks ok');
