export type MostSavedSegment = 'everyone' | 'adults' | 'kids' | 'dogs';
export type MostSavedCategory = 'all' | 'vitamins' | 'allergy' | 'sleep' | 'more';

export type MostSavedProduct = {
  id: string;
  name: string;
  brand: string;
  grade: string;
  category: string;
  households: number;
  change: number | null;
};

export type MostSavedBrand = {
  brand: string;
  households: number;
  change: number | null;
  clean: number;
  usable: number;
  notClean: number;
};

export function mostSavedCategory(category: string): MostSavedCategory {
  const value = category.trim().toLowerCase();
  if (value === 'vitamins') return 'vitamins';
  if (value === 'allergy' || value === 'allergies') return 'allergy';
  if (value === 'sleep') return 'sleep';
  return 'more';
}

export function categoryMatches(category: string, chip: MostSavedCategory): boolean {
  return chip === 'all' || mostSavedCategory(category) === chip;
}
