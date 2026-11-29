'use client';

import { VERDICT_COLORS, VERDICT_LABELS, VERDICT_SUBLINES, VERDICT_TYPE_COLORS } from '@/lib/clean-picks/verdictLabels';
import type { CleanPickRow } from '@/lib/clean-picks/supabaseCleanPicks';

type Props = {
  pick: CleanPickRow;
};

export default function PickCard({ pick }: Props) {
  return (
    <div style={{
      background: '#fff',
      border: '1px solid #e8e0d0',
      borderRadius: '12px',
      overflow: 'hidden',
      marginBottom: '1rem',
    }}>
      <div style={{ height: '6px', background: '#2d4a3e' }}></div>

      <div style={{ padding: '1.1rem 1.25rem' }}>
        <div style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '12px',
          marginBottom: '8px',
        }}>
          <div style={{
            fontSize: '1.1rem',
            fontWeight: 600,
            color: '#1a2e27',
          }}>
            {pick.name}
          </div>
          {pick.verdict === 'caution' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px', flexShrink: 0 }}>
              <span style={{
                fontSize: '0.7rem',
                fontWeight: 600,
                padding: '4px 10px',
                borderRadius: '6px',
                background: VERDICT_COLORS.caution,
                color: VERDICT_TYPE_COLORS.caution,
                whiteSpace: 'nowrap',
              }}>
                {VERDICT_LABELS.caution}
              </span>
              {VERDICT_SUBLINES.caution && (
                <span style={{
                  fontSize: '0.65rem',
                  fontWeight: 500,
                  color: VERDICT_COLORS.caution,
                  whiteSpace: 'nowrap',
                }}>
                  {VERDICT_SUBLINES.caution}
                </span>
              )}
            </div>
          )}
        </div>

        <div style={{
          background: '#faf7f2',
          borderLeft: '3px solid #2d4a3e',
          padding: '0.75rem 1rem',
          fontSize: '0.88rem',
          color: '#2a3a34',
          lineHeight: 1.6,
          borderRadius: '0 6px 6px 0',
        }}>
          <span style={{ fontWeight: 600, color: '#2d4a3e' }}>Why this pick:</span> {pick.why}
        </div>
      </div>
    </div>
  );
}
