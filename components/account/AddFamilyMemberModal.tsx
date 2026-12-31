'use client';

import { useMemo, useRef, useState } from 'react';
import { ensureOwnerCabinet, refreshFamily } from '@/lib/account/familyStore';
import { supabase } from '@/lib/supabase';
import { missingRelation } from '@/lib/account/devices';
import { BottomSheetPortal, sheetBodyStyle, sheetFooterPad, sheetFooterStyle, sheetPanelStyle, useSheetFrame } from '@/components/app/BottomSheet';
import { childBirthUnder18 } from '@/lib/account/childAge';

const GREEN = '#2d4a3e';

export type HouseholdProfile = {
  id?: string;
  relationship?: string | null;
};

export function adultCount(profiles: readonly HouseholdProfile[]): number {
  const extras = profiles.filter((profile) => profile.relationship !== 'child' && profile.relationship !== 'self' && profile.relationship !== 'dog').length;
  return 1 + extras;
}

export function kidCount(profiles: readonly HouseholdProfile[]): number {
  return profiles.filter((profile) => profile.relationship === 'child').length;
}

export default function AddFamilyMemberModal({
  userId,
  profiles,
  masterExempt = false,
  onClose,
  onSaved,
}: {
  userId: string;
  profiles: readonly HouseholdProfile[];
  masterExempt?: boolean;
  onClose: () => void;
  onSaved: (profileId: string | null) => void;
}) {
  const adults = adultCount(profiles);
  const kids = kidCount(profiles);
  const adultFull = !masterExempt && adults >= 2;
  const [kind, setKind] = useState<'adult' | 'child'>(adultFull ? 'child' : 'adult');
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('spouse');
  const [birthYear, setBirthYear] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const year = birthYear.trim();
  const yearNumber = Number(year);
  const thisYear = new Date().getFullYear();
  const monthNumber = birthMonth === '' ? null : Number(birthMonth);
  const yearOk = year === '' ? monthNumber == null : (
    /^\d{4}$/.test(year)
    && (kind === 'child'
      ? childBirthUnder18(yearNumber, monthNumber)
      : yearNumber >= 1900 && yearNumber <= thisYear)
  );
  const canSave = name.trim().length > 0 && yearOk && (kind === 'adult' ? !adultFull : consent) && !saving;
  const cta = name.trim() ? `Create ${name.trim()}'s Cabinet` : "Create this Cabinet";

  const caption = useMemo(
    () => 'Up to 2 adults (18+) and unlimited kids under 18. Applies to all accounts, including founders.',
    [],
  );
  const frame = useSheetFrame();
  const savingLock = useRef(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (savingLock.current || !canSave) return;
    savingLock.current = true;
    setSaving(true);
    setError(null);
    const birth = year === '' ? null : Number(year);
    const row = {
      user_id: userId,
      name: name.trim(),
      relationship: kind === 'child' ? 'child' : relationship,
      birth_year: birth,
      birth_month: kind === 'child' && birth != null && monthNumber != null ? monthNumber : null,
      parent_consent_at: kind === 'child' ? new Date().toISOString() : null,
    };
    try {
      await ensureOwnerCabinet(userId);
      if (masterExempt) {
        const session = await supabase.auth.getSession();
        const token = session.data.session?.access_token;
        const response = await fetch('/api/account/family', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token ?? ''}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: row.name,
            relationship: row.relationship,
            birthYear: birth,
            birthMonth: row.birth_month,
            parentConsent: kind === 'child',
          }),
        });
        const body = await response.json().catch(() => ({})) as { id?: string; error?: string };
        if (!response.ok) throw new Error(body.error || 'Cabinet could not be created.');
        await refreshFamily(userId);
        onSaved(body.id ?? null);
        return;
      }
      let inserted = await supabase.from('family_profiles').insert(row).select('id').single();
      if (inserted.error && /birth_month/.test(inserted.error.message)) {
        const { birth_month: _month, ...withoutMonth } = row;
        inserted = await supabase.from('family_profiles').insert(withoutMonth).select('id').single();
      }
      if (inserted.error && missingRelation(inserted.error)) {
        inserted = await supabase.from('family_profiles').insert({
          user_id: userId,
          name: row.name,
          relationship: row.relationship,
        }).select('id').single();
      }
      if (inserted.error) throw new Error(inserted.error.message);
      await refreshFamily(userId);
      onSaved(typeof inserted.data?.id === 'string' ? inserted.data.id : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cabinet could not be created.');
    } finally {
      savingLock.current = false;
      setSaving(false);
    }
  }

  return (
    <BottomSheetPortal>
      <form className="kyr-bottom-sheet" onSubmit={(event) => { void save(event); }} style={{ ...sheetPanelStyle, background: '#fff', borderRadius: '18px 18px 0 0' }}>
        <div style={{ ...sheetBodyStyle, padding: '1.1rem 1rem 0' }}>
        <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#1a2e27' }}>Add family member</h2>
        <div style={{ marginTop: 12, background: '#f4f7f2', border: '1px solid #d7e3d6', borderRadius: 12, padding: '0.75rem' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ background: '#fff', borderRadius: 999, padding: '4px 10px', fontSize: '0.78rem', fontWeight: 700, color: GREEN }}>Adults: {adults} of 2</span>
            <span style={{ background: '#fff', borderRadius: 999, padding: '4px 10px', fontSize: '0.78rem', fontWeight: 700, color: GREEN }}>Kids: {kids} added</span>
          </div>
          <p style={{ margin: '8px 0 0', fontSize: '0.78rem', color: '#4d5c56', lineHeight: 1.4 }}>{caption}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button type="button" disabled={adultFull} onClick={() => setKind('adult')} style={toggleStyle(kind === 'adult', adultFull)}>
            Adult (18+){adultFull ? ' · 2 of 2 used' : ''}
          </button>
          <button type="button" onClick={() => setKind('child')} style={toggleStyle(kind === 'child', false)}>
            Child (under 18)
          </button>
        </div>
        <label style={labelStyle}>First name or nickname</label>
        <input value={name} onChange={(event) => setName(event.target.value)} style={inputStyle} required />
        {kind === 'adult' ? (
          <>
            <label style={labelStyle}>Relationship</label>
            <select value={relationship} onChange={(event) => setRelationship(event.target.value)} style={inputStyle}>
              <option value="spouse">Spouse / partner</option>
              <option value="parent">Parent</option>
              <option value="sibling">Sibling</option>
              <option value="other">Other</option>
            </select>
          </>
        ) : null}
        {kind === 'child' ? (
          <>
            <label style={labelStyle}>Birth month and year (optional)</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <select aria-label="Birth month" value={birthMonth} onChange={(event) => setBirthMonth(event.target.value)} style={inputStyle}>
                <option value="">Month</option>
                {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((label, index) => (
                  <option key={label} value={String(index + 1)}>{label}</option>
                ))}
              </select>
              <select aria-label="Birth year" value={birthYear} onChange={(event) => setBirthYear(event.target.value)} style={inputStyle}>
                <option value="">Year</option>
                {Array.from({ length: 19 }, (_, index) => thisYear - index).map((value) => (
                  <option key={value} value={String(value)}>{value}</option>
                ))}
              </select>
            </div>
          </>
        ) : (
          <>
            <label style={labelStyle}>Birth year (optional)</label>
            <input value={birthYear} onChange={(event) => setBirthYear(event.target.value)} inputMode="numeric" placeholder="YYYY" style={inputStyle} />
          </>
        )}
        {kind === 'child' ? (
          <>
            <p style={{ margin: '10px 0 0', background: '#f7f4ee', borderRadius: 10, padding: '0.7rem', fontSize: '0.8rem', color: '#3d4a45', lineHeight: 1.45 }}>
              This only creates a Cabinet folder on your adult account — never a separate login, and never used for dosing.
            </p>
            <label style={{ display: 'flex', gap: 8, marginTop: 10, fontSize: '0.78rem', color: '#1a2e27', lineHeight: 1.4 }}>
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
              <span>I am this child&apos;s parent or legal guardian, this Cabinet is only for my own household notes, and I will check the physical bottle and consult a doctor or pharmacist before giving any medicine.</span>
            </label>
          </>
        ) : null}
        {error ? <p style={{ color: '#8a2a1f', fontSize: '0.8rem' }}>{error}</p> : null}
        </div>
        <div style={{ ...sheetFooterStyle, padding: `0.4rem 1rem ${sheetFooterPad(frame.tabClearance, frame.keyboardInset)}` }}>
        <button data-sheet-submit="" type="submit" disabled={!canSave} style={{ width: '100%', marginTop: 14, background: canSave ? GREEN : '#c0bdb1', color: '#fff', border: 0, borderRadius: 12, padding: '0.8rem', fontWeight: 700 }}>
          {saving ? 'Creating…' : cta}
        </button>
        <button type="button" onClick={onClose} style={{ width: '100%', marginTop: 8, background: 'transparent', border: 0, color: GREEN, fontWeight: 650 }}>Cancel</button>
        <p style={{ margin: '8px 0 0', textAlign: 'center', fontSize: '0.72rem', color: '#6b756f' }}>Household use only · up to 3 signed-in devices per account.</p>
        </div>
      </form>
    </BottomSheetPortal>
  );
}

function toggleStyle(on: boolean, disabled: boolean): React.CSSProperties {
  return {
    flex: 1,
    borderRadius: 999,
    border: `1.5px solid ${on ? GREEN : '#d5ccb9'}`,
    background: on ? '#e7efe9' : '#fff',
    color: disabled ? '#9aa39e' : GREEN,
    padding: '0.55rem 0.4rem',
    fontWeight: 700,
    fontSize: '0.78rem',
  };
}

const labelStyle: React.CSSProperties = { display: 'block', marginTop: 12, marginBottom: 4, fontSize: '0.75rem', fontWeight: 700, color: '#3a3a3a' };
const inputStyle: React.CSSProperties = { width: '100%', boxSizing: 'border-box', border: '1px solid #d4d1c5', borderRadius: 10, padding: '0.65rem 0.7rem', fontSize: '1rem' };
