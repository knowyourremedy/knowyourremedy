import { adminClient, requireMaster } from '@/lib/supabase/serverAuth';

export async function GET(request: Request) {
  const master = await requireMaster(request);
  if (master instanceof Response) return master;
  const admin = adminClient();
  if (!admin) return Response.json({ error: 'Counts are unavailable until the server key is set.' }, { status: 503 });
  const [tally, tokens, feedback, links, autoLinks, dogTally, dogTokens, dogInbox] = await Promise.all([
    admin.from('instant_grade_tally').select('id', { count: 'exact', head: true }).eq('status', 'new'),
    admin.from('unlocked_token_queue').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    admin.from('user_feedback').select('id', { count: 'exact', head: true }).eq('status', 'new'),
    admin.from('barcode_link_proposals').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    admin.from('barcode_link_log').select('id', { count: 'exact', head: true }),
    admin.from('dog_instant_grade_tally').select('id', { count: 'exact', head: true }).eq('status', 'new'),
    admin.from('dog_unlocked_token_queue').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    admin.from('dog_review_inbox').select('id', { count: 'exact', head: true }).eq('status', 'inbox'),
  ]);
  if (tally.error || tokens.error || feedback.error) {
    return Response.json({ error: 'Counts are not ready yet.' }, { status: 503 });
  }
  return Response.json({
    tally: tally.count ?? 0,
    tokens: tokens.count ?? 0,
    feedback: feedback.count ?? 0,
    links: links.error ? 0 : links.count ?? 0,
    autoLinks: autoLinks.error ? 0 : autoLinks.count ?? 0,
    dog: {
      tally: dogTally.error ? 0 : dogTally.count ?? 0,
      tokens: dogTokens.error ? 0 : dogTokens.count ?? 0,
      inbox: dogInbox.error ? 0 : dogInbox.count ?? 0,
    },
  });
}
