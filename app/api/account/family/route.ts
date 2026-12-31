import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';
import { isMaster } from '@/lib/auth/master';
import { missingRelation } from '@/lib/account/devices';
import { childBirthUnder18 } from '@/lib/account/childAge';

type FamilyBody = {
  name?: string;
  relationship?: string;
  birthYear?: number | null;
  birthMonth?: number | null;
  parentConsent?: boolean;
};

export async function POST(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  if (!isMaster(user.email)) return Response.json({ error: 'Not allowed.' }, { status: 403 });
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Family Cabinets are unavailable right now.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as FamilyBody;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const relationship = typeof body.relationship === 'string' ? body.relationship : '';
  if (!name || !relationship) return Response.json({ error: 'Name and relationship are required.' }, { status: 400 });
  const birthMonth = typeof body.birthMonth === 'number' ? body.birthMonth : null;
  if (birthMonth != null && (!Number.isInteger(birthMonth) || birthMonth < 1 || birthMonth > 12)) {
    return Response.json({ error: 'A child Cabinet birth month must be from 1 to 12.' }, { status: 400 });
  }
  if (relationship === 'child' && typeof body.birthYear === 'number') {
    if (!childBirthUnder18(body.birthYear, birthMonth)) {
      return Response.json({ error: 'A child Cabinet needs a birth month and year that are under 18.' }, { status: 400 });
    }
  }
  const existing = await admin.from('family_profiles').select('id, relationship').eq('user_id', user.id);
  if (!existing.error && !(existing.data ?? []).some((row) => row.relationship === 'self')) {
    await admin.from('family_profiles').insert({ user_id: user.id, name: 'You', relationship: 'self' });
  }
  const row: Record<string, string | number | null> = {
    user_id: user.id,
    name,
    relationship,
  };
  if (typeof body.birthYear === 'number') row.birth_year = body.birthYear;
  if (relationship === 'child' && birthMonth != null && typeof body.birthYear === 'number') row.birth_month = birthMonth;
  if (relationship === 'child' && body.parentConsent) row.parent_consent_at = new Date().toISOString();
  const inserted = await admin.from('family_profiles').insert(row).select('id').single();
  if (inserted.error) {
    if (/birth_month/.test(inserted.error.message) && row.birth_month != null) {
      const { birth_month: _month, ...withoutMonth } = row;
      const retryMonth = await admin.from('family_profiles').insert(withoutMonth).select('id').single();
      if (!retryMonth.error) return Response.json({ id: retryMonth.data?.id ?? null });
    }
    if (missingRelation(inserted.error) && (row.birth_year != null || row.parent_consent_at || row.birth_month != null)) {
      const retry = await admin.from('family_profiles').insert({
        user_id: user.id,
        name,
        relationship,
      }).select('id').single();
      if (retry.error) return Response.json({ error: retry.error.message }, { status: 503 });
      return Response.json({ id: retry.data?.id ?? null });
    }
    return Response.json({ error: inserted.error.message }, { status: 503 });
  }
  return Response.json({ id: inserted.data?.id ?? null });
}
