'use client';

import { useState } from 'react';
import { Paw } from '@/components/dog/DogStrip';
import { dogWeightRelativeTime } from '@/lib/account/dogWeightCheckIn';

const DOG = '#46627a';

export default function DogWeightCheckInCard({
  name,
  weightLbs,
  weightUpdatedAt,
  onUpdate,
  onSameWeight,
  onDismiss,
}: {
  name: string;
  weightLbs: number;
  weightUpdatedAt: string;
  onUpdate: (weightLbs: number) => Promise<boolean>;
  onSameWeight: () => Promise<boolean>;
  onDismiss: () => void;
}) {
  const [draft, setDraft] = useState(String(weightLbs));
  const [busy, setBusy] = useState(false);
  const pounds = Number(draft);
  const canUpdate = Number.isFinite(pounds) && pounds > 0 && !busy;

  return (
    <div style={{
      marginTop: 10,
      background: '#e7eef3',
      border: '1px solid #c9d6e0',
      borderRadius: 14,
      padding: '0.75rem 0.8rem',
      color: '#2b4254',
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <Paw size={18} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontWeight: 750, fontSize: '0.92rem' }}>Has {name}&apos;s weight changed?</p>
          <p style={{ margin: '3px 0 0', fontSize: '0.75rem', color: '#5b6f7e' }}>
            Last updated {weightLbs} lbs · {dogWeightRelativeTime(weightUpdatedAt)}
          </p>
        </div>
        <button type="button" aria-label="Dismiss" onClick={onDismiss} style={{ width: 28, height: 28, borderRadius: '50%', border: '1px solid #c9d6e0', background: '#fff', color: DOG }}>×</button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          inputMode="decimal"
          aria-label="Weight in pounds"
          style={{ width: 72, borderRadius: 10, border: '1px solid #c9d6e0', padding: '0.45rem 0.5rem', background: '#fff' }}
        />
        <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>lbs</span>
        <button
          type="button"
          disabled={!canUpdate}
          onClick={() => {
            if (!canUpdate) return;
            setBusy(true);
            void onUpdate(pounds).finally(() => setBusy(false));
          }}
          style={{ marginLeft: 'auto', background: canUpdate ? DOG : '#c0bdb1', color: '#fff', border: 0, borderRadius: 10, padding: '0.45rem 0.75rem', fontWeight: 750 }}
        >
          Update
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void onSameWeight().finally(() => setBusy(false));
          }}
          style={{ background: 'transparent', border: 0, color: DOG, fontWeight: 700, fontSize: '0.78rem' }}
        >
          Same weight
        </button>
      </div>
    </div>
  );
}
