'use client';

import { useEffect, useRef, useState } from 'react';
import { chooseFamilyProfile, createDogProfile, dogGrowingColumnsReady, refreshFamilyUntilPresent } from '@/lib/account/familyStore';
import GrowingDogCheckbox from '@/components/dog/GrowingDogCheckbox';
import { BottomSheetPortal, claimAddDogSheet, releaseAddDogSheet, sheetBodyStyle, sheetFooterPad, sheetFooterStyle, sheetPanelStyle, useSheetFrame } from '@/components/app/BottomSheet';

const DOG = '#46627a';

export default function AddDogModal({
  userId,
  onClose,
  onSaved,
}: {
  userId: string;
  onClose: () => void;
  onSaved: (profileId: string | null, name: string) => void;
}) {
  const [name, setName] = useState('');
  const [weight, setWeight] = useState('');
  const [growing, setGrowing] = useState(false);
  const growingReady = dogGrowingColumnsReady();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheetOwner] = useState(() => Symbol('add-dog-sheet'));
  const claimed = claimAddDogSheet(sheetOwner);
  const savingLock = useRef(false);
  const frame = useSheetFrame();
  const pounds = Number(weight);
  const canSave = name.trim().length > 0 && Number.isFinite(pounds) && pounds > 0 && !saving;
  const cta = name.trim() ? `Create ${name.trim()}'s Cabinet` : "Create this dog's Cabinet";

  useEffect(() => {
    return () => releaseAddDogSheet(sheetOwner);
  }, [sheetOwner]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (savingLock.current || !canSave) return;
    savingLock.current = true;
    setSaving(true);
    setError(null);
    const inserted = await createDogProfile(userId, name.trim(), pounds, growing);
    if (!inserted.id) {
      savingLock.current = false;
      setSaving(false);
      setError(inserted.error?.includes('weight_lbs')
        ? 'Dog weight needs the dog profile update before a Cabinet can be created.'
        : (inserted.error || 'Dog Cabinet could not be created.'));
      return;
    }
    const newId = inserted.id;
    const dogName = name.trim();
    onSaved(newId, dogName);
    await refreshFamilyUntilPresent(userId, newId);
    chooseFamilyProfile(newId);
  }

  if (!claimed) return null;

  return (
    <BottomSheetPortal>
      <form className="kyr-bottom-sheet" onSubmit={(event) => { void save(event); }} style={{ ...sheetPanelStyle, background: '#faf7f2', borderRadius: '18px 18px 0 0' }}>
        <div style={{ ...sheetBodyStyle, padding: '1rem 1rem 0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, color: '#1a2e27', fontSize: '1.25rem' }}>Add a dog</h2>
            <button type="button" onClick={onClose} aria-label="Close" style={{ width: 32, height: 32, borderRadius: '50%', border: '1px solid #d5ccb9', background: '#fff' }}>×</button>
          </div>
          <p style={{ color: '#4d5c56', fontSize: '0.88rem', lineHeight: 1.4 }}>Your dog gets its own Cabinet, separate from Add member. Dog grades use your dog&apos;s weight when a dose limit applies.</p>
          <label style={{ display: 'block', fontWeight: 700, fontSize: '0.82rem', marginTop: 8 }}>Dog&apos;s name</label>
          <input value={name} onChange={(event) => setName(event.target.value)} style={{ width: '100%', boxSizing: 'border-box', marginTop: 4, borderRadius: 12, border: '1.5px solid #46627a', padding: '0.7rem' }} />
          <label style={{ display: 'block', fontWeight: 700, fontSize: '0.82rem', marginTop: 12 }}>Weight (lbs)</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input value={weight} onChange={(event) => setWeight(event.target.value)} inputMode="decimal" style={{ width: 120, borderRadius: 12, border: '1px solid #d4d1c5', padding: '0.7rem' }} />
            <span>lbs</span>
          </div>
          <p style={{ color: '#6b756f', fontSize: '0.75rem' }}>Needed for dose limits. You can update it as {name.trim() || 'your dog'} grows.</p>
          {growingReady ? <GrowingDogCheckbox checked={growing} onChange={setGrowing} /> : null}
          {error ? <p style={{ color: '#8a2a1f', fontSize: '0.8rem' }}>{error}</p> : null}
        </div>
        <div style={{ ...sheetFooterStyle, padding: `0.5rem 1rem ${sheetFooterPad(frame.tabClearance, frame.keyboardInset)}` }}>
          <button data-sheet-submit="" type="submit" disabled={!canSave} style={{ width: '100%', marginTop: 8, background: canSave ? DOG : '#c0bdb1', color: '#fff', border: 0, borderRadius: 12, padding: '0.85rem', fontWeight: 750 }}>{saving ? 'Creating…' : cta}</button>
          <p style={{ textAlign: 'center', color: '#6b756f', fontSize: '0.75rem' }}>Next: a short note about dog grades.</p>
        </div>
      </form>
    </BottomSheetPortal>
  );
}
