'use client';

import { useRef, useState } from 'react';
import { BottomSheetPortal, sheetBodyStyle, sheetFooterPad, sheetFooterStyle, sheetPanelStyle, useSheetFrame } from '@/components/app/BottomSheet';
import { deleteHouseholdCabinet } from '@/lib/account/deleteHouseholdCabinet';

export default function DeleteCabinetSheet({
  profileId,
  name,
  onClose,
  onDeleted,
}: {
  profileId: string;
  name: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const frame = useSheetFrame();
  const savingLock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmDelete() {
    if (savingLock.current) return;
    savingLock.current = true;
    setBusy(true);
    setError(null);
    const ok = await deleteHouseholdCabinet(profileId);
    if (!ok) {
      savingLock.current = false;
      setBusy(false);
      setError('That Cabinet could not be deleted.');
      return;
    }
    onDeleted();
  }

  return (
    <BottomSheetPortal>
      <div className="kyr-bottom-sheet" style={{ ...sheetPanelStyle, background: '#fff', borderRadius: '18px 18px 0 0' }}>
        <div style={{ ...sheetBodyStyle, padding: '1.1rem 1rem 0', textAlign: 'center' }}>
          <div aria-hidden="true" style={{ width: 44, height: 44, margin: '0 auto 10px', borderRadius: '50%', background: '#fdecea', color: '#c0392b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M5 7h14M10 7V5h4v2M8 7l.7 12h6.6L16 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#1a2e27' }}>Delete {name}&apos;s Cabinet?</h2>
          <p style={{ margin: '8px 0 0', color: '#4d5c56', fontSize: '0.88rem', lineHeight: 1.4 }}>
            This removes {name}&apos;s profile and everything saved in {name}&apos;s Cabinet. This cannot be undone.
          </p>
          {error ? <p style={{ color: '#8a2a1f', fontSize: '0.8rem' }}>{error}</p> : null}
        </div>
        <div style={{ ...sheetFooterStyle, padding: `0.6rem 1rem ${sheetFooterPad(frame.tabClearance, frame.keyboardInset)}` }}>
          <button data-sheet-submit="" type="button" disabled={busy} onClick={() => { void confirmDelete(); }} style={{ width: '100%', background: '#c0392b', color: '#fff', border: 0, borderRadius: 12, padding: '0.85rem', fontWeight: 750 }}>
            {busy ? 'Deleting…' : 'Delete Cabinet'}
          </button>
          <button type="button" onClick={onClose} style={{ width: '100%', marginTop: 8, background: 'transparent', border: 0, color: '#2d4a3e', fontWeight: 650 }}>Cancel</button>
        </div>
      </div>
    </BottomSheetPortal>
  );
}
