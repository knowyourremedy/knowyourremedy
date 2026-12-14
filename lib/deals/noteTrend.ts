export type TrendKind = 'scan' | 'search' | 'clean_alternative' | 'deal_click';

export function noteTrend(event: {
  kind: TrendKind;
  productId?: string;
  brand?: string;
  category?: string;
  activeName?: string;
}): void {
  void fetch('/api/trends', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      kind: event.kind,
      productId: event.productId ?? '',
      brand: event.brand ?? '',
      category: event.category ?? '',
      activeName: event.activeName ?? '',
    }),
  }).catch(() => undefined);
}
