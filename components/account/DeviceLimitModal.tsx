'use client';

const GREEN = '#2d4a3e';

export default function DeviceLimitModal({
  oldestLabel,
  onContinue,
  onCancel,
}: {
  oldestLabel: string;
  onContinue: () => void;
  onCancel: () => void;
}) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(26,46,39,0.4)', zIndex: 90, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ width: '100%', maxWidth: 380, background: '#fff', borderRadius: 16, padding: '1.1rem' }}>
        <p style={{ margin: 0, color: '#1a2e27', lineHeight: 1.45 }}>
          You already have 3 devices signed in. Sign out your oldest device ({oldestLabel}) to continue.
        </p>
        <button type="button" onClick={onContinue} style={{ width: '100%', marginTop: 14, background: GREEN, color: '#fff', border: 0, borderRadius: 12, padding: '0.75rem', fontWeight: 700 }}>
          Sign out oldest & continue
        </button>
        <button type="button" onClick={onCancel} style={{ width: '100%', marginTop: 8, background: 'transparent', border: 0, color: GREEN, fontWeight: 650 }}>
          Cancel
        </button>
      </div>
    </div>
  );
}
