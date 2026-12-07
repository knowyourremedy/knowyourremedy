import { previewOverlayImage } from '../lib/scan-preview/previewClient';
import { catalogHistoryFront } from '../lib/scan/catalogFrontPhoto';
import { buildHistoryList } from '../lib/scan/historyList';
import { mergeProvisionalRecords } from '../lib/scan/liveCatalog';
import type { RatingRecord } from '../lib/ratingRecord';
import type { PreviouslyScannedItem } from '../lib/scan-preview/previewClient';

const CATALOG = 'https://example.supabase.co/storage/v1/object/public/product-photos/photo-0850042367926/front';
const B_COMPLEX = 'https://example.supabase.co/storage/v1/object/public/product-photos/photo-766298018218/front';

function row(partial: Pick<RatingRecord, 'id' | 'productName' | 'brand' | 'verdict'> & Partial<RatingRecord>): RatingRecord {
  return {
    category: 'Vitamins',
    activeIngredients: [],
    inactiveIngredients: [],
    retailers: [],
    ...partial,
  };
}

function scan(partial: Pick<PreviouslyScannedItem, 'id' | 'upc' | 'at' | 'front'> & Partial<PreviouslyScannedItem>): PreviouslyScannedItem {
  return {
    verdict: null,
    ingredients: '',
    facts: null,
    ...partial,
  };
}

const stub = row({
  id: 'photo-0850042367926',
  productName: 'Kids Gummy Vitamins',
  brand: 'Lidl',
  verdict: 'avoid',
  barcode: '0850042367926',
  searchIndexStub: true,
});
const live = row({
  ...stub,
  searchIndexStub: undefined,
  productImage: { url: CATALOG, source: 'catalog', verifiedSku: true },
});

const merged = mergeProvisionalRecords([stub], [live]);
if (merged.length !== 1) throw new Error(`search merge duplicated the stub ${merged.length}`);
if (catalogHistoryFront(merged[0]) !== CATALOG) throw new Error('search stub did not take the catalog front');
if (previewOverlayImage(merged[0])?.url !== CATALOG) throw new Error('search thumb still falls back past the catalog front');

const withPhoto = buildHistoryList(
  [{ id: stub.id, at: '2026-12-07T12:00:00.000Z' }],
  [scan({ id: 'scan-lidl', upc: '0850042367926', at: '2026-12-07T13:00:00.000Z', front: 'data:image/jpeg;base64,thumb' })],
  (id) => (id === stub.id ? live : undefined),
  new Map(),
);
if (withPhoto.length !== 1 || withPhoto[0].kind !== 'product' || withPhoto[0].front !== CATALOG) {
  throw new Error(`catalog front lost to the scan thumb ${JSON.stringify(withPhoto)}`);
}

const reloaded = buildHistoryList(
  [{ id: stub.id, at: '2026-12-07T12:00:00.000Z', front: CATALOG }],
  [scan({ id: 'scan-lidl', upc: '0850042367926', at: '2026-12-07T13:00:00.000Z', front: '' })],
  () => stub,
  new Map(),
);
if (reloaded.length !== 1 || reloaded[0].kind !== 'product' || reloaded[0].front !== CATALOG) {
  throw new Error(`persisted catalog front was dropped on reload ${JSON.stringify(reloaded)}`);
}

const localThumb = buildHistoryList(
  [{ id: 'major', at: '2026-12-07T10:00:00.000Z' }],
  [scan({
    id: 'scan-major',
    upc: '309046720591',
    at: '2026-12-07T11:00:00.000Z',
    verdict: 'avoid',
    front: 'data:image/jpeg;base64,thumb',
    title: 'Acetaminophen',
  })],
  () => row({ id: 'major', productName: 'Acetaminophen', brand: 'Major', verdict: 'avoid', barcode: '309046720591' }),
  new Map(),
);
if (localThumb.length !== 1 || localThumb[0].kind !== 'product' || localThumb[0].front !== 'data:image/jpeg;base64,thumb') {
  throw new Error(`local thumb fallback changed ${JSON.stringify(localThumb)}`);
}

const letter = buildHistoryList(
  [{ id: 'photo-766298018218', at: '2026-12-07T12:00:00.000Z' }],
  [],
  () => row({
    id: 'photo-766298018218',
    productName: 'B-Complex Plus',
    brand: 'pure encapsulations',
    verdict: 'clean',
    searchIndexStub: true,
  }),
  new Map(),
);
if (letter.length !== 1 || letter[0].kind !== 'product' || letter[0].front) {
  throw new Error(`letter fallback was given a front ${JSON.stringify(letter)}`);
}
if (catalogHistoryFront({ productImage: { url: B_COMPLEX, source: 'user', verifiedSku: false } })) {
  throw new Error('a user thumb was treated as the catalog front');
}

console.log('history front checks ok');
