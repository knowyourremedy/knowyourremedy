export default function HistoryRemoveButton({ onRemove }: { onRemove: () => void }) {
  return (
    <button
      type="button"
      aria-label="Remove from history"
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onRemove();
      }}
      style={{
        flexShrink: 0,
        width: 36,
        height: 36,
        background: 'none',
        border: 'none',
        padding: 0,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8.25" fill="#faf7f2" stroke="#cfc6b8" strokeWidth="1.4" />
        <path d="M8.2 12h7.6" stroke="#6b6560" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </button>
  );
}
