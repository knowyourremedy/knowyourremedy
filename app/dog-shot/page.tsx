'use client';

import { useMemo, useState } from 'react';
import AddDogModal from '@/components/dog/AddDogModal';
import DogBeforeYouStart from '@/components/dog/DogBeforeYouStart';
import DogInvite from '@/components/dog/DogInvite';
import DogProductScreen from '@/components/dog/DogProductScreen';
import DogSearchScreen from '@/components/dog/DogSearchScreen';
import DogStrip, { Paw } from '@/components/dog/DogStrip';
import { dogProductById } from '@/lib/scan/dog/dogCatalog';

export default function DogShotPage() {
  const [screen, setScreen] = useState('cabinet');
  useMemo(() => {
    if (typeof window === 'undefined') return;
    const next = new URLSearchParams(window.location.search).get('screen');
    if (next) setScreen(next);
  }, []);
  const product = useMemo(() => dogProductById('pethonesty-flea-tick-support-for-dogs-bacon-flavor-98') ?? null, []);
  return (
    <main style={{ width: 390, minHeight: 844, margin: '0 auto', background: '#faf7f2' }}>
      <div style={{ display: 'none', gap: 6, flexWrap: 'wrap', padding: 8 }}>
        {['cabinet', 'form', 'notice', 'scan', 'search', 'product', 'invite', 'dogcab'].map((name) => (
          <button key={name} type="button" onClick={() => setScreen(name)}>{name}</button>
        ))}
      </div>
      {screen === 'cabinet' ? (
        <div style={{ padding: 14 }}>
          <h1 style={{ margin: 0 }}>Brandon&apos;s Cabinet</h1>
          <p style={{ color: '#8a938e', fontSize: 12 }}>Separate Cabinets for spouse &amp; kids under 18</p>
          <div style={{ display: 'flex', gap: 10, padding: '9px 12px', borderRadius: 12, background: '#e6edf2', border: '1px solid #c9d6e0' }}>
            <Paw size={20} />
            <div>
              <div style={{ fontWeight: 750, color: '#2b4254' }}>Add a dog</div>
              <div style={{ fontSize: 12, color: '#5b6f7e' }}>A separate Cabinet for your dog&apos;s medicines &amp; supplements</div>
            </div>
          </div>
        </div>
      ) : null}
      {screen === 'form' ? <AddDogModal userId="shot" onClose={() => setScreen('cabinet')} onSaved={() => setScreen('notice')} /> : null}
      {screen === 'notice' ? <DogBeforeYouStart dogName="Max" onUnderstand={() => setScreen('scan')} /> : null}
      {screen === 'scan' ? (
        <div>
          <DogStrip dogName="Max" />
          <div style={{ padding: 24, textAlign: 'center', fontFamily: 'Georgia, serif', fontSize: 48, color: '#1f3d32' }}>KYR</div>
          <button type="button" style={{ display: 'block', width: 'calc(100% - 32px)', margin: '16px auto', background: '#46627a', color: '#fff', border: 0, borderRadius: 12, padding: 14, fontWeight: 750 }}>Tap to Scan</button>
        </div>
      ) : null}
      {screen === 'search' ? <><DogStrip dogName="Max" /><DogSearchScreen weightLbs={42} onOpen={() => setScreen('product')} /></> : null}
      {screen === 'product' && product ? <><DogStrip dogName="Max" /><DogProductScreen product={product} weightLbs={42} onBack={() => setScreen('search')} /></> : null}
      {screen === 'invite' ? <DogInvite productName="PetHonesty Flea + Tick Support for Dogs (Bacon Flavor)" onAddDog={() => setScreen('form')} onScanAnother={() => setScreen('scan')} /> : null}
      {screen === 'dogcab' ? (
        <div>
          <DogStrip dogName="Max" />
          <div style={{ padding: 14 }}>
            <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}><Paw size={22} /> Max&apos;s Cabinet</h1>
            <p style={{ color: '#5b6f7e', fontSize: 13 }}>Dog Cabinet · grades use Max&apos;s weight when a dose limit applies</p>
          </div>
        </div>
      ) : null}
    </main>
  );
}
