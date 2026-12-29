'use client';

import { createPortal } from 'react-dom';
import { BeforeYouStartCard } from '@/components/app/BeforeYouStart';
import { DOG_NOTICE_Z_INDEX } from '@/components/app/BottomSheet';

export default function DogBeforeYouStart({ dogName, onUnderstand }: { dogName: string; onUnderstand: () => void }) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div data-dog-notice="" style={{ position: 'fixed', inset: 0, background: 'rgba(26,46,39,0.45)', zIndex: DOG_NOTICE_Z_INDEX, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <BeforeYouStartCard dogName={dogName} onUnderstand={onUnderstand} />
    </div>,
    document.body,
  );
}
