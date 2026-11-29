'use client';

const CANVAS = '#faf7f2';

export default function HomeScreen({
  onScan,
  cameraError,
}: {
  onScan: () => void;
  cameraError: string | null;
}) {
  return (
    <button
      type="button"
      onClick={onScan}
      aria-label="Tap to scan"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        minHeight: '100%',
        background: CANVAS,
        border: 'none',
        padding: '2rem 1.2rem 5rem',
        cursor: 'pointer',
        fontFamily: 'var(--font-inter), sans-serif',
      }}
    >
      <h1 style={{
        fontFamily: 'var(--font-playfair), Georgia, serif',
        fontSize: '1.7rem',
        fontWeight: 700,
        color: '#1a2e27',
        margin: 0,
        letterSpacing: '-0.02em',
      }}>
        Know Your Remedy
      </h1>
      <div style={{
        marginTop: '0.85rem',
        fontSize: '1.05rem',
        fontWeight: 600,
        color: '#2d4a3e',
      }}>
        Tap to scan
      </div>
      {cameraError ? (
        <p style={{
          margin: '1rem 0 0',
          maxWidth: 280,
          fontSize: '0.88rem',
          lineHeight: 1.45,
          color: '#5a635e',
          fontWeight: 500,
        }}>
          {cameraError}
        </p>
      ) : null}
    </button>
  );
}
