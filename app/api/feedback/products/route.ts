import { dogCatalogPayload } from '@/lib/scan/dog/dogCatalogData';
import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in to search products.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return Response.json({ products: [] });
  const params = new URL(request.url).searchParams;
  const q = (params.get('q') ?? '').trim().slice(0, 80);
  const species = params.get('species') === 'dog' ? 'dog' : 'human';
  if (q.length < 2) return Response.json({ products: [] });
  const pattern = `%${q.replace(/[%_,]/g, '')}%`;
  if (species === 'dog') {
    const needle = q.toLowerCase();
    const local = dogCatalogPayload().products
      .filter((row) => `${row.brand} ${row.name}`.toLowerCase().includes(needle))
      .slice(0, 6)
      .map((row) => ({ id: row.id, name: row.name, brand: row.brand }));
    const { data } = await admin
      .from('dog_catalog_products')
      .select('id, name, brand')
      .eq('published', true)
      .or(`name.ilike.${pattern},brand.ilike.${pattern}`)
      .limit(6);
    const seen = new Set(local.map((row) => row.id));
    for (const row of data ?? []) {
      if (seen.has(row.id)) continue;
      local.push({ id: row.id, name: row.name, brand: row.brand });
    }
    return Response.json({ products: local.slice(0, 6) });
  }
  const { data } = await admin
    .from('rating_records')
    .select('id, productName, brand')
    .or(`productName.ilike.${pattern},brand.ilike.${pattern}`)
    .limit(6);
  return Response.json({
    products: (data ?? []).map((row) => ({ id: row.id, name: row.productName, brand: row.brand })),
  });
}
