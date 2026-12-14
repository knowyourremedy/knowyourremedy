/** Kroger productId is the UPC without its check digit, left-padded to 13. */
export function krogerProductId(upc: string): string | null {
  const digits = upc.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 14) return null;
  return digits.slice(0, -1).padStart(13, '0');
}

export function barcodeDigits(value: string | null | undefined): string[] {
  if (!value) return [];
  const found = value.match(/\d{8,14}/g) ?? [];
  return [...new Set(found)];
}

export function percentOffRounded(regular: number, sale: number): number {
  if (!(regular > 0) || !(sale >= 0) || sale >= regular) return 0;
  return Math.round(((regular - sale) / regular) * 10000) / 100;
}

export function qualifiesLocalPrice(regular: number, sale: number, inStock: boolean): boolean {
  return inStock && percentOffRounded(regular, sale) >= 15;
}
