import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import AddDogModal from '../components/dog/AddDogModal';
import EditDogModal from '../components/dog/EditDogModal';
import AddFamilyMemberModal from '../components/account/AddFamilyMemberModal';
import SaveCabinetSheet from '../components/account/SaveCabinetSheet';
import IngredientDetailSheet from '../components/scan/IngredientDetailSheet';
import DogBeforeYouStart from '../components/dog/DogBeforeYouStart';
import { AppTabBar } from '../components/app/AppChrome';
import { getFamilySnapshot, refreshFamily } from '../components/../lib/account/familyStore';

type SheetName = 'dog' | 'member' | 'edit' | 'save' | 'ingredient' | 'two-dogs';

const profiles = [
  { id: 'self-1', user_id: 'check', name: 'Owner', relationship: 'self', created_at: '2026-01-01' },
];

function installMock() {
  const original = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = (init?.method || 'GET').toUpperCase();
    if (url.includes('/family_profiles') && method === 'POST') {
      const count = Number(sessionStorage.getItem('kyr_dog_inserts') || '0') + 1;
      sessionStorage.setItem('kyr_dog_inserts', String(count));
      await new Promise((resolve) => setTimeout(resolve, 80));
      profiles.push({ id: 'dog-new', user_id: 'check', name: 'Cali', relationship: 'dog', created_at: '2026-01-02' });
      const accept = new Headers(init?.headers).get('accept') || '';
      const row = { id: 'dog-new', user_id: 'check', name: 'Cali', relationship: 'dog' };
      return new Response(JSON.stringify(accept.includes('object') ? row : [row]), { status: 201, headers: { 'content-type': 'application/json' } });
    }
    if (url.includes('/family_profiles') && method === 'GET') {
      return new Response(JSON.stringify(profiles), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return original(input, init);
  };
}

function Harness() {
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const [notice, setNotice] = useState(false);
  const open = sheet != null;
  useEffect(() => {
    installMock();
    void refreshFamily('check');
    const timer = window.setInterval(() => {
      const snap = getFamilySnapshot();
      document.body.dataset.activeProfile = snap.activeId ?? '';
      document.body.dataset.inserts = sessionStorage.getItem('kyr_dog_inserts') || '0';
      if (snap.activeId === 'dog-new') setNotice(true);
    }, 50);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <main style={{ height: '100dvh', display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' }}>
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', position: 'relative' }}>
        <p>Cabinet</p>
        <button type="button" onClick={() => setSheet('dog')}>Open dog</button>
        <button type="button" onClick={() => setSheet('member')}>Open member</button>
        <button type="button" onClick={() => setSheet('edit')}>Open edit</button>
        <button type="button" onClick={() => setSheet('save')}>Open save</button>
        <button type="button" onClick={() => setSheet('ingredient')}>Open ingredient</button>
        <button type="button" onClick={() => setSheet('two-dogs')}>Open two dogs</button>
      </div>
      {!open ? (
        <button type="button" aria-label="Tap to scan" style={{ position: 'absolute', right: 16, bottom: 72, zIndex: 4, width: 56, height: 56 }}>Scan</button>
      ) : null}
      <AppTabBar active="cabinet" onSelect={() => undefined} />
      {sheet === 'dog' || sheet === 'two-dogs' ? <AddDogModal userId="check" onClose={() => setSheet(null)} onSaved={() => setSheet(null)} /> : null}
      {sheet === 'two-dogs' ? <AddDogModal userId="check" onClose={() => setSheet(null)} onSaved={() => setSheet(null)} /> : null}
      {sheet === 'member' ? <AddFamilyMemberModal userId="check" profiles={[]} onClose={() => setSheet(null)} onSaved={() => setSheet(null)} /> : null}
      {sheet === 'edit' ? <EditDogModal userId="check" profileId="dog" name="Cali" weightLbs={22} onClose={() => setSheet(null)} /> : null}
      {sheet === 'save' ? <SaveCabinetSheet cabinets={[{ id: 'me', name: 'My' }]} onSave={() => setSheet(null)} onAddMember={() => setSheet('member')} onCancel={() => setSheet(null)} /> : null}
      {sheet === 'ingredient' ? <IngredientDetailSheet ingredient={{ name: 'Rice flour', riskLevel: 'cleared' }} onClose={() => setSheet(null)} /> : null}
      {notice && !open ? <DogBeforeYouStart dogName="Cali" onUnderstand={() => setNotice(false)} /> : null}
    </main>
  );
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<Harness />);
