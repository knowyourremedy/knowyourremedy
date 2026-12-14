const SEARCH_PATH = /\/(search|s|browse|shop|find)(\/|$)/i;
const SEARCH_QUERY = /(?:^|[?&])(k|q|query|search|keyword)=/i;

function hostName(url: URL): string {
  return url.hostname.replace(/^www\./, '');
}

function cvsProductPath(path: string): boolean {
  return /\/shop\/[^/]+-prodid-\d+/.test(path) || /\/shop\/.+\/prodid-\d+/.test(path);
}

function walmartProductPath(path: string): boolean {
  return /\/ip\/(?:[^/]+\/)?\d+$/.test(path);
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
