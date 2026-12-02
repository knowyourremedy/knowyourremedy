export const OUT_OF_SCOPE_CATEGORIES = [
  'sports_nutrition',
  'food_or_beverage',
  'toothpaste_or_oral_care',
  'personal_care_or_cosmetic',
  'household',
  'prescription',
  'pet',
  'other',
] as const;

export type OutOfScopeCategory = (typeof OUT_OF_SCOPE_CATEGORIES)[number];

export const SCOPE_SENTENCE = 'Know Your Remedy grades US OTC remedies for pain and fever, cold and flu, allergies, digestion, sleep, immune support, eye and ear, and first aid, plus vitamins, minerals, prenatal, and herbal supplements.';
export const SCOPE_REMINDER = 'Covers those OTC remedies, plus vitamins, minerals, prenatal, and herbal supplements.';

export function normalizeBarcode(value: string): string {
  return value.replace(/\D/g, '');
}

export function normalizeOutOfScopeCategory(value: unknown): OutOfScopeCategory | '' {
  const text = typeof value === 'string' ? value.trim().toLowerCase().replace(/[\s-]+/g, '_') : '';
  return (OUT_OF_SCOPE_CATEGORIES as readonly string[]).includes(text) ? text as OutOfScopeCategory : '';
}

export function outOfScopeReason(category: string, productName?: string): string {
  const name = productName?.trim();
  if (category === 'sports_nutrition') {
    return name
      ? `${name} is protein or sports nutrition, which isn't in our scope yet.`
      : "Protein and sports nutrition aren't in our scope yet.";
  }
  if (category === 'food_or_beverage') {
    return name
      ? `${name} looks like a food or beverage (Nutrition Facts).`
      : 'This looks like a food or beverage (Nutrition Facts).';
  }
  if (category === 'toothpaste_or_oral_care') {
    return name
      ? `${name} is toothpaste or oral care, which isn't in our scope yet.`
      : "Toothpaste and oral care aren't in our scope yet.";
  }
  if (category === 'personal_care_or_cosmetic') {
    return name
      ? `${name} is personal care or a cosmetic, such as sunscreen or deodorant, which isn't in our scope yet.`
      : "Sunscreen, deodorant, acne wash, and other personal care aren't in our scope yet.";
  }
  if (category === 'household') {
    return name
      ? `${name} is a household product, which isn't in our scope yet.`
      : "Household products aren't in our scope yet.";
  }
  if (category === 'prescription') {
    return name
      ? `${name} looks like a prescription medicine, which isn't in our scope yet.`
      : "Prescription medicines aren't in our scope yet.";
  }
  if (category === 'pet') {
    return name
      ? `${name} is a pet product, which isn't in our scope yet.`
      : "Pet products aren't in our scope yet.";
  }
  return name ? `${name} isn't in our scope yet.` : "This product isn't in our scope yet.";
}
