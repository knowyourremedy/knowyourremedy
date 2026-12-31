import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import AddDogModal from '../components/dog/AddDogModal';
import EditDogModal from '../components/dog/EditDogModal';
import AddFamilyMemberModal from '../components/account/AddFamilyMemberModal';
import SaveCabinetSheet from '../components/account/SaveCabinetSheet';
import IngredientDetailSheet from '../components/scan/IngredientDetailSheet';
import CabinetScreen from '../components/scan/CabinetScreen';
import CabinetSwitcherHost from '../components/account/CabinetSwitcherHost';
import DogBeforeYouStart from '../components/dog/DogBeforeYouStart';
import { AppTabBar } from '../components/app/AppChrome';
import { chooseFamilyProfile, getFamilyServerSnapshot, getFamilySnapshot, refreshFamily, subscribeFamily } from '../lib/account/familyStore';
import { supabase } from '../lib/supabase';
import { ownerCabinetName } from '../lib/account/cabinetLinks';

type SheetName = 'dog' | 'member' | 'edit' | 'save' | 'ingredient' | 'two-dogs';

type ProfileRow = {
  id: string;
  user_id: string;
  name: string;
  relationship: string;
  created_at: string;
  weight_lbs?: number;
};

const oneCabinet: ProfileRow[] = [
  { id: 'self-1', user_id: 'check', name: 'You', relationship: 'self', created_at: '2026-01-01' },
];

const multiCabinet: ProfileRow[] = [
  { id: 'self-1', user_id: 'check', name: 'You', relationship: 'self', created_at: '2026-01-01' },
  { id: 'dog-1', user_id: 'check', name: 'Cali', relationship: 'dog', created_at: '2026-01-02', weight_lbs: 22 },
];

let profiles: ProfileRow[] = [...oneCabinet];

function params() {
  return new URLSearchParams(window.location.search);
}

function installSession() {
  const session = {
    access_token: 'check-token',
    refresh_token: 'check-refresh',
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
    expires_in: 3600,
    token_type: 'bearer',
    user: { id: 'check', aud: 'authenticated', role: 'authenticated', email: 'check@example.com' },
  };
  window.localStorage.setItem('sb-example-auth-token', JSON.stringify(session));
  supabase.auth.getSession = async () => ({ data: { session: session as never }, error: null });
  supabase.auth.getUser = async () => ({ data: { user: session.user as never }, error: null });
  supabase.auth.onAuthStateChange = () => ({ data: { subscription: { id: 'check', callback: () => undefined, unsubscribe() {} } } });
}

function installMock() {
  const original = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = (init?.method || (typeof Request !== 'undefined' && input instanceof Request ? input.method : 'GET')).toUpperCase();
    if (url.includes('/auth/v1/user')) {
      return new Response(JSON.stringify({ id: 'check', aud: 'authenticated', role: 'authenticated' }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (url.includes('/user_cabinet_items')) {
      return new Response(JSON.stringify([]), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (url.includes('/family_profiles') && method === 'POST') {
      const count = Number(sessionStorage.getItem('kyr_dog_inserts') || '0') + 1;
      sessionStorage.setItem('kyr_dog_inserts', String(count));
      await new Promise((resolve) => setTimeout(resolve, 80));
      profiles.push({ id: 'dog-new', user_id: 'check', name: 'Cali', relationship: 'dog', created_at: '2026-01-02' });
      const accept = new Headers(init?.headers).get('accept') || '';
      const row = { id: 'dog-new', user_id: 'check', name: 'Cali', relationship: 'dog' };
      return new Response(JSON.stringify(accept.includes('object') ? row : [row]), { status: 201, headers: { 'content-type': 'application/json' } });
    }
    if (url.includes('/family_profiles') && method === 'DELETE') {
      const id = new URL(url, window.location.origin).searchParams.get('id')?.replace(/^eq\./, '') ?? '';
      const count = Number(sessionStorage.getItem('kyr_cabinet_deletes') || '0') + 1;
      sessionStorage.setItem('kyr_cabinet_deletes', String(count));
      sessionStorage.setItem('kyr_cabinet_deleted_id', id);
      profiles = profiles.filter((profile) => profile.id !== id);
      return new Response(JSON.stringify([]), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (url.includes('/family_profiles') && method === 'GET') {
      return new Response(JSON.stringify(profiles), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    if (url.includes('/family_profiles') && method === 'PATCH') {
      const id = new URL(url, window.location.origin).searchParams.get('id')?.replace(/^eq\./, '') ?? '';
      const body = JSON.parse(String(init?.body || '{}')) as { name?: string };
      profiles = profiles.map((profile) => profile.id === id && typeof body.name === 'string' ? { ...profile, name: body.name } : profile);
      return new Response(JSON.stringify([]), { status: 200, headers: { 'content-type': 'application/json' } });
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

function CabinetHarness() {
  const family = useSyncExternalStore(subscribeFamily, getFamilySnapshot, getFamilyServerSnapshot);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const active = family.profiles.find((profile) => profile.id === family.activeId);
  const profileName = active?.relationship === 'self' ? ownerCabinetName(active.name) : active?.name ?? null;
  useEffect(() => {
    installSession();
    installMock();
    const household = params().get('household') === 'multi' ? multiCabinet : oneCabinet;
    profiles = household.map((profile) => ({ ...profile }));
    const activeId = params().get('active') || 'self-1';
    void refreshFamily('check').then(() => {
      if (activeId) chooseFamilyProfile(activeId);
    });
    const timer = window.setInterval(() => {
      const snap = getFamilySnapshot();
      document.body.dataset.activeProfile = snap.activeId ?? '';
      document.body.dataset.deletes = sessionStorage.getItem('kyr_cabinet_deletes') || '0';
      document.body.dataset.deletedId = sessionStorage.getItem('kyr_cabinet_deleted_id') || '';
    }, 50);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <main style={{ height: '100dvh', display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' }}>
      <CabinetSwitcherHost naming="cabinet" savedCounts={{}} onBlockingChange={setSwitcherOpen} />
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', position: 'relative', padding: '12px 12px 80px' }}>
        <CabinetScreen
          saved={[]}
          savedScans={[]}
          catalog={[]}
          onOpenProduct={() => undefined}
          onUnsave={() => undefined}
          profileName={profileName}
          profileIds={family.profiles.map((profile) => profile.id)}
          activeProfileId={family.activeId}
          savedCounts={{}}
          onBlockingSheetChange={setSheetOpen}
        />
      </div>
      {!sheetOpen && !switcherOpen ? (
        <button type="button" aria-label="Tap to scan" style={{ position: 'absolute', right: 16, bottom: 72, zIndex: 4, width: 56, height: 56 }}>Scan</button>
      ) : null}
      <AppTabBar active="cabinet" onSelect={() => undefined} />
    </main>
  );
}

installMock();
if (params().get('mode') === 'cabinet') installSession();

const root = document.getElementById('root');
if (root) createRoot(root).render(params().get('mode') === 'cabinet' ? <CabinetHarness /> : <Harness />);
