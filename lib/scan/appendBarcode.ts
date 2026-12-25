import type { SupabaseClient } from '@supabase/supabase-js';
import { storedBarcodeMatches } from '@/lib/scan/liveCatalog';

export function countLabelForAppend(countText: string, title: string): string {
  const trimmed = countText.replace(/\s+/g, ' ').trim();
  if (trimmed) return trimmed.slice(0, 80);
  const fromTitle = title.match(/\b\d{1,4}\s*(?:ct|counts?|capsules?|tablets?|softgels?|gummies|caplets?)\b/i);
  if (fromTitle) return fromTitle[0];
  return 'count not read';
}

export async function appendBarcodeWithCount(
  admin: SupabaseClient,
  input: { rowId: string; code: string; countLabel: string; source: 'auto' | 'master_approved'; proposalId: string | null; actor: string },
): Promise<{ ok: true; result: string } | { ok: false; error: string }> {
  const current = await admin.from('rating_records').select('id, barcode').eq('id', input.rowId).maybeSingle();
  if (current.error || !current.data) return { ok: false, error: 'That product was not found.' };
  const barcode = typeof current.data.barcode === 'string' ? current.data.barcode : '';
  if (storedBarcodeMatches(barcode, input.code)) {
    return { ok: false, error: 'This barcode is already on this product' };
  }
  const appended = await admin.rpc('append_barcode_with_count', {
    row_id: input.rowId,
    code: input.code,
    count_label: input.countLabel,
  });
  if (appended.error) return { ok: false, error: 'Could not add that barcode.' };
  const result = typeof appended.data === 'string' ? appended.data : '';
  if (result === 'already_present') {
    const again = await admin.from('rating_records').select('barcode').eq('id', input.rowId).maybeSingle();
    const stored = typeof again.data?.barcode === 'string' ? again.data.barcode : '';
    if (storedBarcodeMatches(stored, input.code)) return { ok: false, error: 'This barcode is already on this product' };
    return { ok: false, error: 'That barcode is already on another product.' };
  }
  if (result !== 'filled' && result !== 'appended') {
    return { ok: false, error: 'Could not add that barcode.' };
  }
  const logged = await admin.from('barcode_link_log').insert({
    row_id: input.rowId,
    barcode: input.code,
    source: input.source,
    proposal_id: input.proposalId,
    user_id: input.actor,
  });
  if (logged.error) return { ok: false, error: 'The barcode was added, but the link log did not save.' };
  return { ok: true, result };
}
