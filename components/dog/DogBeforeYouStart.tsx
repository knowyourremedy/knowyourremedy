'use client';

import { BeforeYouStartCard } from '@/components/app/BeforeYouStart';

export default function DogBeforeYouStart({ dogName, onUnderstand }: { dogName: string; onUnderstand: () => void }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(26,46,39,0.45)', zIndex: 85, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <BeforeYouStartCard dogName={dogName} onUnderstand={onUnderstand} />
    </div>
  );
}
