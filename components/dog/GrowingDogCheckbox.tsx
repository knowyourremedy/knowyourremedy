'use client';

const DOG = '#46627a';

export default function GrowingDogCheckbox({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label style={{
      display: 'flex',
      gap: 10,
      alignItems: 'flex-start',
      marginTop: 12,
      padding: '0.75rem 0.8rem',
      borderRadius: 12,
      border: '1px solid #d5e0e8',
      background: '#f4f8fb',
      cursor: 'pointer',
    }}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        style={{ marginTop: 3, width: 18, height: 18, accentColor: DOG }}
      />
      <span>
        <span style={{ display: 'block', fontWeight: 750, color: '#1a2e27', fontSize: '0.88rem' }}>My dog is still growing</span>
        <span style={{ display: 'block', marginTop: 2, color: DOG, fontSize: '0.75rem', lineHeight: 1.35 }}>We&apos;ll check in every 2 weeks so grades stay accurate.</span>
      </span>
    </label>
  );
}
