import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';
import { missingRelation } from '@/lib/account/devices';

function squash(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export async function POST(request: Request) {
  const user = await bearerUser(request);
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Dog grading is unavailable right now.' }, { status: 503 });
  const body = await request.json().catch(() => ({})) as {
    profileId?: string;
    productName?: string;
    brand?: string;
    verdict?: string | null;
    unknown?: string[];
  };
  const profileId = typeof body.profileId === 'string' ? body.profileId : '';
  if (!profileId) return Response.json({ error: 'Pick a dog profile first.' }, { status: 400 });
  const profile = await admin
    .from('family_profiles')
    .select('id, relationship')
    .eq('id', profileId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (profile.error || profile.data?.relationship !== 'dog') {
    return Response.json({ error: 'Dog grading needs a dog profile on this account.' }, { status: 403 });
  }

  const productName = typeof body.productName === 'string' && body.productName.trim() ? body.productName.trim() : 'Unknown product';
  const dedupe = `${squash(typeof body.brand === 'string' ? body.brand : '')}|${squash(productName)}`;
  const tally = await admin.from('dog_instant_grade_tally').select('id, scan_count').eq('user_id', user.id).eq('dedupe_key', dedupe).maybeSingle();
  if (tally.error && !missingRelation(tally.error)) {
    return Response.json({ error: 'Dog scan could not be saved.' }, { status: 503 });
  }
  if (!tally.error) {
    if (tally.data?.id) {
      await admin.from('dog_instant_grade_tally').update({
        scan_count: (tally.data.scan_count ?? 0) + 1,
        last_verdict: body.verdict ?? null,
        last_seen_at: new Date().toISOString(),
      }).eq('id', tally.data.id);
    } else {
      await admin.from('dog_instant_grade_tally').insert({
        user_id: user.id,
        dedupe_key: dedupe,
        product_name: productName,
        brand_name: typeof body.brand === 'string' ? body.brand : null,
        last_verdict: body.verdict ?? null,
      });
    }
  }

  const unknown = Array.isArray(body.unknown) ? body.unknown : [];
  for (const raw of unknown.slice(0, 30)) {
    const token = squash(raw);
    if (!token || tally.error) continue;
    const existing = await admin.from('dog_unlocked_token_queue').select('id, hit_count').eq('user_id', user.id).eq('normalized_token', token).maybeSingle();
    if (existing.error) continue;
    if (existing.data?.id) {
      await admin.from('dog_unlocked_token_queue').update({ hit_count: (existing.data.hit_count ?? 0) + 1, last_seen_at: new Date().toISOString() }).eq('id', existing.data.id);
    } else {
      await admin.from('dog_unlocked_token_queue').insert({ user_id: user.id, normalized_token: token, sample_product: productName });
    }
  }
  return Response.json({ ok: true, dog: true });
}
