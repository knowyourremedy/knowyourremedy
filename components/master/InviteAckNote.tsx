import { acknowledgedLine } from '@/lib/account/gradeNotice';

export default function InviteAckNote({ at }: { at: string | null }) {
  const yes = Boolean(at);
  return (
    <p
      className={`mt-3 flex items-start gap-2 rounded-lg px-3 py-2 text-[13px] leading-snug ${
        yes ? 'bg-[#e7f4ea] text-[#1b7a43]' : 'bg-[#f3f0e8] text-[#6d675f]'
      }`}
    >
      <span aria-hidden="true" className="mt-[1px] shrink-0">
        {yes ? (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="7" fill="#1b7a43" />
            <path d="M4.6 8.2 6.8 10.3 11.4 5.6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="8" cy="8" r="6.2" stroke="#b7b1a6" strokeWidth="1.4" />
          </svg>
        )}
      </span>
      <span className={yes ? 'font-semibold' : undefined}>{acknowledgedLine(at)}</span>
    </p>
  );
}
