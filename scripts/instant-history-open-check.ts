import { canonicalGradeTitle } from '../lib/scan/brandNames';
import { instantGradeRecord } from '../lib/scan/instantGradeRecord';
import { instantGradeTitle } from '../lib/scan/labelTitle';
import { clearPreviewViewed, getPreviewViewedSnapshot, rememberPreviewViewedId } from '../lib/scan-preview/previewClient';

const ALLER_FEX_TITLE = 'KIRKLAND Signature ALLER-FEX 180 mg Tablets 180';
const ALLER_FEX_ID = 'instant-096619987764-1796784285529';

const record = instantGradeRecord({
  id: '096619987764-1796784285529',
  upc: '096619987764',
  verdict: 'avoid',
  front: 'data:image/jpeg;base64,aller-fex',
  title: ALLER_FEX_TITLE,
  identity: {
    productName: 'ALLER-FEX',
    category: 'Allergies',
    actives: ['Fexofenadine Hydrochloride 180 mg'],
    form: 'Tablets',
  },
  panel: [
    { name: 'colloidal silicon dioxide', tier: 'moderate' },
    { name: 'FD&C blue #2 aluminum lake', tier: 'high' },
    { name: 'polyethylene glycol', tier: 'limited' },
    { name: 'titanium dioxide', tier: 'high' },
  ],
});
if (!record) throw new Error('Aller-Fex record did not build');
if (record.id !== ALLER_FEX_ID) throw new Error(`record id ${record.id}`);
if (record.barcode !== '096619987764') throw new Error(`barcode ${record.barcode}`);
if (record.verdict !== 'avoid') throw new Error(`verdict ${record.verdict}`);
if (record.brand !== 'Kirkland Signature') throw new Error(`eyebrow ${record.brand}`);
if (record.productName !== 'ALLER-FEX') throw new Error(`product ${record.productName}`);
if (record.inactiveIngredients.length !== 4) throw new Error('panel did not copy');

const savedTitle = instantGradeTitle({
  brand: 'KIRKLAND Signature',
  productName: 'ALLER-FEX',
  actives: ['Fexofenadine Hydrochloride 180 mg'],
  form: 'Tablets',
  count: '180',
});
if (!savedTitle.startsWith('Kirkland Signature ')) throw new Error(`saved title ${savedTitle}`);
if (savedTitle.includes('KIRKLAND')) throw new Error(`retired label stayed in ${savedTitle}`);

if (canonicalGradeTitle(ALLER_FEX_TITLE) !== 'Kirkland Signature ALLER-FEX 180 mg Tablets 180') {
  throw new Error(`display title ${canonicalGradeTitle(ALLER_FEX_TITLE)}`);
}
if (canonicalGradeTitle('Pepto Cherry') !== 'Pepto-Bismol Cherry') throw new Error('Pepto prefix');
if (canonicalGradeTitle('OM Powder') !== 'OM Mushrooms Powder') throw new Error('OM prefix');
if (canonicalGradeTitle('Host Defense OM Mushrooms') !== 'Host Defense OM Mushrooms') {
  throw new Error('OM matched mid-string');
}
if (canonicalGradeTitle("Children's Pepto tablets") !== "Children's Pepto tablets") {
  throw new Error('Pepto matched mid-string');
}
if (canonicalGradeTitle('Sundown Naturals Vitamin D') !== 'Sundown Vitamin D') {
  throw new Error('longer retired label lost');
}

type Store = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

function installStorage(): { values: Map<string, string>; failGet: { on: boolean }; failSet: { on: boolean } } {
  const values = new Map<string, string>();
  const failGet = { on: false };
  const failSet = { on: false };
  const localStorage: Store = {
    getItem(key) {
      if (failGet.on) throw new Error('private');
      return values.has(key) ? values.get(key)! : null;
    },
    setItem(key, value) {
      if (failSet.on) throw new Error('quota');
      values.set(key, value);
    },
    removeItem(key) {
      if (failSet.on) throw new Error('quota');
      values.delete(key);
    },
  };
  Object.assign(globalThis, {
    window: {
      localStorage,
      addEventListener() {},
      removeEventListener() {},
    },
  });
  return { values, failGet, failSet };
}

const storage = installStorage();
clearPreviewViewed();
rememberPreviewViewedId(ALLER_FEX_ID, '');
const firstSnapshot = getPreviewViewedSnapshot();
if (!firstSnapshot.includes(ALLER_FEX_ID)) throw new Error(`missing view ${firstSnapshot}`);
rememberPreviewViewedId(ALLER_FEX_ID, '');
const secondSnapshot = getPreviewViewedSnapshot();
if (firstSnapshot !== secondSnapshot) throw new Error('repeat view write changed the history snapshot');
const stored = [...storage.values.values()].join('\n');
if (!stored.includes(ALLER_FEX_ID)) throw new Error('view write did not call localStorage');

storage.failSet.on = true;
rememberPreviewViewedId('instant-quota', '');
if (!getPreviewViewedSnapshot().includes(ALLER_FEX_ID)) throw new Error('quota write dropped the saved view');

storage.failGet.on = true;
const privateSnapshot = getPreviewViewedSnapshot();
if (!privateSnapshot.includes(ALLER_FEX_ID)) throw new Error(`private read lost memory ${privateSnapshot}`);

console.log('instant history open checks ok');
