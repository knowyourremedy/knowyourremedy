'use client';

import { useRef, useState } from 'react';
import { dogGrowingColumnsReady, updateDogProfile } from '@/lib/account/familyStore';
import GrowingDogCheckbox from '@/components/dog/GrowingDogCheckbox';
import { BottomSheetPortal, sheetBodyStyle, sheetFooterPad, sheetFooterStyle, sheetPanelStyle, useSheetFrame } from '@/components/app/BottomSheet';

export default function EditDogModal({
  userId,
  profileId,
  name,
  weightLbs,
  isGrowing = false,
  onClose,
}: {
  userId: string;
  profileId: string;
  name: string;
  weightLbs: number | null;
  isGrowing?: boolean;
  onClose: () => void;
}) {
  const [draftName, setDraftName] = useState(name);
  const [weight, setWeight] = useState(weightLbs != null ? String(weightLbs) : '');
  const [growing, setGrowing] = useState(isGrowing);
  const growingReady = dogGrowingColumnsReady();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingLock = useRef(false);
  const frame = useSheetFrame();
  const pounds = Number(weight);
  const canSave = draftName.trim().length > 0 && Number.isFinite(pounds) && pounds > 0 && !saving;

  return (
    <BottomSheetPortal>
      <form
        className="kyr-bottom-sheet"
        onSubmit={(event) => {
          event.preventDefault();
          if (savingLock.current || !canSave) return;
          savingLock.current = true;
          setSaving(true);
          void updateDogProfile(userId, profileId, draftName, pounds, growingReady ? growing : undefined).then((ok) => {
            savingLock.current = false;
            setSaving(false);
            if (!ok) {
              setError('Could not save that dog profile.');
              return;
            }
            onClose();
          });
        }}
        style={{ ...sheetPanelStyle, background: '#faf7f2', borderRadius: '18px 18px 0 0' }}
      >
        <div style={{ ...sheetBodyStyle, padding: '1rem 1rem 0' }}>
          <h2 style={{ margin: 0, color: '#1a2e27' }}>Edit {name}</h2>
          <label style={{ display: 'block', fontWeight: 700, fontSize: '0.82rem', marginTop: 12 }}>Dog&apos;s name</label>
          <input value={draftName} onChange={(event) => setDraftName(event.target.value)} style={{ width: '100%', boxSizing: 'border-box', marginTop: 4, borderRadius: 12, border: '1.5px solid #46627a', padding: '0.7rem' }} />
          <label style={{ display: 'block', fontWeight: 700, fontSize: '0.82rem', marginTop: 12 }}>Weight (lbs)</label>
          <input value={weight} onChange={(event) => setWeight(event.target.value)} inputMode="decimal" style={{ width: 120, borderRadius: 12, border: '1px solid #d4d1c5', padding: '0.7rem' }} />
          {growingReady ? <GrowingDogCheckbox checked={growing} onChange={setGrowing} /> : null}
          {error ? <p style={{ color: '#8a2a1f', fontSize: '0.8rem' }}>{error}</p> : null}
        </div>
        <div style={{ ...sheetFooterStyle, padding: `0.5rem 1rem ${sheetFooterPad(frame.tabClearance, frame.keyboardInset)}` }}>
          <button data-sheet-submit="" type="submit" disabled={!canSave} style={{ width: '100%', marginTop: 12, background: canSave ? '#46627a' : '#c0bdb1', color: '#fff', border: 0, borderRadius: 12, padding: '0.85rem', fontWeight: 750 }}>{saving ? 'Saving…' : 'Save'}</button>
          <button type="button" onClick={onClose} style={{ width: '100%', marginTop: 8, background: '#fff', border: '1px solid #d5ccb9', borderRadius: 12, padding: '0.75rem', fontWeight: 700 }}>Cancel</button>
        </div>
      </form>
    </BottomSheetPortal>
  );
}
