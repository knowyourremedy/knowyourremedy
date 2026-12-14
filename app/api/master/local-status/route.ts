import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ chains: [], deals: 0, missing: true }, { status: 503 });
  const chains = await admin.from('local_chain_status').select('chain, enabled, last_success_rate, last_test_at, notes').order('chain');
  if (chains.error) return Response.json({ chains: [], deals: 0, missing: true });
  const count = await admin.from('local_deals').select('id', { count: 'exact', head: true }).eq('in_stock', true);
  return Response.json({
    chains: chains.data ?? [],
    deals: count.count ?? 0,
    missing: false,
  });
}
