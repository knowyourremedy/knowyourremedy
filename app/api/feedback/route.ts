import { consumeRateLimit, RATE_LIMIT_MESSAGE } from '@/lib/server/rateLimit';
import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';

const CATEGORIES = new Set(['feedback', 'concern', 'idea', 'product', 'bug']);

export async function POST(request: Request) {
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Feedback is unavailable right now.' }, { status: 503 });
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in to send feedback.' }, { status: 401 });
  const contentType = request.headers.get('content-type') ?? '';
  let category = '';
  let message = '';
  let productName = '';
  let productId = '';
  let displayName = '';
  let species: 'human' | 'dog' = 'human';
  let photo: File | null = null;
  if (contentType.includes('application/json')) {
    const body = await request.json().catch(() => ({})) as { category?: string; message?: string; species?: string };
    category = typeof body.category === 'string' ? body.category : '';
    message = typeof body.message === 'string' ? body.message.trim() : '';
    species = body.species === 'dog' ? 'dog' : 'human';
    if (category === 'correction') category = 'concern';
    if (category === 'other') category = 'feedback';
  } else {
    const form = await request.formData().catch(() => null);
    if (!form) return Response.json({ error: 'Feedback could not be read.' }, { status: 400 });
    category = String(form.get('category') ?? '');
    message = String(form.get('message') ?? '').trim();
    productName = String(form.get('productName') ?? '').trim().slice(0, 180);
    productId = String(form.get('productId') ?? '').trim().slice(0, 180);
    displayName = String(form.get('displayName') ?? '').trim().slice(0, 40);
    species = form.get('species') === 'dog' ? 'dog' : 'human';
    const file = form.get('photo');
    photo = file instanceof File ? file : null;
  }
  if (!CATEGORIES.has(category)) return Response.json({ error: 'Choose a category.' }, { status: 400 });
  if (message.length < 8 || message.length > 2000) {
    return Response.json({ error: 'Write between 8 and 2000 characters.' }, { status: 400 });
  }
  const allowed = await consumeRateLimit(`feedback:${user.id}`, 10);
  if (!allowed) return Response.json({ error: RATE_LIMIT_MESSAGE }, { status: 429 });
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const recent = await admin.from('user_feedback').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since);
  if (recent.error) return Response.json({ error: 'Feedback is not ready yet.' }, { status: 503 });
  if ((recent.count ?? 0) >= 5) return Response.json({ error: 'Please wait a few minutes before sending another note.' }, { status: 429 });

  let photoPath: string | null = null;
  if (photo && photo.size > 0) {
    if (photo.size > 4_000_000) return Response.json({ error: 'That photo is too large.' }, { status: 400 });
    const bytes = new Uint8Array(await photo.arrayBuffer());
    photoPath = `${user.id}/${crypto.randomUUID()}.jpg`;
    const uploaded = await admin.storage.from('feedback-photos').upload(photoPath, bytes, {
      contentType: photo.type || 'image/jpeg',
      upsert: false,
    });
    if (uploaded.error) return Response.json({ error: 'The photo could not be saved.' }, { status: 503 });
  }

  const { error } = await admin.from('user_feedback').insert({
    user_id: user.id,
    user_email: user.email,
    category,
    message,
    species,
    product_name: productName || null,
    product_id: productId || null,
    photo_path: photoPath,
    display_name: displayName || null,
    status: 'new',
  });
  if (error) return Response.json({ error: 'Feedback could not be saved yet.' }, { status: 503 });
  return Response.json({ ok: true });
}
