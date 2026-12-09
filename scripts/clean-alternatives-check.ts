import type { RatingRecord } from '../lib/ratingRecord';
import { fallbackProductAlternatives } from '../lib/scan-preview/previewClient';
import { instantGradeRecord } from '../lib/scan/instantGradeRecord';
import { chainCount } from '../lib/retailChainCoverage';

function row(partial: Pick<RatingRecord, 'id' | 'brand' | 'verdict'> & Partial<RatingRecord>): RatingRecord {
  return {
    productName: partial.productName ?? partial.id,
    category: partial.category ?? 'Allergies',
    form: partial.form ?? 'tablet',
    activeIngredients: [],
    inactiveIngredients: [],
    retailers: [],
    ...partial,
  };
}

const allergyCatalog: RatingRecord[] = [
  row({ id: 'photo-096619987764', brand: 'Kirkland Signature', verdict: 'avoid', form: 'Tablets' }),
  row({ id: 'afrin-b171-saline-daily-care-45', brand: 'Afrin', verdict: 'clean' }),
  row({ id: 'beekeepers-nasal-spray', brand: "Beekeeper's Naturals", verdict: 'clean' }),
  row({ id: 'boiron-allergycalm-meltaways', brand: 'Boiron', verdict: 'clean', form: 'meltaway tablet' }),
  row({ id: 'boiron-allergycalm-pellets', brand: 'Boiron', verdict: 'clean', form: 'pellets' }),
  row({ id: 'boiron-ambrosiaartemisiaefolia-pellets', brand: 'Boiron', verdict: 'clean', form: 'pellets' }),
  row({ id: 'boiron-arundomauritanica-pellets', brand: 'Boiron', verdict: 'clean', form: 'pellets' }),
  row({ id: 'boiron-euphrasia-officinalis-pellets', brand: 'Boiron', verdict: 'clean', form: 'pellets' }),
  row({ id: 'claritin-24hr-tablets', brand: 'Claritin', verdict: 'clean' }),
  row({ id: 'genexa-allergy-care', brand: 'Genexa', verdict: 'clean' }),
  row({ id: 'goodsense-loratadine', brand: 'GoodSense', verdict: 'clean' }),
  row({ id: 'hylands-allergy', brand: "Hyland's", verdict: 'clean' }),
  row({ id: 'now-quercetin', brand: 'NOW', verdict: 'caution' }),
];

const catalogProduct = allergyCatalog[0];
const scan = instantGradeRecord({
  id: '096619987764-1796784285529',
  upc: '096619987764',
  verdict: 'avoid',
  front: 'data:image/jpeg;base64,aller-fex',
  title: 'KIRKLAND Signature ALLER-FEX 180 mg Tablets 180',
  identity: {
    productName: 'ALLER-FEX',
    category: 'Allergies',
    actives: ['Fexofenadine Hydrochloride 180 mg'],
    form: 'Tablets',
  },
  panel: [{ name: 'titanium dioxide', tier: 'high' }],
});
if (!scan) throw new Error('instant-grade scan did not build');

function brandsOf(record: RatingRecord, cleanOnly: boolean): string[] {
  return fallbackProductAlternatives(record, allergyCatalog, new Set(), 5, cleanOnly)
    .map((item) => item.record.brand);
}

const expected = ["Beekeeper's Naturals", 'Boiron', 'Claritin', 'Genexa', "Hyland's"];
const catalogBrands = brandsOf(catalogProduct, false);
const scanBrands = brandsOf(scan, true);
if (catalogBrands.join('|') !== expected.join('|')) throw new Error(`catalog brands ${catalogBrands.join(', ')}`);
if (scanBrands.join('|') !== expected.join('|')) throw new Error(`scan brands ${scanBrands.join(', ')}`);
if (new Set(catalogBrands).size !== 5) throw new Error('catalog list repeated a brand');

const few: RatingRecord[] = [
  row({ id: 'only-a-1', brand: 'OnlyA', verdict: 'clean', category: 'Tiny' }),
  row({ id: 'only-a-2', brand: 'OnlyA', verdict: 'clean', category: 'Tiny' }),
  row({ id: 'only-a-3', brand: 'OnlyA', verdict: 'clean', category: 'Tiny' }),
  row({ id: 'only-a-4', brand: 'OnlyA', verdict: 'clean', category: 'Tiny' }),
  row({ id: 'only-b-1', brand: 'OnlyB', verdict: 'clean', category: 'Tiny' }),
  row({ id: 'tiny-source', brand: 'Source', verdict: 'avoid', category: 'Tiny' }),
];
const repeated = fallbackProductAlternatives(few[5], few, new Set(), 5, false).map((item) => item.record.brand);
if (repeated.join('|') !== 'OnlyA|OnlyB|OnlyA|OnlyA|OnlyA') throw new Error(`repeat fill ${repeated.join(', ')}`);

const ages: RatingRecord[] = [
  row({ id: 'age-source', brand: 'Source', verdict: 'avoid', category: 'Ages', minAge: 6 }),
  row({ id: 'age-older', brand: 'OlderBrand', verdict: 'clean', category: 'Ages', minAge: 12 }),
  row({ id: 'age-younger', brand: 'YoungerBrand', verdict: 'clean', category: 'Ages', minAge: 2 }),
];
const ageBrands = fallbackProductAlternatives(ages[0], ages, new Set(), 5, false).map((item) => item.record.id);
if (ageBrands.includes('age-older')) throw new Error('higher minAge was offered');
if (!ageBrands.includes('age-younger')) throw new Error('younger alternative was dropped');

const shortClean: RatingRecord[] = [
  row({ id: 'mix-source', brand: 'Source', verdict: 'avoid', category: 'Mix' }),
  row({ id: 'mix-clean', brand: 'CleanBrand', verdict: 'clean', category: 'Mix' }),
  row({ id: 'mix-usable', brand: 'UsableBrand', verdict: 'caution', category: 'Mix' }),
];
const mixed = fallbackProductAlternatives(shortClean[0], shortClean, new Set(), 5, false).map((item) => item.record.verdict);
if (mixed.join('|') !== 'clean|caution') throw new Error(`usable fill ${mixed.join(', ')}`);
const cleanOnly = fallbackProductAlternatives(shortClean[0], shortClean, new Set(), 5, true).map((item) => item.record.verdict);
if (cleanOnly.join('|') !== 'clean') throw new Error(`clean-only included usable ${cleanOnly.join(', ')}`);

const plenty: RatingRecord[] = [
  row({ id: 'plenty-source', brand: 'Source', verdict: 'avoid', category: 'Plenty' }),
  ...['One', 'Two', 'Three', 'Four', 'Five'].map((brand) => row({
    id: `plenty-${brand.toLowerCase()}`,
    brand,
    verdict: 'clean' as const,
    category: 'Plenty',
  })),
  row({ id: 'plenty-usable', brand: 'UsableBrand', verdict: 'caution', category: 'Plenty' }),
];
const noUsable = fallbackProductAlternatives(plenty[0], plenty, new Set(), 5, false);
if (noUsable.some((item) => item.record.verdict === 'caution')) throw new Error('usable filled a full clean list');
if (new Set(noUsable.map((item) => item.record.brand)).size !== 5) throw new Error('full clean list was not five brands');

if (chainCount('Kirkland Signature') !== 1) throw new Error(`kirkland ${chainCount('Kirkland Signature')}`);
if (chainCount('Move Free') !== 1) throw new Error(`move free ${chainCount('Move Free')}`);
if (chainCount('Schiff') !== 1) throw new Error(`schiff ${chainCount('Schiff')}`);
if (chainCount('Tylenol') !== 6) throw new Error(`tylenol ${chainCount('Tylenol')}`);
if (chainCount('Mucinex') !== 6) throw new Error(`mucinex ${chainCount('Mucinex')}`);
if (chainCount('Align') !== 6) throw new Error(`align ${chainCount('Align')}`);
if (chainCount('Tums') !== 6) throw new Error(`tums ${chainCount('Tums')}`);
if (chainCount('Zyrtec') !== 6) throw new Error(`zyrtec ${chainCount('Zyrtec')}`);
if (chainCount('Boiron') !== 5) throw new Error(`boiron changed ${chainCount('Boiron')}`);
if (chainCount('Allegra') !== 4) throw new Error(`allegra changed ${chainCount('Allegra')}`);

console.log('clean alternatives checks ok');
console.log(expected.join(', '));
