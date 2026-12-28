'use client';

export default function DogStrip({ dogName }: { dogName: string }) {
  return (
    <div style={{ height: 34, display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px 0 14px', background: '#e6edf2', borderBottom: '1px solid #c9d6e0', color: '#2b4254' }}>
      <Paw />
      <span style={{ flex: 1, fontSize: 13, fontWeight: 700 }}>Grading for {dogName}</span>
      <span style={{ background: '#fff', border: '1px solid #c9d6e0', color: '#46627a', borderRadius: 999, padding: '3px 9px', fontSize: 12, fontWeight: 700 }}>Dog profile</span>
    </div>
  );
}

export function Paw({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ color: '#46627a', flex: `0 0 ${size}px` }}>
      <ellipse cx="7" cy="8" rx="2" ry="2.6" />
      <ellipse cx="12" cy="6.2" rx="2" ry="2.6" />
      <ellipse cx="17" cy="8" rx="2" ry="2.6" />
      <path d="M12 11.2c-3.2 0-5.4 2.2-5.4 4.6 0 1.8 1.5 3 3.2 3 .9 0 1.5-.4 2.2-.4s1.3.4 2.2.4c1.7 0 3.2-1.2 3.2-3 0-2.4-2.2-4.6-5.4-4.6z" />
    </svg>
  );
}
