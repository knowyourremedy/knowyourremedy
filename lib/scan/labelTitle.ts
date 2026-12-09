import { canonicalBrand } from '@/lib/scan/brandNames';

export type LabelTitleInput = {
  brand?: string;
  productName?: string;
  actives?: string[];
  form?: string;
  count?: string;
};

function clean(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function startsWithBrand(product: string, brand: string): boolean {
  return product.toLowerCase().startsWith(brand.toLowerCase());
}

function firstStrength(actives: string[] | undefined): string {
  for (const active of actives ?? []) {
    const match = active.match(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|µg|g|iu|ml|%)\b/i);
    if (match) return match[0].replace(/\s+/g, ' ');
  }
  return '';
}

function alreadyHas(text: string, extra: string): boolean {
  if (!extra) return true;
  return text.toLowerCase().includes(extra.toLowerCase());
}

export function instantGradeTitle(input: LabelTitleInput | null | undefined): string {
  if (!input) return '';
  const brand = canonicalBrand(clean(input.brand));
  const product = clean(input.productName);
  let title = '';
  if (brand && product) title = startsWithBrand(product, brand) ? product : `${brand} ${product}`;
  else title = product || brand;
  if (!title) return '';
  const strength = firstStrength(input.actives);
  const form = clean(input.form);
  const count = clean(input.count);
  const extras = [strength, form, count].filter((part) => part && !alreadyHas(title, part));
  for (const extra of extras) {
    const next = `${title} ${extra}`;
    if (next.length > 80) break;
    title = next;
  }
  return title.replace(/\s+/g, ' ').trim();
}
