'use client';

import { useState } from 'react';
import { BottomSheetPortal, sheetBodyStyle, sheetFooterPad, sheetFooterStyle, sheetPanelStyle, useSheetFrame } from '@/components/app/BottomSheet';
import { ownerCabinetName } from '@/lib/account/cabinetLinks';
import { renameOwnerCabinet } from '@/lib/account/familyStore';
import { normalizeProfileName } from '@/lib/account/profileName';

const GREEN = '#2d4a3e';

export default function EditOwnerCabinet({
  userId,
  profileId,
  name,
  onClose,
}: {
  userId: string;
  profileId: string;
  name: string;
  onClose: () => void;
}) {
  const frame = useSheetFrame();
  const current = ownerCabinetName(name);
  const [draft, setDraft] = useState(current ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = draft.trim();
  const canSave = trimmed === '' || Boolean(normalizeProfileName(draft));

  async function save() {
    if (!canSave || saving) return;
    setSaving(true);
    setError(null);
    const saved = await renameOwnerCabinet(userId, profileId, draft);
    setSaving(false);
    if (!saved) {
      setError('Could not save that name.');
      return;
    }
    onClose();
  }

  return (
    <BottomSheetPortal>
      <form
        className="kyr-bottom-sheet"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
        style={{ ...sheetPanelStyle, background: '#fff', borderRadius: '18px 18px 0 0' }}
      >
        <div style={{ ...sheetBodyStyle, padding: '1.1rem 1rem 0' }}>
          <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#1a2e27' }}>Edit {current ? `${current}'s Cabinet` : 'My Cabinet'}</h2>
          <p style={{ margin: '8px 0 12px', color: '#5c675f', fontSize: '0.88rem' }}>Use a name or nickname. Leave it blank to keep My Cabinet.</p>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#3a433e' }}>
            Name or nickname
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Brandon"
              autoComplete="nickname"
              style={{ display: 'block', width: '100%', marginTop: 6, boxSizing: 'border-box', border: '1px solid #d7cebe', borderRadius: 10, padding: '0.7rem 0.75rem', fontSize: '1rem', fontFamily: 'inherit' }}
            />
          </label>
          {trimmed && !normalizeProfileName(draft) ? (
            <p style={{ margin: '8px 0 0', color: '#C62828', fontSize: '0.8rem' }}>Use a name or initials, up to 40 characters.</p>
          ) : null}
          {error ? <p style={{ margin: '8px 0 0', color: '#C62828', fontSize: '0.8rem' }}>{error}</p> : null}
        </div>
        <div style={{ ...sheetFooterStyle, padding: `0.4rem 1rem ${sheetFooterPad(frame.tabClearance, frame.keyboardInset)}` }}>
          <button data-sheet-submit="" type="submit" disabled={!canSave || saving} style={{ width: '100%', marginTop: 12, background: canSave && !saving ? GREEN : '#9aaf9c', color: '#fff', border: 0, borderRadius: 12, padding: '0.85rem', fontWeight: 750 }}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" onClick={onClose} style={{ width: '100%', marginTop: 8, background: 'transparent', border: 0, color: GREEN, fontWeight: 650 }}>Cancel</button>
        </div>
      </form>
    </BottomSheetPortal>
  );
}
