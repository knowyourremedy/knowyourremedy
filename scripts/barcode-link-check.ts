/**
 * Barcode link rules. Does not connect to production.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gtinCheckDigitOk, labelFromStoredRead, planBarcodeLink, type BarcodeLinkRow } from '../lib/scan/barcodeLink';

function row(partial: Partial<BarcodeLinkRow> & Pick<BarcodeLinkRow, 'id' | 'productName'>): BarcodeLinkRow {
  return {
    brand: 'Colace',
    barcode: '',
    activeIngredients: [{ name: 'Docusate sodium', strength: '100 mg' }],
    inactiveIngredients: [{ name: 'Gelatin' }, { name: 'Glycerin' }],
    ...partial,
  };
}

const label = {
  brand: 'Colace',
  productName: 'Colace Regular Strength Stool Softener',
  count: '60',
  actives: ['Docusate sodium 100 mg'],
  inactives: ['Gelatin', 'Glycerin'],
};

const code = '036000291452';
assert.equal(gtinCheckDigitOk(code), true);
assert.equal(gtinCheckDigitOk('036000291453'), false);

const exact = planBarcodeLink(code, { ...label, count: '60', productName: 'Colace Regular Strength Stool Softener 60 capsules' }, [
  row({ id: 'colace-60', productName: 'Colace Regular Strength Stool Softener 60 capsules' }),
]);
assert.equal(exact.action, 'auto');
if (exact.action === 'auto') assert.equal(exact.row.id, 'colace-60');

const countMismatch = planBarcodeLink(code, { ...label, productName: 'Colace Regular Strength Stool Softener 60 capsules' }, [
  row({ id: 'colace-120', productName: 'Colace Regular Strength Stool Softener 120 capsules' }),
]);
assert.equal(countMismatch.action, 'propose');
if (countMismatch.action === 'propose') {
  assert.match(countMismatch.reason, /Count differs: label 60, row 120/);
  assert.equal(countMismatch.candidates[0].fields.sizeCount, false);
  assert.equal(countMismatch.candidates[0].fields.actives, true);
}

const duplicate = planBarcodeLink(code, { ...label, productName: 'Colace Regular Strength Stool Softener 60 capsules' }, [
  row({ id: 'colace-60', productName: 'Colace Regular Strength Stool Softener 60 capsules' }),
  row({ id: 'other', productName: 'Other', brand: 'Other', barcode: `0${code}`, activeIngredients: [], inactiveIngredients: [] }),
]);
assert.equal(duplicate.action, 'skip');

const filled = planBarcodeLink(code, { ...label, productName: 'Colace Regular Strength Stool Softener 60 capsules' }, [
  row({ id: 'colace-60', productName: 'Colace Regular Strength Stool Softener 60 capsules', barcode: '012345678905' }),
]);
assert.equal(filled.action, 'skip');

const asin = planBarcodeLink('X001234567', label, [
  row({ id: 'colace-60', productName: 'Colace Regular Strength Stool Softener 60 capsules' }),
]);
assert.equal(asin.action, 'skip');

const advil = {
  brand: 'Advil',
  productName: 'Advil Liqui-Gels 40',
  count: '40',
  form: 'liquid gel',
  actives: ['Ibuprofen 200 mg'],
  inactives: ['Gelatin'],
};
const advilRow = row({
  id: 'advil-40',
  brand: 'Advil',
  productName: 'Advil Liqui-Gels 40',
  form: 'liquid gel',
  activeIngredients: [{ name: 'Ibuprofen', strength: '200 mg' }],
  inactiveIngredients: [{ name: 'Gelatin' }],
});
assert.equal(planBarcodeLink(code, advil, [advilRow]).action, 'auto');
for (const name of ['Advil PM Liqui-Gels 40', "Children's Advil Liqui-Gels 40", 'Advil Dye-Free Liqui-Gels 40', 'Advil Extra Strength Liqui-Gels 40', 'Advil Sinus Liqui-Gels 40', 'Advil Night Liqui-Gels 40', 'Advil Rapid Liqui-Gels 40']) {
  const shifted = planBarcodeLink(code, { ...advil, productName: name }, [advilRow]);
  assert.equal(shifted.action, 'propose', name);
}
const volume = planBarcodeLink(code, { ...advil, productName: 'Advil Liqui-Gels', count: '8 fl oz' }, [
  { ...advilRow, productName: 'Advil Liqui-Gels 236 mL' },
]);
assert.equal(volume.action, 'auto');
const unreadSize = planBarcodeLink(code, { ...advil, productName: 'Advil Liqui-Gels', count: '' }, [advilRow]);
assert.equal(unreadSize.action, 'propose');

const stored = labelFromStoredRead({
  scanned_code: code,
  brand: 'Colace',
  product_name: 'Colace Regular Strength Stool Softener 60 capsules',
  count_text: '60',
  form: 'capsule',
  actives: ['Docusate sodium 100 mg'],
  inactives: ['Gelatin', 'Glycerin'],
});
const fromStored = planBarcodeLink('999999999999', stored.label, [
  row({ id: 'colace-60', productName: 'Colace Regular Strength Stool Softener 60 capsules' }),
]);
assert.equal(stored.code, code);
assert.notEqual(fromStored.action, 'auto');
assert.equal(planBarcodeLink(stored.code, stored.label, [
  row({ id: 'colace-60', productName: 'Colace Regular Strength Stool Softener 60 capsules' }),
]).action, 'auto');

const sql = readFileSync('supabase/migrations/20261217013000_barcode_link_proposals.sql', 'utf8');
assert.match(sql, /set barcode = code/);
assert.match(sql, /barcode is null or btrim\(barcode\) = ''/);
assert.match(sql, /not exists/);
assert.match(sql, /insert into public\.barcode_link_log/);
assert.match(sql, /enable row level security/);
assert.match(sql, /revoke all on public\.barcode_link_proposals from public, anon, authenticated/);
assert.match(sql, /revoke all on public\.barcode_link_log from public, anon, authenticated/);
assert.match(sql, /grant all on public\.barcode_link_proposals to service_role/);
assert.match(sql, /grant all on public\.barcode_link_log to service_role/);
assert.match(sql, /barcode_link_proposals_status_idx/);
assert.match(sql, /code !~\s*'\^\[0-9\]\+\$'/);
assert.match(sql, /char_length\(code\) not in \(8, 12, 13, 14\)/);
assert.match(sql, /missing_photos jsonb/);
assert.match(sql, /create table if not exists public\.barcode_link_reads/);
assert.match(sql, /revoke all on public\.barcode_link_reads from public, anon, authenticated/);
assert.doesNotMatch(sql, /create policy/i);
assert.doesNotMatch(sql, /set verdict/i);
assert.doesNotMatch(sql, /grant .* to anon/i);
assert.doesNotMatch(sql, /grant .* to authenticated/i);

const evaluate = readFileSync('app/api/barcode-link/route.ts', 'utf8');
const master = readFileSync('app/api/master/barcode-links/route.ts', 'utf8');
const photos = readFileSync('app/api/master/barcode-links/photos/route.ts', 'utf8');
assert.match(evaluate, /bearerUser\(request\)/);
assert.match(evaluate, /link_source: 'auto'/);
assert.match(evaluate, /labelFromStoredRead\(read\)/);
assert.match(evaluate, /\.eq\('user_id', user\.id\)/);
assert.match(evaluate, /\.range\(from, to\)/);
assert.doesNotMatch(evaluate, /\.limit\(/);
assert.doesNotMatch(evaluate, /form\.get\('(?:brand|productName|count|actives|inactives|code|title)'\)/);
assert.doesNotMatch(evaluate, /requireMaster/);
assert.doesNotMatch(master, /allowed\.length === 1/);
assert.match(master, /requireMaster\(request\)/);
assert.match(photos, /requireMaster\(request\)/);
assert.match(photos, /createSignedUrl/);
assert.match(master, /link_source: 'master_approved'/);

console.log('barcode link check ok');
