import assert from 'node:assert/strict';
import { krogerProductPage } from '../lib/local/adapters/kroger';
import { tallyPriceReads } from '../lib/local/priceReads';
import { krogerProductId, percentOffRounded, qualifiesLocalPrice } from '../lib/local/upc';
import { milesBetween, zipCentroid } from '../lib/local/zip';

assert.equal(krogerProductId('012345678905'), '0001234567890');
assert.equal(krogerProductId('12345678905'), '0001234567890');
assert.equal(krogerProductId('abc'), null);
assert.equal(percentOffRounded(10, 8), 20);
assert.equal(qualifiesLocalPrice(10, 9, true), false);
assert.equal(qualifiesLocalPrice(10, 8, true), true);
assert.equal(qualifiesLocalPrice(10, 8, false), false);
assert.equal(
  krogerProductPage('FRED', 'Vitamin D3 125 mcg', '0001234567890'),
  'https://www.fredmeyer.com/p/vitamin-d3-125-mcg/0001234567890',
);
assert.equal(krogerProductPage('UNKNOWN', 'Milk', '1').startsWith('https://www.kroger.com/p/'), true);

const portland = zipCentroid('97201');
assert.ok(portland);
const bend = zipCentroid('97701');
assert.ok(bend);
if (portland && bend) {
  const miles = milesBetween(portland, bend);
  assert.ok(miles > 100 && miles < 200, `portland to bend was ${miles}`);
}

const reads = tallyPriceReads(['priced', 'missing', 'down'], {
  priced: { outcome: 'priced', price: { regular: 10, sale: 8, inStock: true, offerType: 'percent', offerText: null, productUrl: 'https://www.kroger.com/p/item/1' } },
  missing: { outcome: 'absent' },
  down: { outcome: 'failed' },
});
assert.deepEqual(reads, { priced: 1, absent: 1, failed: 1 });
assert.deepEqual(tallyPriceReads(['a', 'b'], null), { priced: 0, absent: 0, failed: 2 });
console.log(`price reads: priced ${reads.priced}, absent ${reads.absent}, failed ${reads.failed}`);
console.log('local-deals-check rules ok');

async function sweep() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    console.log('local sweep skipped: server key is not set');
    return;
  }
  const { createClient } = await import('@supabase/supabase-js');
  const { loadLocalDeals } = await import('../lib/local/refresh');
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const zips = await admin.from('profiles').select('deal_zip').not('deal_zip', 'is', null).limit(20);
  if (zips.error) {
    console.log('local sweep skipped:', zips.error.message);
    return;
  }
  const saved = [...new Set((zips.data ?? []).map((row) => String(row.deal_zip ?? '')).filter((zip) => /^\d{5}$/.test(zip)))];
  for (const zip of saved) {
    const loaded = await loadLocalDeals(admin, zip, []);
    console.log(zip, loaded.missing
      ? 'tables missing'
      : `priced ${loaded.priced}, absent ${loaded.absent}, failed ${loaded.failed}, deals ${loaded.deals.length}`);
  }
}

void sweep();
