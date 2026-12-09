import type { RatingRecord } from '../lib/ratingRecord';
import { fallbackProductAlternatives } from '../lib/scan-preview/previewClient';
import { instantGradeRecord } from '../lib/scan/instantGradeRecord';
import { chainCount, orderShownAlternatives } from '../lib/retailChainCoverage';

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
  row({ id: 'afrin-b171-saline-daily-care-45', brand: 'Afrin', verdict: 'clean', audience: 'adult' }),
  row({ id: 'beekeepers-nasal-spray', brand: "Beekeeper's Naturals", verdict: 'clean', audience: 'adult' }),
  row({ id: 'boiron-allergycalm-meltaways', brand: 'Boiron', verdict: 'clean', form: 'meltaway tablet', audience: 'kids' }),
  row({ id: 'boiron-allergycalm-pellets', brand: 'Boiron', verdict: 'clean', form: 'pellets', audience: 'kids' }),
  row({ id: 'boiron-ambrosiaartemisiaefolia-pellets', brand: 'Boiron', verdict: 'clean', form: 'pellets', audience: 'adult' }),
  row({ id: 'boiron-arundomauritanica-pellets', brand: 'Boiron', verdict: 'clean', form: 'pellets', audience: 'adult' }),
  row({ id: 'claritin-allergy-tablets-plain', brand: 'Claritin', verdict: 'clean', audience: 'adult' }),
  row({ id: 'genexa-kids-allergy-dph-liquid', brand: 'Genexa', verdict: 'clean', audience: 'kids' }),
  row({ id: 'hylands-seasonal-allergy-relief', brand: "Hyland's", verdict: 'clean', audience: 'adult' }),
  row({ id: 'kirkland-allerclear-loratadine-plain', brand: 'Kirkland Signature', verdict: 'clean', minAge: 6, audience: 'adult' }),
  row({ id: 'kirkland-allergy-later', brand: 'Kirkland Signature', verdict: 'clean', audience: 'adult' }),
  row({ id: 'neilmed-sinus-rinse', brand: 'NeilMed', verdict: 'clean', audience: 'adult' }),
  row({ id: 'photo-096619987764', brand: 'Kirkland Signature', verdict: 'avoid', form: 'Tablets' }),
];

const catalogProduct = allergyCatalog.find((item) => item.id === 'photo-096619987764');
if (!catalogProduct) throw new Error('Aller-Fex catalog row missing');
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
if (scan.audience) throw new Error('instant-grade record carried an audience');

function picksOf(record: RatingRecord, cleanOnly: boolean) {
  return fallbackProductAlternatives(record, allergyCatalog, new Set(), 5, cleanOnly);
}

const expectedIds = [
  'kirkland-allerclear-loratadine-plain',
  'beekeepers-nasal-spray',
  'boiron-ambrosiaartemisiaefolia-pellets',
  'claritin-allergy-tablets-plain',
  'hylands-seasonal-allergy-relief',
];
const expected = ['Kirkland Signature', "Beekeeper's Naturals", 'Boiron', 'Claritin', "Hyland's"];
const catalogPicks = picksOf(catalogProduct, false);
const scanPicks = picksOf(scan, true);
const catalogIds = catalogPicks.map((item) => item.record.id);
const scanIds = scanPicks.map((item) => item.record.id);
if (catalogIds.join('|') !== expectedIds.join('|')) throw new Error(`catalog ids ${catalogIds.join(', ')}`);
if (scanIds.join('|') !== expectedIds.join('|')) throw new Error(`scan ids ${scanIds.join(', ')}`);
if (catalogPicks.some((item) => item.record.audience === 'kids')) throw new Error('unmarked scan included a kids row');
const adultScan = fallbackProductAlternatives(
  { ...catalogProduct, audience: 'adult' },
  allergyCatalog,
  new Set(),
  5,
  false,
).map((item) => item.record.id);
if (adultScan.join('|') !== expectedIds.join('|')) throw new Error(`adult scan ${adultScan.join(', ')}`);
if (!catalogPicks[0]?.pinFirst) throw new Error('same-brand pick was not pinned');
if (catalogPicks.slice(1).some((item) => item.pinFirst)) throw new Error('more than one pick was pinned');

const shown = orderShownAlternatives(catalogPicks);
if (shown[0]?.record.id !== 'kirkland-allerclear-loratadine-plain') {
  throw new Error(`coverage sort moved the same-brand pick to ${shown.map((item) => item.record.id).join(', ')}`);
}
if (chainCount('Kirkland Signature') >= chainCount("Beekeeper's Naturals")) {
  throw new Error('the pin is not what keeps Kirkland first');
}

const plainAvoid = row({ id: 'plain-avoid', brand: 'Plain', verdict: 'avoid' });
const unchanged = fallbackProductAlternatives(plainAvoid, allergyCatalog, new Set(), 5, false)
  .map((item) => item.record.brand);
const unchangedExpected = ["Beekeeper's Naturals", 'Boiron', 'Claritin', "Hyland's", 'NeilMed'];
if (unchanged.join('|') !== unchangedExpected.join('|')) throw new Error(`no same-brand ${unchanged.join(', ')}`);

const retired = fallbackProductAlternatives(
  row({ id: 'retired-label', brand: 'KIRKLAND Signature', verdict: 'avoid' }),
  allergyCatalog,
  new Set(),
  1,
  true,
);
if (retired[0]?.record.id !== 'kirkland-allerclear-loratadine-plain') {
  throw new Error(`retired label missed ${retired[0]?.record.id}`);
}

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

const sameAge: RatingRecord[] = [
  row({ id: 'kid-source', brand: 'KidBrand', verdict: 'avoid', category: 'Kids', minAge: 6 }),
  row({ id: 'kid-older', brand: 'KidBrand', verdict: 'clean', category: 'Kids', minAge: 12 }),
  row({ id: 'kid-fit', brand: 'KidBrand', verdict: 'clean', category: 'Kids', minAge: 4 }),
  row({ id: 'kid-other-older', brand: 'OtherBrand', verdict: 'clean', category: 'Kids', minAge: 12 }),
  row({ id: 'kid-other', brand: 'OtherBrand', verdict: 'clean', category: 'Kids', minAge: 2 }),
];
const kidPicks = fallbackProductAlternatives(sameAge[0], sameAge, new Set(), 5, false);
if (kidPicks.some((item) => item.record.id === 'kid-older' || item.record.id === 'kid-other-older')) {
  throw new Error('same-brand pin offered a higher minAge');
}
if (kidPicks[0]?.record.id !== 'kid-fit') throw new Error(`same-brand age pin ${kidPicks[0]?.record.id}`);
if (!kidPicks.some((item) => item.record.id === 'kid-other')) throw new Error('younger other brand was dropped');

const several: RatingRecord[] = [
  row({ id: 'alpha-source', brand: 'Alpha', verdict: 'avoid', category: 'Shelf' }),
  row({ id: 'alpha-1', brand: 'Alpha', verdict: 'clean', category: 'Shelf' }),
  row({ id: 'alpha-2', brand: 'Alpha', verdict: 'clean', category: 'Shelf' }),
  row({ id: 'alpha-3', brand: 'Alpha', verdict: 'clean', category: 'Shelf' }),
  row({ id: 'beta-1', brand: 'Beta', verdict: 'clean', category: 'Shelf' }),
  row({ id: 'gamma-1', brand: 'Gamma', verdict: 'clean', category: 'Shelf' }),
];
const filled = fallbackProductAlternatives(several[0], several, new Set(), 5, false).map((item) => item.record.id);
if (filled.join('|') !== 'alpha-1|beta-1|gamma-1|alpha-2|alpha-3') {
  throw new Error(`same-brand fill ${filled.join(', ')}`);
}

const audienceShelf: RatingRecord[] = [
  row({ id: 'aud-adult-scan', brand: 'Kirkland Signature', verdict: 'avoid', category: 'Aud', audience: 'adult' }),
  row({ id: 'aud-plain-scan', brand: 'Kirkland Signature', verdict: 'avoid', category: 'Aud' }),
  row({ id: 'aud-kids-scan', brand: 'Kirkland Signature', verdict: 'avoid', category: 'Aud', audience: 'kids' }),
  row({ id: 'aud-teen-scan', brand: 'KidBrand', verdict: 'avoid', category: 'Aud', audience: 'kids', minAge: 12 }),
  row({ id: 'aud-kirkland-adult', brand: 'Kirkland Signature', verdict: 'clean', category: 'Aud', audience: 'adult' }),
  row({ id: 'aud-kirkland-kids', brand: 'Kirkland Signature', verdict: 'clean', category: 'Aud', audience: 'kids' }),
  row({ id: 'aud-wide-adult', brand: "Beekeeper's Naturals", verdict: 'clean', category: 'Aud', audience: 'adult' }),
  row({ id: 'aud-adult-low-age', brand: 'AdultLowAge', verdict: 'clean', category: 'Aud', audience: 'adult', minAge: 2 }),
  row({ id: 'aud-teen-clean', brand: 'TeenBrand', verdict: 'clean', category: 'Aud', audience: 'kids', minAge: 12 }),
  row({ id: 'aud-older-kids', brand: 'OlderKids', verdict: 'clean', category: 'Aud', audience: 'kids', minAge: 18 }),
  row({ id: 'aud-kids-clean', brand: 'OtherKids', verdict: 'clean', category: 'Aud', audience: 'kids', minAge: 2 }),
  row({ id: 'aud-kids-usable', brand: 'KidsUsable', verdict: 'caution', category: 'Aud', audience: 'kids' }),
  row({ id: 'aud-adult-usable', brand: 'AdultUsable', verdict: 'caution', category: 'Aud', audience: 'adult' }),
];
function audienceIds(id: string, cleanOnly = false): string[] {
  const scanned = audienceShelf.find((item) => item.id === id);
  if (!scanned) throw new Error(`missing ${id}`);
  return fallbackProductAlternatives(scanned, audienceShelf, new Set(), 5, cleanOnly).map((item) => item.record.id);
}
const adultIds = audienceIds('aud-adult-scan');
const plainIds = audienceIds('aud-plain-scan');
if (adultIds.join('|') !== 'aud-kirkland-adult|aud-wide-adult|aud-adult-low-age|aud-adult-usable') {
  throw new Error(`adult audience ${adultIds.join(', ')}`);
}
if (plainIds.join('|') !== adultIds.join('|')) throw new Error(`unmarked audience ${plainIds.join(', ')}`);
if (adultIds.some((id) => id.includes('kids') || id.includes('teen'))) throw new Error('adult list included kids');
const kidsIds = audienceIds('aud-kids-scan');
if (kidsIds[0] !== 'aud-kirkland-kids') throw new Error(`kids pin ${kidsIds.join(', ')}`);
if (kidsIds.some((id) => id === 'aud-kirkland-adult' || id === 'aud-wide-adult' || id === 'aud-adult-low-age' || id === 'aud-adult-usable')) {
  throw new Error(`kids list left the kids shelf ${kidsIds.join(', ')}`);
}
if (!kidsIds.includes('aud-teen-clean') || !kidsIds.includes('aud-kids-clean') || !kidsIds.includes('aud-kids-usable')) {
  throw new Error(`kids short list ${kidsIds.join(', ')}`);
}
const teenIds = audienceIds('aud-teen-scan');
if (!teenIds.includes('aud-teen-clean') || !teenIds.includes('aud-kirkland-kids') || !teenIds.includes('aud-kids-clean')) {
  throw new Error(`teen scan ${teenIds.join(', ')}`);
}
if (teenIds.includes('aud-older-kids')) throw new Error('teen scan ignored minAge');
if (teenIds.some((id) => id.startsWith('aud-adult') || id === 'aud-wide-adult' || id === 'aud-kirkland-adult')) {
  throw new Error(`teen scan included an adult row ${teenIds.join(', ')}`);
}
const kidsCleanOnly = audienceIds('aud-kids-scan', true);
if (kidsCleanOnly.includes('aud-kids-usable') || kidsCleanOnly.includes('aud-adult-usable')) {
  throw new Error(`kids clean-only included usable ${kidsCleanOnly.join(', ')}`);
}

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
