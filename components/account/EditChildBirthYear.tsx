'use client';

import { useState } from 'react';
import { BottomSheetPortal, sheetBodyStyle, sheetFooterPad, sheetFooterStyle, sheetPanelStyle, useSheetFrame } from '@/components/app/BottomSheet';
import { updateChildBirthYear } from '@/lib/account/familyStore';

const GREEN = '#2d4a3e';

export default function EditChildBirthYear({
  userId,
  profileId,
  name,
  birthYear,
  onClose,
}: {
  userId: string;
  profileId: string;
  name: string;
  birthYear: number | null;
  onClose: () => void;
}) {
  const frame = useSheetFrame();
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(birthYear == null ? '' : String(birthYear));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const yearNumber = Number(year);
  const yearOk = /^\d{4}$/.test(year) && yearNumber >= thisYear - 17 && yearNumber <= thisYear;

  async function save() {
    if (!yearOk || saving) return;
    setSaving(true);
    setError(null);
    const ok = await updateChildBirthYear(userId, profileId, yearNumber);
    setSaving(false);
    if (!ok) {
      setError('Birth year could not be saved.');
      return;
    }
    onClose();
  }

  return (
    <BottomSheetPortal>
      <div className="kyr-bottom-sheet" style={{ ...sheetPanelStyle, background: '#fff', borderRadius: '18px 18px 0 0' }}>
        <div style={{ ...sheetBodyStyle, padding: '1.1rem 1rem 0' }}>
          <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#1a2e27' }}>Edit {name}</h2>
          <p style={{ margin: '8px 0 12px', color: '#5c675f', fontSize: '0.88rem' }}>Add a birth year so age labels can be checked. Grades stay the same.</p>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#3a433e' }}>
            Birth year
            <input
              value={year}
              onChange={(event) => setYear(event.target.value.replace(/\D/g, '').slice(0, 4))}
              inputMode="numeric"
              style={{ display: 'block', width: '100%', marginTop: 6, boxSizing: 'border-box', border: '1px solid #d7cebe', borderRadius: 10, padding: '0.7rem 0.75rem', fontSize: '1rem', fontFamily: 'inherit' }}
            />
          </label>
          {error ? <p style={{ margin: '8px 0 0', color: '#C62828', fontSize: '0.8rem' }}>{error}</p> : null}
        </div>
        <div style={{ ...sheetFooterStyle, padding: `0.4rem 1rem ${sheetFooterPad(frame.tabClearance, frame.keyboardInset)}` }}>
          <button data-sheet-submit="" type="button" disabled={!yearOk || saving} onClick={() => { void save(); }} style={{ width: '100%', marginTop: 12, background: yearOk && !saving ? GREEN : '#9aaf9c', color: '#fff', border: 0, borderRadius: 12, padding: '0.85rem', fontWeight: 750 }}>
            Save birth year
          </button>
          <button type="button" onClick={onClose} style={{ width: '100%', marginTop: 8, background: 'transparent', border: 0, color: GREEN, fontWeight: 650 }}>Cancel</button>
        </div>
      </div>
    </BottomSheetPortal>
  );
}
