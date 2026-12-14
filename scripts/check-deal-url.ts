import { isProductPageUrl } from '../lib/deals/productUrl';

const url = process.argv[2] ?? '';
if (!url) {
  console.error('Usage: tsx scripts/check-deal-url.ts <product-url>');
  process.exit(2);
}
const ok = isProductPageUrl(url);
console.log(ok ? 'product page' : 'not a product page');
process.exit(ok ? 0 : 1);
