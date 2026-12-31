import { createRoot } from 'react-dom/client';
import { AppTabBar } from '../components/app/AppChrome';
import MasterFeedbackInbox from '../components/master/MasterFeedbackInbox';

const photo = '/scan-preview/nature-made-vitamin-c-1000-tablets.jpg';

const humanRows = [
  { id: '11111111-1111-4111-8111-111111111111', displayName: 'Verify', category: 'feedback', message: 'The vitamin C bottle photo did not match the grade.', status: 'new', createdAt: new Date(Date.now() - 12 * 60000).toISOString(), productName: 'Nature Made Vitamin C', productId: null, photoUrl: photo },
  { id: '22222222-2222-4222-8222-222222222222', displayName: 'Member 14BC', category: 'bug', message: 'The scan button stayed gray after I opened Cabinet.', status: 'new', createdAt: new Date(Date.now() - 60 * 60000).toISOString(), productName: null, productId: null, photoUrl: null },
  { id: '33333333-3333-4333-8333-333333333333', displayName: 'Verify', category: 'feedback', message: 'Please check this Nature Made label again.', status: 'new', createdAt: new Date(Date.now() - 120 * 60000).toISOString(), productName: 'Nature Made Vitamin C', productId: null, photoUrl: photo },
  { id: '44444444-4444-4444-8444-444444444444', displayName: 'Verify', category: 'feedback', message: 'Already read note.', status: 'read', createdAt: new Date(Date.now() - 180 * 60000).toISOString(), productName: 'Nature Made Vitamin C', productId: null, photoUrl: photo },
  { id: '55555555-5555-4555-8555-555555555555', displayName: 'Alex', category: 'concern', message: 'Cabinet showed my Cymbiotika pouch as a bottle.', status: 'archived', createdAt: new Date(Date.now() - 26 * 3600000).toISOString(), productName: null, productId: null, photoUrl: null },
];

const dogRows = [
  { id: '66666666-6666-4666-8666-666666666666', displayName: 'Member 7C21', category: 'feedback', message: 'This chew label looks different from the grade.', status: 'new', createdAt: new Date(Date.now() - 8 * 60000).toISOString(), productName: 'Nylabone Healthy Edibles Chewy Bites', productId: null, photoUrl: photo },
];

const params = new URLSearchParams(window.location.search);
const species = params.get('species') === 'dog' ? 'dog' : 'human';
const failNext = { current: params.get('fail') === '1' };
let getCount = 0;
let postCount = 0;

window.fetch = async (input, init) => {
  const url = String(input);
  if (url.includes('/api/master/feedback') && (!init || !init.method || init.method === 'GET')) {
    getCount += 1;
    const rows = species === 'dog' ? dogRows : humanRows;
    return new Response(JSON.stringify({
      rows,
      counts: {
        new: rows.filter((row) => row.status === 'new').length,
        read: rows.filter((row) => row.status === 'read').length,
        archived: rows.filter((row) => row.status === 'archived').length,
      },
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (url.includes('/api/master/feedback') && init?.method === 'POST') {
    postCount += 1;
    if (failNext.current) {
      failNext.current = false;
      return new Response(JSON.stringify({ error: 'Could not update that note.' }), { status: 503, headers: { 'content-type': 'application/json' } });
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  return new Response('{}', { status: 404 });
};

declare global {
  interface Window {
    __feedbackGets?: () => number;
    __feedbackPosts?: () => number;
  }
}
window.__feedbackGets = () => getCount;
window.__feedbackPosts = () => postCount;

function Harness() {
  return (
    <main style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', background: '#faf7f2', fontFamily: 'sans-serif' }}>
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', background: '#f1ece2', padding: 16 }}>
        <h1 style={{ margin: '0 0 12px', fontSize: 24 }}>Master</h1>
        <MasterFeedbackInbox species={species} token="check-token" />
      </div>
      <AppTabBar active="master" />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Harness />);
