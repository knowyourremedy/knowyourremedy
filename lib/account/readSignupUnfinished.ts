import { signupProfileUnfinished } from '@/lib/account/signupComplete';
import { supabase } from '@/lib/supabase';

export async function readSignupUnfinished(userId: string): Promise<boolean> {
  const [{ data: profile, error }, userRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('date_of_birth, terms_agreed_at, terms_accepted_at')
      .eq('id', userId)
      .maybeSingle(),
    supabase.auth.getUser(),
  ]);
  if (error) return true;
  const metadataTerms = userRes.data.user?.id === userId
    ? userRes.data.user.user_metadata?.terms_accepted_at
    : undefined;
  return signupProfileUnfinished(profile, metadataTerms);
}
