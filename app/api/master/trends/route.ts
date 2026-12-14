import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

type TrendRow = {
  kind: string;
  product_id: string | null;
  brand: string | null;
  category: string | null;
  active_name: string | null;
};

function tally(rows: TrendRow[], field: keyof TrendRow, kind: string): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.kind !== kind) continue;
    const name = (row[field] ?? '').trim();
    if (!name) continue;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 20);
}

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Trends are unavailable until the server key is set.', rows: [] }, { status: 503 });
  const listed = await admin
    .from('deal_trend_events')
    .select('kind, product_id, brand, category, active_name')
    .order('created_at', { ascending: false })
    .limit(5000);
  if (listed.error) {
    return Response.json({
      missing: true,
      scans: 0,
      searches: 0,
      alternatives: 0,
      dealClicks: 0,
      products: [],
      brands: [],
      categories: [],
      actives: [],
    });
  }
  const rows = (listed.data ?? []) as TrendRow[];
  const count = (kind: string) => rows.filter((row) => row.kind === kind).length;
  return Response.json({
    missing: false,
    scans: count('scan'),
    searches: count('search'),
    alternatives: count('clean_alternative'),
    dealClicks: count('deal_click'),
    products: tally(rows, 'product_id', 'scan'),
    brands: tally(rows, 'brand', 'scan'),
    categories: tally(rows, 'category', 'scan'),
    actives: tally(rows, 'active_name', 'scan'),
  });
}
