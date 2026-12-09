import { instantGradeResultImage } from '../lib/scan-preview/previewClient';
import { instantGradeRecord } from '../lib/scan/instantGradeRecord';
import type { RatingRecord } from '../lib/ratingRecord';

const DATA_FRONT = 'data:image/jpeg;base64,aller-fex-front';
const HTTPS_FRONT = 'https://example.supabase.co/storage/v1/object/public/product-photos/photo-096619987764/front';
const MARK = '/scan-preview/kirkland-mark.png';

function allerFex(front: string) {
  const record = instantGradeRecord({
    id: '096619987764-1796784285529',
    upc: '096619987764',
    verdict: 'avoid',
    front,
    title: 'KIRKLAND Signature ALLER-FEX 180 mg Tablets 180',
    identity: {
      productName: 'ALLER-FEX',
      category: 'Allergies',
      actives: ['Fexofenadine Hydrochloride 180 mg'],
      form: 'Tablets',
    },
    panel: [{ name: 'titanium dioxide', tier: 'high' }],
  });
  if (!record) throw new Error('Aller-Fex record did not build');
  if (record.brand !== 'Kirkland Signature') throw new Error(`brand ${record.brand}`);
  return record;
}

const scanImage = instantGradeResultImage(allerFex(DATA_FRONT));
if (scanImage?.url !== DATA_FRONT) throw new Error(`scan image ${scanImage?.url}`);
if (scanImage.url.includes('kirkland-mark')) throw new Error('scan used the brand mark');

const screenshot = allerFex(DATA_FRONT);
screenshot.id = 'instant-screenshot';
const shotImage = instantGradeResultImage(screenshot);
if (shotImage?.url !== DATA_FRONT || shotImage.url.includes('kirkland-mark')) {
  throw new Error(`screenshot image ${shotImage?.url}`);
}

const httpsShot = allerFex(HTTPS_FRONT);
httpsShot.productImage = { url: HTTPS_FRONT, source: 'user', verifiedSku: false };
const httpsImage = instantGradeResultImage(httpsShot);
if (httpsImage?.url !== HTTPS_FRONT) throw new Error(`https user image ${httpsImage?.url}`);

const markOnly = {
  id: 'kirkland-mark-only',
  brand: 'Kirkland Signature',
  productName: 'ALLER-FEX',
  category: 'Allergies',
  form: 'Tablets',
  activeIngredients: [],
  inactiveIngredients: [],
  verdict: 'avoid',
  retailers: [],
} satisfies RatingRecord;
const markImage = instantGradeResultImage(markOnly);
if (markImage?.url !== MARK) throw new Error(`mark-only image ${markImage?.url}`);

const verified = {
  ...markOnly,
  id: 'photo-096619987764',
  productImage: { url: HTTPS_FRONT, source: 'catalog' as const, verifiedSku: true },
};
const verifiedImage = instantGradeResultImage(verified);
if (verifiedImage?.url !== HTTPS_FRONT) throw new Error(`verified image ${verifiedImage?.url}`);
if (verifiedImage.url.includes('kirkland-mark')) throw new Error('verified row used the brand mark');

console.log('instant grade image checks ok');
