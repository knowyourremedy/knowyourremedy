import { DISPOSABLE_EMAIL_MESSAGE, isDisposableEmail } from '@/lib/account/disposableEmail';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as { email?: string };
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  if (!email || !email.includes('@')) {
    return Response.json({ ok: false, error: 'Enter a valid email address.' }, { status: 400 });
  }
  if (isDisposableEmail(email)) {
    return Response.json({ ok: false, error: DISPOSABLE_EMAIL_MESSAGE }, { status: 400 });
  }
  return Response.json({ ok: true });
}
