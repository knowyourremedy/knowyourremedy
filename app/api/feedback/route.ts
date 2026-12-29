import { consumeRateLimit, RATE_LIMIT_MESSAGE, requestIp } from '@/lib/server/rateLimit';
import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';

const CATEGORIES = new Set(['feedback', 'bug', 'correction', 'other']);

export async function POST(request: Request) {
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Feedback is unavailable right now.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as { category?: string; message?: string; email?: string; species?: string };
  const category = typeof body.category === 'string' ? body.category : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const typedEmail = typeof body.email === 'string' ? body.email.trim().slice(0, 200) : '';
  if (!CATEGORIES.has(category)) return Response.json({ error: 'Choose a category.' }, { status: 400 });
  if (message.length < 8 || message.length > 2000) {
    return Response.json({ error: 'Write between 8 and 2000 characters.' }, { status: 400 });
  }
  const user = await bearerUser(request);
  const allowed = await consumeRateLimit(`feedback:${user?.id ?? requestIp(request)}`, 10);
  if (!allowed) return Response.json({ error: RATE_LIMIT_MESSAGE }, { status: 429 });
  const userEmail = user?.email || typedEmail || null;
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  if (user?.id || userEmail) {
    let recent = admin.from('user_feedback').select('id', { count: 'exact', head: true }).gte('created_at', since);
    recent = user?.id ? recent.eq('user_id', user.id) : recent.eq('user_email', userEmail);
    const { count, error: countError } = await recent;
    if (countError) return Response.json({ error: 'Feedback is not ready yet.' }, { status: 503 });
    if ((count ?? 0) >= 5) return Response.json({ error: 'Please wait a few minutes before sending another note.' }, { status: 429 });
  }
  const species = body.species === 'dog' ? 'dog' : 'human';
  let { error } = await admin.from('user_feedback').insert({
    user_id: user?.id ?? null,
    user_email: userEmail,
    category,
    message,
    species,
  });
  if (error && /species|column/i.test(error.message)) {
    const retry = await admin.from('user_feedback').insert({
      user_id: user?.id ?? null,
      user_email: userEmail,
      category,
      message,
    });
    error = retry.error;
  }
  if (error) return Response.json({ error: 'Feedback could not be saved yet.' }, { status: 503 });
  return Response.json({ ok: true });
}
