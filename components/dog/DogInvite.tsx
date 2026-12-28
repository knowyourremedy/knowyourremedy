'use client';

import { Paw } from '@/components/dog/DogStrip';

export default function DogInvite({
  productName,
  brandName,
  imageUrl,
  hasDog,
  onAddDog,
  onSwitchCabinet,
  onScanAnother,
}: {
  productName: string;
  brandName?: string;
  imageUrl?: string | null;
  hasDog: boolean;
  onAddDog: () => void;
  onSwitchCabinet: () => void;
  onScanAnother: () => void;
}) {
  return (
    <div style={{ padding: '1rem', background: '#f1ece2', minHeight: '100%' }}>
      <div style={{ background: '#fff', border: '1px solid #dad2c3', borderRadius: 16, padding: '0.85rem', display: 'flex', gap: 10, marginBottom: 12 }}>
        {imageUrl ? (
          <img src={imageUrl} alt="" style={{ width: 64, height: 64, objectFit: 'contain', borderRadius: 10, background: '#e6edf2' }} />
        ) : (
          <div style={{ width: 64, height: 64, borderRadius: 10, background: '#e6edf2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Paw size={22} /></div>
        )}
        <div>
          <div style={{ fontSize: '0.68rem', letterSpacing: '0.08em', fontWeight: 750, color: '#6b756f' }}>SCANNED PRODUCT</div>
          {brandName ? <div style={{ fontSize: '0.75rem', color: '#6b756f' }}>{brandName}</div> : null}
          <div style={{ fontWeight: 750, color: '#1a2e27' }}>{productName}</div>
        </div>
      </div>
      <div style={{ background: '#e6edf2', border: '1px solid #c9d6e0', borderRadius: 16, padding: '1.1rem' }}>
        <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Paw size={22} /></div>
        <h1 style={{ fontSize: '1.45rem', lineHeight: 1.15, color: '#1a2e27' }}>Want your dog&apos;s medicines or supplements graded?</h1>
        <p style={{ color: '#2b4254', lineHeight: 1.45 }}>
          You&apos;re on a human profile. {productName} is a dog product, and dog products are graded on a dog profile.
          {hasDog ? ' Switch to your dog&apos;s Cabinet to grade it.' : ' Create a profile for your dog.'}
        </p>
        <button type="button" onClick={hasDog ? onSwitchCabinet : onAddDog} style={{ width: '100%', background: '#46627a', color: '#fff', border: 0, borderRadius: 12, padding: '0.85rem', fontWeight: 750 }}>
          {hasDog ? 'Switch in Cabinet' : 'Add your dog'}
        </button>
      </div>
      <button type="button" onClick={onScanAnother} style={{ width: '100%', marginTop: 12, background: '#fff', border: '1px solid #d5ccb9', borderRadius: 12, padding: '0.85rem', fontWeight: 700, color: '#1a2e27' }}>Scan another item</button>
    </div>
  );
}
