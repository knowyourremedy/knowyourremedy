'use client';

import { useState } from 'react';
import { BottomSheetPortal, sheetBodyStyle, sheetFooterPad, sheetFooterStyle, sheetPanelStyle, useSheetFrame } from '@/components/app/BottomSheet';
import { renameFamilyProfile, updateChildBirth } from '@/lib/account/familyStore';
import { childBirthUnder18 } from '@/lib/account/childAge';
import { normalizeProfileName } from '@/lib/account/profileName';

const GREEN = '#2d4a3e';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function EditChildBirthYear({
  userId,
  profileId,
  name,
  birthYear,
  birthMonth,
  onClose,
}: {
  userId: string;
  profileId: string;
  name: string;
  birthYear: number | null;
  birthMonth?: number | null;
  onClose: () => void;
}) {
  const frame = useSheetFrame();
  const thisYear = new Date().getFullYear();
  const [draftName, setDraftName] = useState(name);
  const [year, setYear] = useState(birthYear == null ? '' : String(birthYear));
  const [month, setMonth] = useState(birthMonth == null ? '' : String(birthMonth));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const yearNumber = Number(year);
  const monthNumber = month === '' ? null : Number(month);
  const nameOk = Boolean(normalizeProfileName(draftName));
  const yearOk = year === '' ? monthNumber == null : (/^\d{4}$/.test(year) && childBirthUnder18(yearNumber, monthNumber));
  const canSave = nameOk && yearOk;

  async function save() {
    if (!canSave || saving) return;
    setSaving(true);
    setError(null);
    const renamed = await renameFamilyProfile(userId, profileId, draftName);
    if (!renamed) {
      setSaving(false);
      setError('Could not save that name.');
      return;
    }
    if (year !== '') {
      const ok = await updateChildBirth(userId, profileId, yearNumber, monthNumber);
      if (!ok) {
        setSaving(false);
        setError('Birth month and year could not be saved.');
        return;
      }
    }
    setSaving(false);
    onClose();
  }

  return (
    <BottomSheetPortal>
      <div className="kyr-bottom-sheet" style={{ ...sheetPanelStyle, background: '#fff', borderRadius: '18px 18px 0 0' }}>
        <div style={{ ...sheetBodyStyle, padding: '1.1rem 1rem 0' }}>
          <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#1a2e27' }}>Edit {name}</h2>
          <p style={{ margin: '8px 0 12px', color: '#5c675f', fontSize: '0.88rem' }}>Use a name or nickname. Add a birth month and year so age labels can be checked. Grades stay the same.</p>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#3a433e', marginBottom: 12 }}>
            Name or nickname
            <input
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              autoComplete="nickname"
              style={{ display: 'block', width: '100%', marginTop: 6, boxSizing: 'border-box', border: '1px solid #d7cebe', borderRadius: 10, padding: '0.7rem 0.75rem', fontSize: '1rem', fontFamily: 'inherit' }}
            />
          </label>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#3a433e' }}>
            Birth month and year
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 6 }}>
              <select aria-label="Birth month" value={month} onChange={(event) => setMonth(event.target.value)} style={{ width: '100%', boxSizing: 'border-box', border: '1px solid #d7cebe', borderRadius: 10, padding: '0.7rem 0.75rem', fontSize: '1rem', background: '#fff', fontFamily: 'inherit' }}>
                <option value="">Month</option>
                {MONTHS.map((label, index) => <option key={label} value={String(index + 1)}>{label}</option>)}
              </select>
              <select aria-label="Birth year" value={year} onChange={(event) => setYear(event.target.value)} style={{ width: '100%', boxSizing: 'border-box', border: '1px solid #d7cebe', borderRadius: 10, padding: '0.7rem 0.75rem', fontSize: '1rem', background: '#fff', fontFamily: 'inherit' }}>
                <option value="">Year</option>
                {Array.from({ length: 19 }, (_, index) => thisYear - index).map((value) => <option key={value} value={String(value)}>{value}</option>)}
              </select>
            </div>
          </label>
          {error ? <p style={{ margin: '8px 0 0', color: '#C62828', fontSize: '0.8rem' }}>{error}</p> : null}
        </div>
        <div style={{ ...sheetFooterStyle, padding: `0.4rem 1rem ${sheetFooterPad(frame.tabClearance, frame.keyboardInset)}` }}>
          <button data-sheet-submit="" type="button" disabled={!canSave || saving} onClick={() => { void save(); }} style={{ width: '100%', marginTop: 12, background: canSave && !saving ? GREEN : '#9aaf9c', color: '#fff', border: 0, borderRadius: 12, padding: '0.85rem', fontWeight: 750 }}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" onClick={onClose} style={{ width: '100%', marginTop: 8, background: 'transparent', border: 0, color: GREEN, fontWeight: 650 }}>Cancel</button>
        </div>
      </div>
    </BottomSheetPortal>
  );
}
