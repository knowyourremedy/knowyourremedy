import { consumeRateLimit, requestIp } from '@/lib/server/rateLimit';
import { adminClient } from '@/lib/supabase/serverAuth';

const KINDS = new Set(['scan', 'search', 'clean_alternative', 'deal_click']);
const PRODUCT_ID = /^[A-Za-z0-9_-]{1,120}$/;
const MAX_BODY = 2048;

type TrendBody = {
  kind?: unknown;
  productId?: unknown;
  brand?: unknown;
  category?: unknown;
  activeName?: unknown;
};

function clip(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, 120);
  return trimmed || null;
}

export async function GET() {
  const admin = adminClient();
  if (!admin) return Response.json({ counts: {} });
  const listed = await admin.rpc('deal_product_popularity', { p_days: 30 });
  if (listed.error || !Array.isArray(listed.data)) return Response.json({ counts: {} });
  const counts: Record<string, number> = {};
  for (const row of listed.data) {
    const id = row?.product_id;
    const count = Number(row?.count);
    if (typeof id !== 'string' || !id || !Number.isFinite(count)) continue;
    counts[id] = count;
  }
  return Response.json({ counts });
}

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY) return Response.json({ ok: false }, { status: 413 });
  let body: TrendBody | null = null;
  try {
    const parsed = JSON.parse(raw || '{}') as unknown;
    body = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as TrendBody : null;
  } catch {
    return Response.json({ ok: true });
  }
  if (!body || typeof body.kind !== 'string' || !KINDS.has(body.kind)) {
    return Response.json({ ok: true });
  }
  const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
  if (productId && !PRODUCT_ID.test(productId)) return Response.json({ ok: true });
  const allowed = await consumeRateLimit(`trends:${requestIp(request)}`, 300);
  if (!allowed) return Response.json({ ok: false }, { status: 429 });
  const admin = adminClient();
  if (!admin) return Response.json({ ok: true });
  const inserted = await admin.from('deal_trend_events').insert({
    kind: body.kind,
    product_id: productId || null,
    brand: clip(body.brand),
    category: clip(body.category),
    active_name: clip(body.activeName),
  });
  if (inserted.error) return Response.json({ ok: true });
  return Response.json({ ok: true });
}
