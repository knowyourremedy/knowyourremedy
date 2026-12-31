'use client';

import { useEffect, useState } from 'react';
import ShopperPhotoViewer from '@/components/master/ShopperPhotoViewer';

type Row = {
  id: string;
  displayName: string;
  category: string;
  message: string;
  status: 'new' | 'read' | 'archived';
  createdAt: string;
  productName: string | null;
  productId: string | null;
  photoUrl: string | null;
};

const TYPE_LABEL: Record<string, string> = {
  feedback: 'Feedback',
  concern: 'Concern',
  idea: 'Idea',
  product: 'Product request',
  bug: 'Bug',
  correction: 'Concern',
  other: 'Feedback',
};

function pill(category: string) {
  const label = TYPE_LABEL[category] ?? category;
  const look = category === 'concern' || category === 'correction'
    ? { background: '#fdf3f2', color: '#8f2a24' }
    : category === 'bug'
      ? { background: '#f7edd6', color: '#6d5414' }
      : category === 'idea'
        ? { background: '#e7f1f4', color: '#1d5c68' }
        : { background: '#e5f6ec', color: '#1d7a43' };
  return <span style={{ borderRadius: 999, padding: '3px 8px', fontSize: 11, fontWeight: 750, ...look }}>{label}</span>;
}

function when(iso: string) {
  const delta = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(1, Math.round(delta / 60000));
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  if (hours < 48) return 'Yesterday';
  return new Date(iso).toLocaleDateString();
}

export default function MasterFeedbackInbox({
  species,
  token,
}: {
  species: 'human' | 'dog';
  token: string;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [counts, setCounts] = useState({ new: 0, read: 0, archived: 0 });
  const [filter, setFilter] = useState<'new' | 'read' | 'archived'>('new');
  const [type, setType] = useState('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function load() {
    const response = await fetch(`/api/master/feedback?species=${species}`, { headers: { Authorization: `Bearer ${token}` } });
    const body = await response.json().catch(() => ({})) as { rows?: Row[]; counts?: typeof counts; error?: string };
    if (!response.ok) {
      setError(body.error || 'Feedback could not be loaded.');
      return;
    }
    setRows(body.rows ?? []);
    setCounts(body.counts ?? { new: 0, read: 0, archived: 0 });
  }

  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/master/feedback?species=${species}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        const body = await response.json().catch(() => ({})) as { rows?: Row[]; counts?: typeof counts; error?: string };
        if (cancelled) return;
        if (!response.ok) {
          setError(body.error || 'Feedback could not be loaded.');
          return;
        }
        setRows(body.rows ?? []);
        setCounts(body.counts ?? { new: 0, read: 0, archived: 0 });
      });
    return () => { cancelled = true; };
  }, [species, token]);

  async function setStatus(id: string, status: 'read' | 'archived') {
    await fetch('/api/master/feedback', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    await load();
  }

  const visible = rows.filter((row) => row.status === filter && (type === 'all' || row.category === type || (type === 'concern' && row.category === 'correction')));
  const open = rows.find((row) => row.id === openId) ?? null;

  return (
    <div>
      {open ? (
        <div>
          <button type="button" onClick={() => setOpenId(null)} style={{ border: 0, background: 'transparent', color: '#2d4a3e', fontWeight: 700, fontFamily: 'inherit' }}>‹ Feedback</button>
          <article style={card}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {pill(open.category)}
              <b>{open.displayName}</b>
              <span style={{ marginLeft: 'auto', color: '#6b756f', fontSize: 12 }}>{when(open.createdAt)}</span>
            </div>
            <p style={{ margin: '8px 0 0', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>{open.message}</p>
            {open.productName ? <p style={{ margin: '8px 0 0', fontWeight: 700 }}>{open.productName}{open.productId ? ' · Linked from the catalog' : ''}</p> : null}
            {open.photoUrl ? (
              <button type="button" onClick={() => setPhoto(open.photoUrl)} style={{ display: 'block', width: '100%', marginTop: 10, padding: 0, border: '1px solid #e7e0d4', borderRadius: 12, background: '#fff' }}>
                <img src={open.photoUrl} alt="" style={{ width: '100%', maxHeight: 220, objectFit: 'contain' }} />
              </button>
            ) : null}
            <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
              <button type="button" onClick={() => { void setStatus(open.id, 'read'); }} style={action}>Mark read</button>
              <button type="button" onClick={() => { void setStatus(open.id, 'archived'); }} style={action}>Archive</button>
            </div>
          </article>
          <p style={{ color: '#5c665f', fontSize: 12 }}>Shown by household name, or an anonymous member id. No email on this card.</p>
        </div>
      ) : (
        <div>
          <h2 style={{ margin: '0 0 4px', fontFamily: 'var(--font-playfair), Georgia, serif' }}>Feedback</h2>
          <p style={{ margin: '0 0 8px', color: '#4d5852', fontSize: 14 }}>{species === 'dog' ? 'Dog' : 'Human'} notes waiting for a look.</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            {(['new', 'read', 'archived'] as const).map((key) => (
              <button key={key} type="button" onClick={() => setFilter(key)} style={chip(filter === key)}>{key === 'new' ? 'New' : key === 'read' ? 'Read' : 'Archived'} {counts[key]}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            {['all', 'concern', 'bug', 'idea'].map((key) => (
              <button key={key} type="button" onClick={() => setType(key)} style={chip(type === key)}>{key === 'all' ? 'All types' : TYPE_LABEL[key]}</button>
            ))}
          </div>
          {error ? <p style={{ color: '#8f2a24' }}>{error}</p> : null}
          {visible.map((row) => (
            <article key={row.id} style={{ ...card, background: row.status === 'new' ? '#f7faf8' : '#fffdf9' }}>
              <button type="button" onClick={() => setOpenId(row.id)} style={{ display: 'block', width: '100%', textAlign: 'left', border: 0, background: 'transparent', padding: 0, fontFamily: 'inherit' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {pill(row.category)}
                  <b>{row.displayName}</b>
                  <span style={{ marginLeft: 'auto', color: '#6b756f', fontSize: 12 }}>{when(row.createdAt)}</span>
                </div>
                <p style={{ margin: '6px 0 0', lineHeight: 1.35 }}>{row.message}</p>
                {row.productName || row.photoUrl ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                    {row.photoUrl ? <img src={row.photoUrl} alt="" style={{ width: 36, height: 36, objectFit: 'cover', borderRadius: 8 }} /> : null}
                    {row.productName ? <span style={{ fontSize: 12, fontWeight: 650 }}>{row.productName}</span> : null}
                  </div>
                ) : null}
              </button>
              <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                <button type="button" onClick={() => { void setStatus(row.id, 'read'); }} style={action}>Mark read</button>
                <button type="button" onClick={() => { void setStatus(row.id, 'archived'); }} style={action}>Archive</button>
              </div>
            </article>
          ))}
        </div>
      )}
      {photo ? <ShopperPhotoViewer title="Feedback photo" code="" photos={[{ label: 'Photo', url: photo }]} onClose={() => setPhoto(null)} /> : null}
    </div>
  );
}

const card = { background: '#fffdf9', border: '1px solid #e7e0d4', borderRadius: 14, padding: 12, marginBottom: 8 };
const action = { border: '1px solid #d5e6da', background: '#fff', color: '#2d4a3e', borderRadius: 999, padding: '5px 10px', fontWeight: 700, fontFamily: 'inherit' };
function chip(on: boolean) {
  return { borderRadius: 999, padding: '5px 9px', fontSize: 12, fontWeight: 700, border: on ? '1px solid #2d4a3e' : '1px solid #e4ddd2', background: on ? '#2d4a3e' : '#fffdf9', color: on ? '#fff' : '#2b2a27', fontFamily: 'inherit' };
}
