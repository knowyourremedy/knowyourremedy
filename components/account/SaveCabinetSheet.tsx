'use client';

import { useState } from 'react';
import { BottomSheetPortal, sheetBodyStyle, sheetFooterPad, sheetFooterStyle, sheetPanelStyle, useSheetFrame } from '@/components/app/BottomSheet';
import { cabinetVerdictStyle } from '@/lib/scan/cabinetShelves';
import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import { SaveAgePill } from '@/components/account/ChildAgeNotice';

const GREEN = '#2d4a3e';
const GOLD = '#F5B301';

export type SaveCabinetChoice = {
  id: string;
  name: string;
  weightLbs?: number | null;
  verdict?: Verdict | null;
  notRated?: boolean;
  ageWarn?: string | null;
};

export default function SaveCabinetSheet({
  cabinets,
  initialIds,
  onSave,
  onAddMember,
  onCancel,
  dog = false,
}: {
  cabinets: SaveCabinetChoice[];
  initialIds?: string[];
  onSave: (ids: string[]) => void;
  onAddMember: () => void;
  onCancel: () => void;
  dog?: boolean;
}) {
  const accent = dog ? '#46627a' : GREEN;
  const [picked, setPicked] = useState<string[]>(initialIds && initialIds.length > 0 ? initialIds : (cabinets[0] ? [cabinets[0].id] : []));
  const frame = useSheetFrame();
  const count = picked.length;
  const label = count === 0 ? 'Remove from Cabinets' : count === 1 ? 'Save to 1 Cabinet' : `Save to ${count} Cabinets`;

  function toggle(id: string) {
    setPicked((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  return (
    <BottomSheetPortal>
      <div className="kyr-bottom-sheet" style={{ ...sheetPanelStyle, background: '#fff', borderRadius: '18px 18px 0 0' }}>
        <div style={{ ...sheetBodyStyle, padding: '1.1rem 1rem 0' }}>
          <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#1a2e27' }}>Save to which Cabinet?</h2>
          <p style={{ margin: '6px 0 12px', color: '#5c675f', fontSize: '0.88rem' }}>Pick one or more — save in a tap.</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {cabinets.map((cabinet) => {
              const on = picked.includes(cabinet.id);
              const chip = dog ? cabinetVerdictStyle(cabinet.verdict ?? null, Boolean(cabinet.notRated)) : null;
              const note = dog && chip && chip.label !== 'Clean' && (chip.label === 'Usable' || chip.label === 'Not clean') && cabinet.weightLbs != null
                ? `${chip.label} for ${cabinet.name} at ${cabinet.weightLbs} lbs`
                : null;
              return (
                <button key={cabinet.id} type="button" onClick={() => toggle(cabinet.id)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, border: `1.5px solid ${on ? accent : '#e4ddd2'}`, background: on ? (dog ? '#e6edf2' : '#f4f7f2') : '#fff', borderRadius: 12, padding: '0.75rem 0.8rem', color: '#1a2e27', fontWeight: 650, textAlign: 'left' }}>
                  {dog ? (
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', overflowWrap: 'anywhere' }}>{cabinet.name}&apos;s Cabinet 🐾{cabinet.weightLbs != null ? ` · ${cabinet.weightLbs} lbs` : ''}</span>
                      {note ? <span style={{ display: 'block', marginTop: 2, color: chip?.label === 'Not clean' ? '#8f2a24' : '#4a3b1f', fontSize: '0.72rem', fontWeight: 650 }}>{note}</span> : null}
                    </span>
                  ) : (
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block' }}>{cabinet.name === 'My' ? 'My Cabinet' : `${cabinet.name}'s Cabinet`}</span>
                      {cabinet.ageWarn ? <span style={{ display: 'block', marginTop: 4 }}><SaveAgePill name={cabinet.ageWarn} /></span> : null}
                    </span>
                  )}
                  {chip ? <span style={{ flexShrink: 0, background: chip.background, color: chip.color, border: `1px solid ${chip.border}`, borderRadius: 999, padding: '3px 8px', fontSize: '0.68rem', fontWeight: 750 }}>{chip.label}</span> : null}
                  <span aria-hidden="true">{on ? '✓' : ''}</span>
                </button>
              );
            })}
          </div>
          {dog ? null : <button type="button" onClick={onAddMember} style={{ marginTop: 10, background: 'transparent', border: 0, color: GREEN, fontWeight: 700 }}>+ Add family member</button>}
        </div>
        <div style={{ ...sheetFooterStyle, padding: `0.4rem 1rem ${sheetFooterPad(frame.tabClearance, frame.keyboardInset)}` }}>
          <button data-sheet-submit="" type="button" onClick={() => onSave(picked)} style={{ width: '100%', marginTop: 12, background: accent, color: '#fff', border: 0, borderRadius: 12, padding: '0.85rem', fontWeight: 750, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <span aria-hidden="true" style={{ color: GOLD }}>★</span>
            {label}
          </button>
          <button type="button" onClick={onCancel} style={{ width: '100%', marginTop: 8, background: 'transparent', border: 0, color: GREEN, fontWeight: 650 }}>Cancel</button>
          <p style={{ margin: '8px 0 0', textAlign: 'center', fontSize: '0.72rem', color: '#6b756f' }}>Saves straight to your Cabinet when you only have 1.</p>
        </div>
      </div>
    </BottomSheetPortal>
  );
}
