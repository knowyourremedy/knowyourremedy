'use client';

const DOG = '#46627a';

export default function DogBeforeYouStart({ dogName, onUnderstand }: { dogName: string; onUnderstand: () => void }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(26,46,39,0.45)', zIndex: 85, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ width: '100%', maxWidth: 400, background: '#fff', borderRadius: 18, overflow: 'hidden' }}>
        <div style={{ background: '#1f3d32', color: '#fff', textAlign: 'center', padding: '1.1rem 1rem 1rem' }}>
          <div style={{ fontFamily: 'var(--font-playfair), Georgia, serif' }}>KnowYourRemedy</div>
          <div style={{ fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: '1.8rem', marginTop: 4 }}>Before you start</div>
          <div style={{ display: 'inline-block', marginTop: 8, background: '#e6edf2', color: '#2b4254', borderRadius: 999, padding: '4px 10px', fontSize: '0.78rem', fontWeight: 700 }}>{dogName}&apos;s dog profile</div>
        </div>
        <div style={{ padding: '1rem 1.05rem 1.1rem', color: '#1a2e27', lineHeight: 1.45, fontSize: '0.95rem' }}>
          <p><strong style={{ color: '#2f7d4a' }}>Clean</strong>, <strong style={{ color: '#c4a035' }}>Usable</strong>, and <strong style={{ color: '#b42318' }}>Not clean</strong> grades describe the inactive ingredients in a product. They are <strong>not advice</strong> to give, avoid, or combine any medicine or supplement for your dog.</p>
          <p>When dose limits apply, grades also consider your dog&apos;s weight and daily dose. <strong>Always ask your veterinarian</strong> whether a product is right for your dog, or whether it can be given with something else, regardless of how it&apos;s graded on Know Your Remedy.</p>
          <button type="button" onClick={onUnderstand} style={{ width: '100%', marginTop: 8, background: DOG, color: '#fff', border: 0, borderRadius: 12, padding: '0.85rem', fontWeight: 750 }}>I understand</button>
        </div>
      </div>
    </div>
  );
}
