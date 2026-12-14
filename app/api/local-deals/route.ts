import { adminClient } from '@/lib/supabase/serverAuth';
import { loadLocalDeals } from '@/lib/local/refresh';
import { isZip } from '@/lib/local/zip';

export async function GET(request: Request) {
  const zip = new URL(request.url).searchParams.get('zip')?.trim() ?? '';
  if (!isZip(zip)) return Response.json({ deals: [] }, { status: 400 });
  const admin = adminClient();
  if (!admin) return Response.json({ deals: [], missing: true });
  const priority = (new URL(request.url).searchParams.get('priority') ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
    .slice(0, 30);
  return Response.json(await loadLocalDeals(admin, zip, priority));
}
