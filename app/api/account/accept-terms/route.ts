import { isAdultBirthDate } from '@/lib/account/signupComplete';
import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';

type TermsBody = {
  termsAcceptedAt?: string;
  dateOfBirth?: string;
  isGuardian?: boolean;
  termsAgreedAt?: string;
  termsVersion?: number;
  privacyAgreedAt?: string;
  privacyVersion?: number;
};

function signupFields(body: TermsBody): Record<string, string | number | boolean> {
  const fields: Record<string, string | number | boolean> = {};
  if (typeof body.dateOfBirth === 'string' && body.dateOfBirth) fields.date_of_birth = body.dateOfBirth;
  if (typeof body.isGuardian === 'boolean') fields.is_guardian = body.isGuardian;
  if (typeof body.termsAgreedAt === 'string' && body.termsAgreedAt) fields.terms_agreed_at = body.termsAgreedAt;
  if (typeof body.termsVersion === 'number') fields.terms_version = body.termsVersion;
  if (typeof body.privacyAgreedAt === 'string' && body.privacyAgreedAt) fields.privacy_agreed_at = body.privacyAgreedAt;
  if (typeof body.privacyVersion === 'number') fields.privacy_version = body.privacyVersion;
  return fields;
}

export async function POST(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Terms could not be recorded yet.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as TermsBody;
  if (typeof body.dateOfBirth === 'string' && body.dateOfBirth && !isAdultBirthDate(body.dateOfBirth)) {
    return Response.json({ error: 'You must be 18 or older to create an account. Parents can add a child\'s Cabinet inside their own account.' }, { status: 403 });
  }
  const at = typeof body.termsAcceptedAt === 'string' ? body.termsAcceptedAt : new Date().toISOString();
  const fields = signupFields(body);
  const existing = await admin.from('profiles').select('terms_accepted_at').eq('id', user.id).maybeSingle();
  if (existing.error) return Response.json({ error: 'Terms could not be recorded yet.' }, { status: 503 });
  if (!existing.data) {
    const created = await admin.from('profiles').insert({
      id: user.id,
      email: user.email,
      terms_accepted_at: at,
      ...fields,
    });
    if (created.error) return Response.json({ error: 'Terms could not be recorded yet.' }, { status: 503 });
    return Response.json({ ok: true });
  }
  const patch = existing.data.terms_accepted_at
    ? fields
    : { terms_accepted_at: at, ...fields };
  if (Object.keys(patch).length === 0) return Response.json({ ok: true });
  const updated = await admin.from('profiles').update(patch).eq('id', user.id);
  if (updated.error) return Response.json({ error: 'Terms could not be recorded yet.' }, { status: 503 });
  return Response.json({ ok: true });
}
