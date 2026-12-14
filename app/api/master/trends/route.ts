import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

const EMPTY = {
  missing: true,
  scans: 0,
  searches: 0,
  alternatives: 0,
  dealClicks: 0,
  products: [] as { name: string; count: number }[],
  brands: [] as { name: string; count: number }[],
  categories: [] as { name: string; count: number }[],
  actives: [] as { name: string; count: number }[],
};

function daysFrom(request: Request): number {
  const raw = new URL(request.url).searchParams.get('days');
  const parsed = raw == null || raw === '' ? 30 : Number(raw);
  if (!Number.isFinite(parsed)) return 30;
  return Math.min(365, Math.max(1, Math.round(parsed)));
}

function counts(value: unknown): { name: string; count: number }[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const name = (item as { name?: unknown }).name;
    const count = Number((item as { count?: unknown }).count);
    if (typeof name !== 'string' || !name.trim() || !Number.isFinite(count)) return [];
    return [{ name, count }];
  });
}

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Trends are unavailable until the server key is set.', ...EMPTY }, { status: 503 });
  const summary = await admin.rpc('deal_trends_summary', { p_days: daysFrom(request) });
  if (summary.error || summary.data == null) return Response.json(EMPTY);
  let body: Record<string, unknown>;
  try {
    const parsed = typeof summary.data === 'string' ? JSON.parse(summary.data) : summary.data;
    if (!parsed || typeof parsed !== 'object') return Response.json(EMPTY);
    body = parsed as Record<string, unknown>;
  } catch {
    return Response.json(EMPTY);
  }
  return Response.json({
    missing: false,
    scans: Number(body.scans) || 0,
    searches: Number(body.searches) || 0,
    alternatives: Number(body.alternatives) || 0,
    dealClicks: Number(body.dealClicks) || 0,
    products: counts(body.products),
    brands: counts(body.brands),
    categories: counts(body.categories),
    actives: counts(body.actives),
  });
}
