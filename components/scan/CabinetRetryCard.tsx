'use client';

export default function CabinetRetryCard({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      style={{
        minHeight: '60vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#faf7f2',
        padding: '2rem 1.25rem',
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 320,
          background: '#faf7f2',
          border: '1px solid #e4ddd2',
          borderRadius: 16,
          padding: '1.15rem 1rem 1.05rem',
          textAlign: 'center',
          boxShadow: '0 8px 24px rgba(45,74,62,0.06)',
        }}
      >
        <p style={{ margin: 0, color: '#1a2e27', fontWeight: 700, fontSize: '1.05rem', lineHeight: 1.35 }}>
          This screen could not load.
        </p>
        <p style={{ margin: '0.45rem 0 0', color: '#5c574e', fontSize: '0.92rem', lineHeight: 1.4 }}>
          Try again. Your Cabinet is still saved.
        </p>
        <button
          type="button"
          onClick={onRetry}
          style={{
            marginTop: '0.9rem',
            minHeight: 44,
            height: 44,
            padding: '0 22px',
            border: 0,
            borderRadius: 999,
            background: '#2d4a3e',
            color: '#fff',
            fontWeight: 700,
            fontSize: '0.95rem',
            fontFamily: 'inherit',
          }}
        >
          Try again
        </button>
      </div>
    </div>
  );
}
