'use client';

import { Paw } from '@/components/dog/DogStrip';

export default function DogInvite({ productName, onAddDog, onScanAnother }: { productName: string; onAddDog: () => void; onScanAnother: () => void }) {
  return (
    <div style={{ padding: '1rem', background: '#faf7f2', minHeight: '100%' }}>
      <div style={{ background: '#e6edf2', border: '1px solid #c9d6e0', borderRadius: 16, padding: '1.1rem' }}>
        <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Paw size={22} /></div>
        <h1 style={{ fontSize: '1.45rem', lineHeight: 1.15, color: '#1a2e27' }}>Want your dog&apos;s medicines or supplements graded?</h1>
        <p style={{ color: '#2b4254', lineHeight: 1.45 }}>You&apos;re on a human profile. {productName} is a dog product, and dog products are graded on a dog profile. Create a profile for your dog.</p>
        <button type="button" onClick={onAddDog} style={{ width: '100%', background: '#46627a', color: '#fff', border: 0, borderRadius: 12, padding: '0.85rem', fontWeight: 750 }}>Add your dog</button>
      </div>
      <button type="button" onClick={onScanAnother} style={{ width: '100%', marginTop: 12, background: '#fff', border: '1px solid #d5ccb9', borderRadius: 12, padding: '0.85rem', fontWeight: 700, color: '#1a2e27' }}>Scan another item</button>
    </div>
  );
}
