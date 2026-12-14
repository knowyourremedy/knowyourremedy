const LIMITS = { locations: 1600, products: 10_000 };
let day = '';
const used = { locations: 0, products: 0 };

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function takeLocalBudget(kind: 'locations' | 'products', count = 1): boolean {
  const current = today();
  if (day !== current) {
    day = current;
    used.locations = 0;
    used.products = 0;
  }
  if (used[kind] + count > LIMITS[kind]) return false;
  used[kind] += count;
  return true;
}

export function localBudgetUsed(): { day: string; locations: number; products: number } {
  return { day: today(), locations: used.locations, products: used.products };
}
