const LEADING_PUNCTUATION = /^[\s\-–—:,|.'’"“”/·]+/;

function brandPattern(brand: string): string {
  const core = brand.replace(/(?:\s*[®™])+\s*$/u, '').trim();
  let pattern = '';
  let pendingSpace = false;
  for (const char of core) {
    if (/\s/.test(char)) {
      pendingSpace = true;
      continue;
    }
    if (pendingSpace) {
      pattern += '\\s+';
      pendingSpace = false;
    }
    if (char === "'" || char === '’') pattern += "['’]";
    else pattern += char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return pattern;
}

/**
 * Drop a leading brand from a product title for display.
 * Does not change stored catalog text.
 */
export function stripLeadingBrand(productName: string, brand?: string | null): string {
  const name = productName.trim();
  const brandText = (brand ?? '').trim();
  if (!name || !brandText) return name;
  const source = brandPattern(brandText);
  if (!source) return name;
  const match = new RegExp(`^${source}(?:\\s*[®™])?(?:\\s+|\\s*[-–—:,|]\\s+)`, 'i').exec(name);
  if (!match) return name;
  const remainder = name.slice(match[0].length).replace(LEADING_PUNCTUATION, '').trim();
  const alphanumeric = remainder.replace(/[^0-9A-Za-z]/g, '');
  if (alphanumeric.length < 2) return name;
  return remainder;
}
