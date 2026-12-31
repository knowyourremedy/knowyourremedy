import type { SupabaseClient } from '@supabase/supabase-js';
import { isAdultBirthDate } from '@/lib/account/signupComplete';

export async function unfinishedSignupReason(
  admin: SupabaseClient,
  userId: string,
): Promise<'missing' | 'underage' | 'terms' | null> {
  const { data, error } = await admin
    .from('profiles')
    .select('date_of_birth, terms_agreed_at, terms_accepted_at')
    .eq('id', userId)
    .maybeSingle();
  if (error || !data) return 'missing';
  if (!data.date_of_birth) return 'missing';
  if (!isAdultBirthDate(data.date_of_birth)) return 'underage';
  if (!data.terms_agreed_at && !data.terms_accepted_at) return 'terms';
  return null;
}
