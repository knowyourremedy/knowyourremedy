export function digitsOnly(value: string | undefined): string {
  return (value ?? '').replace(/\D/g, '');
}

export function normalizeHistoryTitle(value: string | undefined): string {
  return (value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function scanStorageKey(item: { upc?: string; title?: string }): string | null {
  const upc = digitsOnly(item.upc);
  if (upc) return `upc:${upc}`;
  const title = normalizeHistoryTitle(item.title);
  return title ? `title:${title}` : null;
}

function dogScanId(id: string): boolean {
  return id.startsWith('dog:');
}

export function withoutSameScan<T extends { id: string; upc?: string; title?: string }>(
  existing: T[],
  incoming: T,
): { kept: T[]; replacedIds: string[] } {
  const key = scanStorageKey(incoming);
  const incomingDog = dogScanId(incoming.id);
  const replacedIds = existing
    .filter((item) => item.id !== incoming.id && dogScanId(item.id) === incomingDog && key != null && scanStorageKey(item) === key)
    .map((item) => item.id);
  const kept = existing.filter((item) => item.id !== incoming.id && !replacedIds.includes(item.id));
  return { kept, replacedIds };
}

export function retargetStarredScanIds(ids: string[], fromId: string, toId: string): string[] {
  if (!fromId || fromId === toId || !ids.includes(fromId)) return ids;
  return [...new Set(ids.map((id) => (id === fromId ? toId : id)))];
}

export function barcodeDigits(barcode: string | undefined): string[] {
  if (!barcode) return [];
  const found = new Set<string>();
  for (const token of barcode.split(/\s+/)) {
    const digits = digitsOnly(token);
    if (digits.length >= 8) found.add(digits);
  }
  return [...found];
}
