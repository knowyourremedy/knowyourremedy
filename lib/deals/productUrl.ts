const SEARCH_PATH = /\/(search|s|browse|shop|find)(\/|$)/i;
const SEARCH_QUERY = /(?:^|[?&])(k|q|query|search|keyword)=/i;
const SHOP_SEARCH_QUERY = /(?:^|[?&])s=/i;
const SHOP_LISTING = new Set([
  'account',
  'all',
  'brand',
  'brands',
  'browse',
  'cart',
  'catalog',
  'catalogue',
  'categories',
  'category',
  'checkout',
  'collection',
  'collections',
  'customer',
  'deals',
  'find',
  'herbs',
  'login',
  'minerals',
  'my-account',
  'page',
  'products',
  'sale',
  'sales',
  'search',
  'supplements',
  'tag',
  'tags',
  'vitamins',
]);

function hostName(url: URL): string {
  return url.hostname.replace(/^www\./, '');
}

function cvsProductPath(path: string): boolean {
  return /\/shop\/[^/]+-prodid-\d+/.test(path) || /\/shop\/.+\/prodid-\d+/.test(path);
}

function walmartProductPath(path: string): boolean {
  return /\/ip\/(?:[^/]+\/)?\d+$/.test(path);
}

function productSlug(segment: string): boolean {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(segment)) return false;
  if (!/[a-z]/i.test(segment)) return false;
  return !SHOP_LISTING.has(segment.toLowerCase());
}

/** Brand-site product page: /shop/product/<slug> or /shop/<slug>. Listings stay out. */
function brandShopProductPath(path: string): boolean {
  const parts = path.split('/').filter(Boolean);
  const shopAt = parts.findIndex((part) => part.toLowerCase() === 'shop');
  if (shopAt < 0) return false;
  const after = parts.slice(shopAt + 1);
  if (after.length === 0 || after.some((part) => SHOP_LISTING.has(part.toLowerCase()))) return false;
  if (after[0].toLowerCase() === 'product') return after.length === 2 && productSlug(after[1]);
  return after.length === 1 && productSlug(after[0]);
}

/** A store product page, not a homepage, a category page, or a search results URL. */
export function isProductPageUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  const path = url.pathname.replace(/\/+$/, '') || '/';
  if (path === '/') return false;
  if (SEARCH_QUERY.test(url.search)) return false;
  const host = hostName(url);
  if (host === 'cvs.com' || host.endsWith('.cvs.com')) return cvsProductPath(path);
  if (host === 'walmart.com' || host.endsWith('.walmart.com')) {
    if (SEARCH_PATH.test(path)) return false;
    return walmartProductPath(path);
  }
  const knownRetail = host.endsWith('amazon.com') || host.endsWith('target.com') || host.endsWith('vitaminshoppe.com');
  if (!knownRetail && brandShopProductPath(path) && !SHOP_SEARCH_QUERY.test(url.search)) return true;
  if (SEARCH_PATH.test(path)) return false;
  if (host.endsWith('amazon.com')) return /\/(?:dp|gp\/product)\/[A-Z0-9]{10}/i.test(path);
  if (host.endsWith('target.com')) return /\/p\/[^/]+\/-\/A-\d+/.test(path);
  if (host.endsWith('vitaminshoppe.com')) return /\/p\/[^/]+\/[^/]+/.test(path);
  const parts = path.split('/').filter(Boolean);
  return parts.length >= 2 || /[0-9]/.test(path);
}

export function percentOff(sale: number, regular: number | null, stored: number | null): number {
  if (stored != null && Number.isFinite(stored)) return stored;
  if (regular == null || regular <= 0 || sale >= regular) return 0;
  return Math.round(((regular - sale) / regular) * 1000) / 10;
}

export function qualifiesDeal(pct: number, coupon: string | null): boolean {
  return pct >= 15 || Boolean(coupon && coupon.trim());
}
