export default function SignupHero({ compact }: { compact?: boolean }) {
  const item = compact ? { width: 48, height: 78 } : { width: 72, height: 118 };
  const label = {
    position: 'absolute' as const,
    left: '50%',
    transform: 'translateX(-50%)',
    background: '#fffdf8',
    border: '1px solid #eadfce',
    borderRadius: 4,
    padding: compact ? 2 : '3px 4px',
    textAlign: 'center' as const,
    width: compact ? 40 : 58,
  };
  const products = [
    { src: '/cabinet/container-bottle.webp', brand: 'NATURE MADE', name: 'Vitamin C', top: compact ? 30 : 46 },
    { src: '/cabinet/container-jar.webp', brand: 'NOW', name: 'Magnesium', top: compact ? 34 : 52 },
    { src: '/cabinet/container-pouch.webp', brand: 'GARDEN OF LIFE', name: 'Greens', top: compact ? 32 : 48 },
  ];
  return (
    <div style={{
      margin: '0 16px',
      height: compact ? 108 : 168,
      borderRadius: 18,
      background: 'linear-gradient(180deg, #e8c9a0 0%, #d7b184 100%)',
      boxShadow: 'inset 0 0 0 8px #c49662, 0 10px 22px rgba(90, 58, 28, .16)',
      position: 'relative',
      overflow: 'hidden',
      flexShrink: 0,
    }}
    >
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: compact ? 16 : 26, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: compact ? 14 : 18 }}>
        {products.map((product) => (
          <div key={product.name} style={{ position: 'relative', ...item }}>
            <img src={product.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', filter: 'drop-shadow(0 6px 8px rgba(60, 36, 16, .22))' }} />
            <div style={{ ...label, top: product.top }}>
              <b style={{ display: 'block', fontSize: compact ? 6 : 7, letterSpacing: '.04em', color: '#8a4b22' }}>{product.brand}</b>
              <span style={{ display: 'block', fontSize: compact ? 6 : 8, fontWeight: 750, color: '#1a2e27' }}>{product.name}</span>
            </div>
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 18, right: 18, bottom: compact ? 10 : 16, height: compact ? 8 : 12, background: '#c08a52', borderRadius: 3, boxShadow: '0 4px 0 #a87442' }} />
    </div>
  );
}
