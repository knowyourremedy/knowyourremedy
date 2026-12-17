import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GET } from '../app/api/master/auto-linked/route';
import { POST, postLinkedPhoto } from '../app/api/master/auto-linked/photo/route';
import { catalogFrontObjectPath } from '../lib/scan/catalogFrontPhoto';
import { displayIsBrandLogo, productImageAfterUndo } from '../lib/scan/barcodePhotoSwap';

const prior = { url: '/scan-preview/colace-mark.png', source: 'catalog' as const, verifiedSku: false };
assert.deepEqual(productImageAfterUndo(prior), prior);
assert.equal(productImageAfterUndo(null), null);

assert.equal(displayIsBrandLogo({
  id: 'culturelle-kids-packets',
  brand: 'Culturelle',
  formulaId: 'culturelle-kids-packets',
  productImage: null,
}), true);
const pack = {
  url: 'https://example.supabase.co/storage/v1/object/public/product-photos/photo-766298018218/front',
  source: 'catalog' as const,
  verifiedSku: true,
};
assert.equal(displayIsBrandLogo({
  id: 'aleve-liquid-gels',
  brand: 'Aleve',
  formulaId: 'aleve-liquid-gels',
  productImage: pack,
}), false);
assert.equal(catalogFrontObjectPath('../secret'), null);
assert.equal(catalogFrontObjectPath('aleve/liquid'), null);

const sql = readFileSync('supabase/migrations/20261217030000_barcode_link_photo.sql', 'utf8');
assert.match(sql, /front_photo_path text/);
assert.match(sql, /previous_product_image jsonb/);
assert.match(sql, /barcode_link_photo_events/);
assert.match(sql, /check \(action in \('approve', 'undo', 'dismiss'\)\)/);
assert.match(sql, /enable row level security/);
assert.match(sql, /revoke all on public\.barcode_link_photo_events from public, anon, authenticated/);
assert.doesNotMatch(sql, /create policy/i);

const list = readFileSync('app/api/master/auto-linked/route.ts', 'utf8');
const photo = readFileSync('app/api/master/auto-linked/photo/route.ts', 'utf8');
assert.match(list, /requireMaster/);
assert.match(photo, /requireMaster/);
assert.match(photo, /productImage: image/);
assert.match(photo, /productImage: previous/);
assert.doesNotMatch(photo, /verdict/);

async function routeChecks() {
const unsigned = new Request('https://knowyourremedy.test/api/master/auto-linked');
assert.equal((await GET(unsigned)).status, 403);
const unsignedPhoto = new Request('https://knowyourremedy.test/api/master/auto-linked/photo', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ id: 'link-1', action: 'approve' }),
});
assert.equal((await POST(unsignedPhoto)).status, 403);

const updates: { table: string; values: unknown }[] = [];
function mockAdmin(link: Record<string, unknown>, record: Record<string, unknown>) {
  return {
    from(table: string) {
      let values: unknown = null;
      const api: Record<string, unknown> = {};
      const self = new Proxy(api, {
        get(_target, prop: string) {
          if (prop === 'then') {
            return (resolve: (value: unknown) => void) => {
              if (values) updates.push({ table, values });
              resolve({ data: null, error: null });
            };
          }
          if (prop === 'maybeSingle') {
            return async () => ({ data: table === 'barcode_link_log' ? link : record, error: null });
          }
          return (arg?: unknown) => {
            if (prop === 'update' || prop === 'insert') values = arg;
            return self;
          };
        },
      });
      return self;
    },
  };
}

updates.length = 0;
const refused = await postLinkedPhoto(new Request('https://knowyourremedy.test/api/master/auto-linked/photo', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ id: 'link-1', action: 'approve' }),
}), {
  master: { id: 'master-1', email: 'master@example.com' },
  admin: mockAdmin({
    id: 'link-1',
    row_id: 'aleve-liquid-gels',
    photo_status: 'available',
    front_photo_path: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/front',
    previous_product_image: null,
  }, {
    id: 'aleve-liquid-gels',
    brand: 'Aleve',
    formulaId: 'aleve-liquid-gels',
    productImage: pack,
    userPhotos: null,
  }) as never,
});
assert.equal(refused.status, 409);
assert.equal(updates.filter((item) => item.table === 'rating_records').length, 0);

updates.length = 0;
const undone = await postLinkedPhoto(new Request('https://knowyourremedy.test/api/master/auto-linked/photo', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ id: 'link-1', action: 'undo' }),
}), {
  master: { id: 'master-1', email: 'master@example.com' },
  admin: mockAdmin({
    id: 'link-1',
    row_id: 'colace-60',
    photo_status: 'approved',
    front_photo_path: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/front',
    previous_product_image: prior,
  }, {
    id: 'colace-60',
    brand: 'Colace',
    formulaId: 'colace-60',
    productImage: {
      url: 'https://example.supabase.co/storage/v1/object/public/product-photos/shopper/colace-60/front',
      source: 'shopper-scan',
      verifiedSku: true,
    },
    userPhotos: null,
  }) as never,
});
assert.equal(undone.status, 200);
const restored = updates.find((item) => item.table === 'rating_records');
assert.deepEqual(restored?.values, { productImage: prior });
}

routeChecks().then(() => {
  console.log('auto linked barcodes check ok');
}).catch((error) => {
  console.error(error);
  process.exit(1);
});
