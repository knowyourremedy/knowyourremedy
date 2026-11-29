/**
 * §11 verify gate for a photo submission. Fail closed.
 * The UPC check is the same GS1 weighting already used for 12-digit codes
 * in the rating drafts (rightmost data digit times 3).
 * There is no single existing function that maps an arbitrary printed
 * inactive line to a locked methodology grade, so an OI line is not treated
 * as known. A new or unknown line cannot go live.
 */

export type ReviewGateInput = {
  upc: string;
  productName: string;
  form: string;
  packCount: string;
  inactiveLines: string[];
  frontBytes: number;
  factsBytes: number;
  frontType: string;
  factsType: string;
  verifiedConflict: boolean;
};

export type ReviewGate = {
  pass: boolean;
  reasons: string[];
};

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MIN_BYTES = 2048;
const MAX_BYTES = 8_000_000;

export function upcCheckDigitOk(code: string): boolean {
  if (!/^\d{8}$|^\d{12}$|^\d{13}$|^\d{14}$/.test(code)) return false;
  const digits = [...code].map((char) => Number(char));
  const check = digits.pop();
  if (check == null) return false;
  let sum = 0;
  for (let index = digits.length - 1, weight = 3; index >= 0; index -= 1, weight = weight === 3 ? 1 : 3) {
    sum += digits[index] * weight;
  }
  return (10 - (sum % 10)) % 10 === check;
}

if (!upcCheckDigitOk('041100580986')) {
  throw new Error('UPC check no longer matches the 12-digit draft algorithm');
}

function photoOk(bytes: number, type: string, label: string, reasons: string[]) {
  if (!IMAGE_TYPES.has(type)) reasons.push(`${label} photo is missing or not an image`);
  else if (bytes < MIN_BYTES) reasons.push(`${label} photo is too small to be a label`);
  else if (bytes > MAX_BYTES) reasons.push(`${label} photo is too large`);
}

export function reviewGate(input: ReviewGateInput): ReviewGate {
  const reasons: string[] = [];
  if (!upcCheckDigitOk(input.upc)) reasons.push('UPC check digit is not valid');
  if (!input.productName.trim()) reasons.push('Front name is missing');
  if (!input.form.trim()) reasons.push('Form is missing');
  if (!input.packCount.trim()) reasons.push('Count is missing');
  photoOk(input.frontBytes, input.frontType, 'Front', reasons);
  photoOk(input.factsBytes, input.factsType, 'Facts', reasons);
  if (input.inactiveLines.length === 0) reasons.push('No inactive lines were confirmed');
  for (const line of input.inactiveLines) {
    reasons.push(`Inactive line is not a proven locked token, so it cannot go live: ${line}`);
  }
  if (input.verifiedConflict) reasons.push('Barcode conflicts with a verified row');
  reasons.push('Brand, category, active ingredients, and retailers have no source on this submission, so a rating row would invent them');
  return { pass: false, reasons };
}
