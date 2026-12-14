import { adminClient } from '@/lib/supabase/serverAuth';

const KINDS = new Set(['scan', 'search', 'clean_alternative', 'deal_click']);

function clip(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, 120);
  return trimmed || null;
}

export async function GET() {
  const admin = adminClient();
  if (!admin) return Response.json({ counts: {} });
  const listed = await admin
    .from('deal_trend_events')
    .select('product_id')
    .in('kind', ['scan', 'deal_click'])
    .limit(5000);
  if (listed.error) return Response.json({ counts: {} });
  const counts: Record<string, number> = {};
  for (const row of listed.data ?? []) {
    const id = row.product_id;
    if (typeof id !== 'string' || !id) continue;
    counts[id] = (counts[id] ?? 0) + 1;
  }
  return Response.json({ counts });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as {
    kind?: unknown;
    productId?: unknown;
    brand?: unknown;
    category?: unknown;
    activeName?: unknown;
  };
  if (typeof body.kind !== 'string' || !KINDS.has(body.kind)) {
    return Response.json({ ok: true });
  }
  const admin = adminClient();
  if (!admin) return Response.json({ ok: true });
  const inserted = await admin.from('deal_trend_events').insert({
    kind: body.kind,
    product_id: clip(body.productId),
    brand: clip(body.brand),
    category: clip(body.category),
    active_name: clip(body.activeName),
  });
  if (inserted.error) return Response.json({ ok: true });
  return Response.json({ ok: true });
}
