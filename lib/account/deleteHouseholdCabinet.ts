import { chooseFamilyProfile, getFamilySnapshot, noteFamilyProfileDeleted } from '@/lib/account/familyStore';
import { deleteProfileCabinet } from '@/lib/account/syncCabinetHistory';
import { supabase } from '@/lib/supabase';

export async function deleteHouseholdCabinet(profileId: string): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (token) await deleteProfileCabinet(token, profileId);
  const deleted = await supabase.from('family_profiles').delete().eq('id', profileId);
  if (deleted.error) return false;
  noteFamilyProfileDeleted(profileId);
  const owner = getFamilySnapshot().profiles.find((profile) => profile.relationship === 'self');
  if (owner) chooseFamilyProfile(owner.id);
  return true;
}
