import { createClient } from '@supabase/supabase-js';
import { isMaster } from '@/lib/auth/master';

export async function GET(request: Request) {
  const header = request.headers.get('authorization') ?? '';
  const token = header.toLowerCase().startsWith('bearer ')
    ? header.slice(7).trim()
    : '';
  if (!token) return Response.json({ master: false });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return Response.json({ master: false });

  try {
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return Response.json({ master: false });
    return Response.json({ master: isMaster(data.user.email) });
  } catch (err) {
    console.error('master check failed', err instanceof Error ? err.message : 'unknown');
    return Response.json({ master: false });
  }
}
