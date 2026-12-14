export default function FilterLabel() {
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 3,
      flexShrink: 0,
      color: '#6b756f',
      fontSize: '11px',
      fontWeight: 600,
      lineHeight: 1,
      whiteSpace: 'nowrap',
    }}
    >
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4 5h16l-6 7.2V19l-4 2v-8.8L4 5z" stroke="#6b756f" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
      Filter:
    </span>
  );
}
