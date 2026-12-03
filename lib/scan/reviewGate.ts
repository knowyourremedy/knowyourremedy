/**
 * §11 verify gate for a photo submission. Fail closed.
 * The UPC check is the same GS1 weighting already used for 12-digit codes
 * in the rating drafts (rightmost data digit times 3).
 * Inactive lines use the same locked resolver as Instant Grade.
 */

import type { IngredientFlag } from '@/lib/ratingRecord';
import { gradeInactiveLines, inactiveGradeBlocksPublish } from '@/lib/scan/instantGrade';

export type ReviewGateInput = {
  upc: string;
  brand: string;
  productName: string;
  category: string;
  form: string;
  packCount: string;
  inactiveLines: string[];
  frontBytes: number;
  factsBytes: number;
  frontType: string;
  factsType: string;
  verifiedConflict: boolean;
  /** Master tally review has no second photo. The photo checks still run when a file is attached. */
  photosRequired?: boolean;
};

export type ReviewGate = {
  pass: boolean;
  reasons: string[];
  inactiveIngredients: IngredientFlag[];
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
  const inactiveIngredients: IngredientFlag[] = [];
  if (!upcCheckDigitOk(input.upc)) reasons.push('UPC check digit is not valid');
  if (!input.brand.trim()) reasons.push('Brand is missing');
  if (!input.productName.trim()) reasons.push('Front name is missing');
  if (!input.category.trim()) reasons.push('Category is missing');
  if (!input.form.trim()) reasons.push('Form is missing');
  if (!input.packCount.trim()) reasons.push('Count is missing');
  const photosRequired = input.photosRequired !== false;
  if (photosRequired || input.frontBytes > 0) photoOk(input.frontBytes, input.frontType, 'Front', reasons);
  if (photosRequired || input.factsBytes > 0) photoOk(input.factsBytes, input.factsType, 'Facts', reasons);
  if (input.inactiveLines.length === 0) reasons.push('No inactive lines were confirmed');
  const grade = gradeInactiveLines(input.inactiveLines);
  if (input.inactiveLines.length > 0 && inactiveGradeBlocksPublish(grade)) {
    const blocked = [...grade.unknown, ...grade.unsettled, ...grade.readFailures];
    if (blocked.length === 0) reasons.push('No inactive lines were confirmed');
    for (const line of blocked) reasons.push(`Inactive line is not an exact locked token: ${line}`);
  } else if (grade.graded) {
    inactiveIngredients.push(...grade.flags);
  }
  if (input.verifiedConflict) reasons.push('Barcode conflicts with a verified row');
  return { pass: reasons.length === 0, reasons, inactiveIngredients };
}
