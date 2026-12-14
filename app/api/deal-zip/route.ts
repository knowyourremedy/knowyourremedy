import { createClient } from '@supabase/supabase-js';
import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';
import { isZip } from '@/lib/local/zip';

async function userClient(request: Request) {
  const header = request.headers.get('authorization') ?? '';
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return null;
  return createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

export async function GET(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ zip: null }, { status: 401 });
  const admin = adminClient();
  if (!admin) return Response.json({ zip: null, missing: true });
  const row = await admin.from('profiles').select('deal_zip').eq('id', user.id).maybeSingle();
  if (row.error) return Response.json({ zip: null, missing: /deal_zip|schema cache|column/i.test(row.error.message) });
  const zip = typeof row.data?.deal_zip === 'string' && isZip(row.data.deal_zip) ? row.data.deal_zip : null;
  return Response.json({ zip });
}

export async function POST(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ ok: false }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { zip?: unknown };
  const zip = typeof body.zip === 'string' ? body.zip.trim() : '';
  if (zip && !isZip(zip)) return Response.json({ error: 'Enter a 5-digit ZIP code.' }, { status: 400 });
  const client = await userClient(request);
  if (!client) return Response.json({ ok: false, missing: true });
  const updated = await client.from('profiles').update({ deal_zip: zip || null }).eq('id', user.id);
  if (updated.error) return Response.json({ ok: false, missing: /deal_zip|schema cache|column/i.test(updated.error.message) });
  return Response.json({ ok: true, zip: zip || null });
}
