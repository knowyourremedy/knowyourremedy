'use client';

const RING = `
@keyframes kyr-load-spin { to { transform: rotate(360deg); } }
.kyr-load-ring {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 3px solid #e4efe8;
  border-top-color: #2d4a3e;
  animation: kyr-load-spin 0.9s linear infinite;
}
`;

export default function BrandLoadingScreen({
  subtitle,
  fill = false,
}: {
  subtitle?: string;
  fill?: boolean;
}) {
  return (
    <div style={{
      minHeight: '60vh',
      height: fill ? '100%' : undefined,
      flex: fill ? 1 : undefined,
      width: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#faf7f2',
      padding: '2.5rem 1.25rem',
      boxSizing: 'border-box',
    }}>
      <style>{RING}</style>
      <div style={{ textAlign: 'center' }}>
        <div style={{ position: 'relative', width: 168, height: 168, margin: '0 auto' }}>
          <div className="kyr-load-ring" aria-hidden="true" />
          <img
            src="/kyr-home-logo.png"
            alt="Know Your Remedy"
            width={534}
            height={541}
            style={{
              position: 'absolute',
              inset: 18,
              width: 'calc(100% - 36px)',
              height: 'calc(100% - 36px)',
              objectFit: 'contain',
            }}
          />
        </div>
        <p style={{
          margin: '1.15rem 0 0',
          color: '#1a2e27',
          fontWeight: 700,
          fontSize: '1.2rem',
          letterSpacing: '0.01em',
          fontFamily: 'var(--font-inter), sans-serif',
        }}>
          Loading...
        </p>
        {subtitle ? (
          <p style={{
            margin: '0.35rem 0 0',
            color: '#5c574e',
            fontSize: '0.95rem',
            fontFamily: 'var(--font-inter), sans-serif',
          }}>
            {subtitle}
          </p>
        ) : null}
      </div>
    </div>
  );
}
