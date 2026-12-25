/**
 * Barcode link rules. Does not connect to production.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gtinCheckDigitOk, labelFromStoredRead, planBarcodeLink, titleCountBlocks, type BarcodeLinkRow } from '../lib/scan/barcodeLink';
import { titlePackCount } from '../lib/scan/catalogMatch';
import { postBarcodeLink } from '../app/api/barcode-link/route';

function withPrefix(brand: string, rows: BarcodeLinkRow[]): BarcodeLinkRow[] {
  return [
    ...rows,
    row({
      id: `prefix-${brand}`,
      brand,
      productName: 'Separate Mineral 10 capsules',
      barcode: '036000999990',
      activeIngredients: [{ name: 'Zinc', strength: '10 mg' }],
      inactiveIngredients: [{ name: 'Cellulose' }],
    }),
  ];
}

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

const exact = planBarcodeLink(code, { ...label, count: '60', productName: 'Colace Regular Strength Stool Softener' }, withPrefix('Colace', [
  row({ id: 'colace-60', productName: 'Colace Regular Strength Stool Softener 60 capsules' }),
]));
assert.equal(exact.action, 'auto');
if (exact.action === 'auto') assert.equal(exact.row.id, 'colace-60');

const countMismatch = planBarcodeLink(code, { ...label, productName: 'Colace Regular Strength Stool Softener 60 capsules' }, [
  row({ id: 'colace-120', productName: 'Colace Regular Strength Stool Softener 120 capsules' }),
]);
assert.equal(countMismatch.action, 'propose');
if (countMismatch.action === 'propose') {
  assert.match(countMismatch.reason, /Count differs: label 60, title says 120/);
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
assert.equal(filled.action, 'propose');
const masterFilled = planBarcodeLink(code, { ...label, count: '60', productName: 'Colace Regular Strength Stool Softener' }, withPrefix('Colace', [
  row({ id: 'colace-60', productName: 'Colace Regular Strength Stool Softener 60 capsules', barcode: '012345678905' }),
]), { masterAuto: true });
assert.equal(masterFilled.action, 'auto');
const masterOff = planBarcodeLink(code, { ...label, count: '60', productName: 'Colace Regular Strength Stool Softener' }, withPrefix('Colace', [
  row({ id: 'colace-60', productName: 'Colace Regular Strength Stool Softener 60 capsules' }),
]));
assert.equal(masterOff.action, 'auto');
const titleMismatch = planBarcodeLink(code, { ...label, count: '120', productName: 'Colace Regular Strength Stool Softener' }, [
  row({ id: 'colace-60ct', productName: 'Colace Regular Strength Stool Softener 60ct', barcode: '012345678905' }),
]);
assert.equal(titleMismatch.action, 'propose');
if (titleMismatch.action === 'propose') assert.match(titleMismatch.reason, /title says 60/);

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
assert.equal(planBarcodeLink(code, advil, withPrefix('Advil', [advilRow])).action, 'auto');
for (const name of ['Advil PM Liqui-Gels 40', "Children's Advil Liqui-Gels 40", 'Advil Dye-Free Liqui-Gels 40', 'Advil Extra Strength Liqui-Gels 40', 'Advil Sinus Liqui-Gels 40', 'Advil Night Liqui-Gels 40', 'Advil Rapid Liqui-Gels 40']) {
  const shifted = planBarcodeLink(code, { ...advil, productName: name }, [advilRow]);
  assert.equal(shifted.action, 'propose', name);
}
const volume = planBarcodeLink(code, { ...advil, productName: 'Advil Liqui-Gels', count: '8 fl oz' }, withPrefix('Advil', [
  { ...advilRow, productName: 'Advil Liqui-Gels 236 mL' },
]));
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
assert.equal(planBarcodeLink(stored.code, stored.label, withPrefix('Colace', [
  row({ id: 'colace-60', productName: 'Colace Regular Strength Stool Softener 60 capsules' }),
])).action, 'auto');

const hours = planBarcodeLink(code, { ...label, brand: 'Allegra', productName: 'Allegra Allergy 24 Hour', count: '30' }, [
  row({ id: 'allegra-12', brand: 'Allegra', productName: 'Allegra Allergy 12 Hour 30', activeIngredients: [{ name: 'Fexofenadine', strength: '180 mg' }], inactiveIngredients: [{ name: 'Gelatin' }] }),
]);
assert.equal(hours.action, 'propose');
const vitamins = planBarcodeLink(code, { ...label, brand: 'Nature Made', productName: 'Nature Made B12', count: '100' }, [
  row({ id: 'b6', brand: 'Nature Made', productName: 'Nature Made B6 100 tablets', activeIngredients: [{ name: 'Pyridoxine', strength: '100 mg' }], inactiveIngredients: [{ name: 'Cellulose' }] }),
]);
assert.equal(vitamins.action, 'propose');
const bareCount = planBarcodeLink(code, { ...label, count: '60', productName: 'Colace Regular Strength Stool Softener' }, withPrefix('Colace', [
  row({ id: 'colace-60', productName: 'Colace Regular Strength Stool Softener 60 capsules' }),
]));
assert.equal(bareCount.action, 'auto');
const unseen = planBarcodeLink(code, { ...label, count: '60', productName: 'Colace Regular Strength Stool Softener' }, [
  row({ id: 'colace-60', productName: 'Colace Regular Strength Stool Softener 60 capsules' }),
]);
assert.equal(unseen.action, 'propose');
if (unseen.action === 'propose') assert.equal(unseen.reason, 'Barcode prefix not seen for this brand');
const extended = planBarcodeLink(code, { ...label, brand: 'Tylenol', productName: 'Tylenol', count: '24' }, [
  row({ id: 'tylenol-er', brand: 'Tylenol', productName: 'Tylenol ER 24', activeIngredients: [{ name: 'Acetaminophen', strength: '650 mg' }], inactiveIngredients: [{ name: 'Gelatin' }] }),
]);
assert.equal(extended.action, 'propose');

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
assert.match(sql, /barcode_link_proposals_pending_key_idx/);
assert.match(sql, /where status = 'pending'/);
assert.match(sql, /used_at timestamptz/);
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
assert.match(evaluate, /\.order\('id'/);
assert.match(evaluate, /used_at/);
assert.doesNotMatch(evaluate, /\.limit\(/);
assert.doesNotMatch(evaluate, /requireMaster/);
assert.doesNotMatch(master, /allowed\.length === 1/);
assert.match(master, /requireMaster\(request\)/);
assert.match(photos, /requireMaster\(request\)/);
assert.match(photos, /createSignedUrl/);
assert.match(master, /source: 'master_approved'/);
assert.match(master, /appendBarcodeWithCount/);
assert.match(readFileSync('app/api/master/barcode-add/route.ts', 'utf8'), /requireMaster\(request\)/);
assert.match(readFileSync('app/api/master/barcode-catalog/route.ts', 'utf8'), /requireMaster\(request\)/);

const storedRead = {
  id: 'read-1',
  user_id: 'user-1',
  scanned_code: code,
  brand: 'Colace',
  product_name: 'Colace Regular Strength Stool Softener',
  count_text: '60',
  form: 'capsule',
  actives: ['Docusate sodium 100 mg'],
  inactives: ['Gelatin', 'Glycerin'],
  front_photo_path: 'user-1/read-1/front',
  ingredients_photo_path: null,
  facts_photo_path: null,
  missing_photos: ['ingredients', 'facts'],
};
const catalog = withPrefix('Colace', [
  row({ id: 'colace-60', productName: 'Colace Regular Strength Stool Softener 60 capsules' }),
]).map((item) => ({
  id: item.id,
  productName: item.productName,
  brand: item.brand,
  barcode: item.barcode,
  form: item.form ?? '',
  activeIngredients: item.activeIngredients,
  inactiveIngredients: item.inactiveIngredients,
}));
const rpc: { code?: string }[] = [];
function handlerAdmin(read: typeof storedRead | null, autoCount: number) {
  return {
    rpc: async (_name: string, args: { code?: string }) => {
      rpc.push(args);
      return { data: true, error: null };
    },
    from(table: string) {
      let mode = 'select';
      const api: Record<string, unknown> = {};
      const self = new Proxy(api, {
        get(_target, prop: string) {
          if (prop === 'then') {
            return (resolve: (value: unknown) => void) => {
              if (table === 'rating_records') resolve({ data: catalog, error: null });
              else if (table === 'barcode_link_log') resolve({ count: autoCount, data: null, error: null });
              else resolve({ data: [], error: null });
            };
          }
          if (prop === 'maybeSingle') {
            return async () => (table === 'barcode_link_reads' && mode === 'update' ? { data: read, error: null } : { data: null, error: null });
          }
          return () => {
            if (prop === 'update' || prop === 'insert') mode = prop;
            else if (prop === 'select' && mode !== 'update') mode = 'select';
            return self;
          };
        },
      });
      return self;
    },
  };
}
async function craftedRequest() {
const crafted = await postBarcodeLink(new Request('https://knowyourremedy.test/api/barcode-link', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ ref: 'read-1', code: '000000000000', brand: 'Hacker', productName: 'Not the label', count: '1', actives: ['Poison'], inactives: ['Poison'] }),
}), { user: { id: 'user-1', email: 'tester@example.com' }, admin: handlerAdmin(storedRead, 0) as never });
const craftedBody = await crafted.json() as { action?: string };
assert.equal(craftedBody.action, 'linked');
assert.equal(rpc[0]?.code, code);
assert.notEqual(rpc[0]?.code, '000000000000');
rpc.length = 0;
const replay = await postBarcodeLink(new Request('https://knowyourremedy.test/api/barcode-link', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ ref: 'read-1', code: '036000291452', brand: 'Colace' }),
}), { user: { id: 'user-1', email: 'tester@example.com' }, admin: handlerAdmin(null, 0) as never });
assert.equal((await replay.json() as { action?: string }).action, 'skip');
assert.equal(rpc.length, 0);
}

assert.equal(titlePackCount('Solaray CranActin Cranberry Extract 400mg (60ct)'), 60);
assert.equal(titlePackCount('Cranberry Fruit'), null);
assert.equal(titleCountBlocks('Solaray CranActin Cranberry Extract 400mg (60ct)', '120 capsules'), true);
assert.equal(titleCountBlocks('Cranberry Fruit', '90 capsules'), false);
assert.equal(titleCountBlocks('Colace 60 capsules', '60'), false);
assert.equal(gtinCheckDigitOk('036000291452'), true);

craftedRequest().then(() => {
  console.log('barcode link check ok');
}).catch((error) => {
  console.error(error);
  process.exit(1);
});
