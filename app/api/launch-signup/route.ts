import { normalizeLaunchEmail } from '@/lib/landing/launchEmail';
import { consumeRateLimit, RATE_LIMIT_MESSAGE, requestIp } from '@/lib/server/rateLimit';
import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

export async function POST(request: Request) {
  const allowed = await consumeRateLimit(`launch-signup:${requestIp(request)}`, 5);
  if (!allowed) return Response.json({ error: RATE_LIMIT_MESSAGE }, { status: 429 });
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'We couldn\'t save that yet. Try again in a moment.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { email?: unknown };
  const email = normalizeLaunchEmail(typeof body.email === 'string' ? body.email : '');
  if (!email) return Response.json({ error: 'Enter a valid email address.' }, { status: 400 });
  const { error } = await admin.from('launch_signups').upsert(
    { email },
    { onConflict: 'email', ignoreDuplicates: true },
  );
  if (error) return Response.json({ error: 'We couldn\'t save that yet. Try again in a moment.' }, { status: 503 });
  return Response.json({ ok: true });
}

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Launch signups are unavailable.' }, { status: 503 });
  const { data, error } = await admin
    .from('launch_signups')
    .select('email, created_at')
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) return Response.json({ error: 'Launch signups are unavailable.' }, { status: 503 });
  return Response.json({ signups: data ?? [] });
}
