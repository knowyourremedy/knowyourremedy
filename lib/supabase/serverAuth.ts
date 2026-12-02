import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { isMaster } from '@/lib/auth/master';

export function adminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function bearerUser(request: Request): Promise<{ id: string; email: string } | null> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user?.id || !data.user.email) return null;
  return { id: data.user.id, email: data.user.email };
}

export async function requireMaster(request: Request): Promise<{ id: string; email: string } | Response> {
  const user = await bearerUser(request);
  if (!user || !isMaster(user.email)) {
    return Response.json({ error: 'Not allowed.' }, { status: 403 });
  }
  return user;
}
