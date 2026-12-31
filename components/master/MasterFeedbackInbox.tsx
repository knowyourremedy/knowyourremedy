'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { BottomSheetPortal, sheetBodyStyle, sheetFooterPad, sheetFooterStyle, sheetPanelStyle, useSheetFrame } from '@/components/app/BottomSheet';
import ShopperPhotoViewer from '@/components/master/ShopperPhotoViewer';
import {
  FEEDBACK_BULK_CAP,
  deleteConfirmTitle,
  feedbackMatchesType,
  recountFeedback,
  type FeedbackCounts,
  type FeedbackStatus,
} from '@/lib/master/feedbackInbox';

type Row = {
  id: string;
  displayName: string;
  category: string;
  message: string;
  status: FeedbackStatus;
  createdAt: string;
  productName: string | null;
  productId: string | null;
  photoUrl: string | null;
};

type Toast = {
  message: string;
  undo: { id: string; status: FeedbackStatus }[];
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

function primaryLabel(filter: FeedbackStatus) {
  if (filter === 'read') return 'Mark unread';
  if (filter === 'archived') return 'Restore';
  return 'Mark read';
}

function primaryStatus(filter: FeedbackStatus): FeedbackStatus {
  if (filter === 'read') return 'new';
  if (filter === 'archived') return 'new';
  return 'read';
}

export default function MasterFeedbackInbox({
  species,
  token,
  onChanged,
}: {
  species: 'human' | 'dog';
  token: string;
  onChanged?: () => void;
}) {
  const frame = useSheetFrame();
  const [rows, setRows] = useState<Row[]>([]);
  const [counts, setCounts] = useState<FeedbackCounts>({ new: 0, read: 0, archived: 0 });
  const [filter, setFilter] = useState<FeedbackStatus>('new');
  const [type, setType] = useState('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [toast, setToast] = useState<Toast | null>(null);
  const [confirmIds, setConfirmIds] = useState<string[] | null>(null);
  const [deleting, setDeleting] = useState(false);
  const saveLock = useRef(false);
  const toastTimer = useRef<number | null>(null);

  function applyRows(next: Row[]) {
    setRows(next);
    setCounts(recountFeedback(next));
  }

  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/master/feedback?species=${species}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        const body = await response.json().catch(() => ({})) as { rows?: Row[]; counts?: FeedbackCounts; error?: string };
        if (cancelled) return;
        if (!response.ok) {
          setError(body.error || 'Feedback could not be loaded.');
          return;
        }
        applyRows(body.rows ?? []);
      });
    return () => { cancelled = true; };
  }, [species, token]);

  useEffect(() => () => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
  }, []);

  const visible = useMemo(
    () => rows.filter((row) => row.status === filter && feedbackMatchesType(row.category, type)),
    [rows, filter, type],
  );
  const visibleIds = visible.map((row) => row.id);
  const selectedVisible = selected.filter((id) => visibleIds.includes(id));
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedVisible.includes(id));
  const open = rows.find((row) => row.id === openId) ?? null;

  function showToast(next: Toast) {
    setToast(next);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  }

  async function postStatus(ids: string[], status: FeedbackStatus) {
    const response = await fetch('/api/master/feedback', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids, status, species }),
    });
    const body = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) throw new Error(body.error || 'Could not update that note.');
  }

  async function setStatus(ids: string[], status: FeedbackStatus, toastMessage?: string) {
    if (ids.length === 0 || saveLock.current) return;
    if (ids.length > FEEDBACK_BULK_CAP) {
      setError(`Select up to ${FEEDBACK_BULK_CAP} notes at a time.`);
      return;
    }
    const previous = rows.filter((row) => ids.includes(row.id)).map((row) => ({ id: row.id, status: row.status }));
    if (previous.length === 0) return;
    saveLock.current = true;
    setError('');
    const markRead = status === 'read' && previous.every((row) => row.status === 'new');
    if (markRead && ids.length === 1) {
      setMarkingId(ids[0]);
      await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)));
    }
    applyRows(rows.map((row) => (ids.includes(row.id) ? { ...row, status } : row)));
    if (openId && ids.includes(openId) && status !== filter) setOpenId(null);
    setSelected((current) => current.filter((id) => !ids.includes(id)));
    if (toastMessage) showToast({ message: toastMessage, undo: previous });
    try {
      await postStatus(ids, status);
      onChanged?.();
    } catch (caught) {
      applyRows(rows.map((row) => {
        const prior = previous.find((item) => item.id === row.id);
        return prior ? { ...row, status: prior.status } : row;
      }));
      setToast(null);
      setError(caught instanceof Error ? caught.message : 'Could not update that note.');
    } finally {
      setMarkingId(null);
      saveLock.current = false;
    }
  }

  async function undoToast() {
    if (!toast || saveLock.current) return;
    const snapshot = toast.undo;
    const beforeUndo = rows.filter((row) => snapshot.some((item) => item.id === row.id)).map((row) => ({ id: row.id, status: row.status }));
    setToast(null);
    saveLock.current = true;
    applyRows(rows.map((row) => {
      const prior = snapshot.find((item) => item.id === row.id);
      return prior ? { ...row, status: prior.status } : row;
    }));
    try {
      const groups = new Map<FeedbackStatus, string[]>();
      for (const item of snapshot) {
        const list = groups.get(item.status) ?? [];
        list.push(item.id);
        groups.set(item.status, list);
      }
      for (const [status, ids] of groups) await postStatus(ids, status);
      onChanged?.();
    } catch (caught) {
      applyRows(rows.map((row) => {
        const current = beforeUndo.find((item) => item.id === row.id);
        return current ? { ...row, status: current.status } : row;
      }));
      setError(caught instanceof Error ? caught.message : 'Could not undo that change.');
    } finally {
      saveLock.current = false;
    }
  }

  async function confirmDelete() {
    if (!confirmIds || confirmIds.length === 0 || deleting) return;
    const ids = confirmIds;
    const previous = rows;
    setDeleting(true);
    setError('');
    applyRows(rows.filter((row) => !ids.includes(row.id)));
    setSelected((current) => current.filter((id) => !ids.includes(id)));
    if (openId && ids.includes(openId)) setOpenId(null);
    setConfirmIds(null);
    try {
      const response = await fetch('/api/master/feedback', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', ids, species }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(body.error || 'Could not delete those notes.');
      onChanged?.();
    } catch (caught) {
      applyRows(previous);
      setError(caught instanceof Error ? caught.message : 'Could not delete those notes.');
    } finally {
      setDeleting(false);
    }
  }

  function toggleSelected(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function toggleSelectAll() {
    if (allVisibleSelected) {
      setSelected([]);
      return;
    }
    if (visibleIds.length > FEEDBACK_BULK_CAP) {
      setError(`Select up to ${FEEDBACK_BULK_CAP} notes at a time.`);
      setSelected(visibleIds.slice(0, FEEDBACK_BULK_CAP));
      return;
    }
    setSelected(visibleIds);
  }

  function changeFilter(next: FeedbackStatus) {
    setFilter(next);
    setSelecting(false);
    setSelected([]);
    setOpenId(null);
  }

  function changeType(next: string) {
    setType(next);
    setSelected([]);
  }

  const barPad = selecting ? 72 : 0;
  const toastBottom = frame.tabClearance + (selecting ? 80 : 12);

  function noteActions(row: Row) {
    if (selecting) return null;
    const marking = markingId === row.id;
    return (
      <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
        {row.status === 'new' ? (
          <button type="button" disabled={marking} onClick={() => { void setStatus([row.id], 'read', 'Moved to Read'); }} style={action}>
            {marking ? 'Marking…' : 'Mark read'}
          </button>
        ) : null}
        {row.status === 'read' ? (
          <button type="button" onClick={() => { void setStatus([row.id], 'new'); }} style={action}>Mark unread</button>
        ) : null}
        {row.status === 'archived' ? (
          <button type="button" onClick={() => { void setStatus([row.id], 'new'); }} style={action}>Restore</button>
        ) : null}
        {row.status !== 'archived' ? (
          <button type="button" onClick={() => { void setStatus([row.id], 'archived'); }} style={action}>Archive</button>
        ) : null}
        <button type="button" onClick={() => setConfirmIds([row.id])} style={danger}>Delete</button>
      </div>
    );
  }

  return (
    <div style={{ paddingBottom: barPad }}>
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
            {noteActions(open)}
          </article>
          <p style={{ color: '#5c665f', fontSize: 12 }}>Shown by household name, or an anonymous member id. No email on this card.</p>
        </div>
      ) : (
        <div>
          <h2 style={{ margin: '0 0 4px', fontFamily: 'var(--font-playfair), Georgia, serif' }}>Feedback</h2>
          {selecting ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <button type="button" onClick={() => { setSelecting(false); setSelected([]); }} style={chip(true)}>Cancel</button>
              <button type="button" onClick={toggleSelectAll} style={{ display: 'flex', alignItems: 'center', gap: 8, border: 0, background: 'transparent', color: '#2d4a3e', fontSize: 13, fontWeight: 700, fontFamily: 'inherit' }}>
                <span style={checkStyle(allVisibleSelected)}>{allVisibleSelected ? '✓' : ''}</span>
                Select all
              </button>
            </div>
          ) : (
            <>
              <p style={{ margin: '0 0 8px', color: '#4d5852', fontSize: 14 }}>{species === 'dog' ? 'Dog' : 'Human'} notes waiting for a look.</p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
                <button type="button" onClick={() => setSelecting(true)} style={{ borderRadius: 999, padding: '5px 10px', fontSize: 12, fontWeight: 700, border: '1px solid #2d4a3e', background: '#fffdf9', color: '#2d4a3e', fontFamily: 'inherit' }}>Select</button>
              </div>
            </>
          )}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            {(['new', 'read', 'archived'] as const).map((key) => (
              <button key={key} type="button" onClick={() => changeFilter(key)} style={chip(filter === key)}>{key === 'new' ? 'New' : key === 'read' ? 'Read' : 'Archived'} {counts[key]}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            {['all', 'concern', 'bug', 'idea'].map((key) => (
              <button key={key} type="button" onClick={() => changeType(key)} style={chip(type === key)}>{key === 'all' ? 'All types' : TYPE_LABEL[key]}</button>
            ))}
          </div>
          {error ? <p style={{ color: '#8f2a24' }}>{error}</p> : null}
          {visible.map((row) => {
            const checked = selectedVisible.includes(row.id);
            return (
              <article key={row.id} style={{ ...card, background: row.status === 'new' ? '#f7faf8' : '#fffdf9' }}>
                <button
                  type="button"
                  onClick={() => { if (selecting) toggleSelected(row.id); else setOpenId(row.id); }}
                  style={{ display: 'block', width: '100%', textAlign: 'left', border: 0, background: 'transparent', padding: 0, fontFamily: 'inherit' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {selecting ? <span style={checkStyle(checked)}>{checked ? '✓' : ''}</span> : null}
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
                {noteActions(row)}
              </article>
            );
          })}
        </div>
      )}
      {photo ? <ShopperPhotoViewer title="Feedback photo" code="" photos={[{ label: 'Photo', url: photo }]} onClose={() => setPhoto(null)} /> : null}
      {selecting ? (
        <div
          data-feedback-bar=""
          style={{
            position: 'fixed',
            left: 0,
            right: 0,
            bottom: frame.tabClearance,
            zIndex: 40,
            background: '#fffdf9',
            borderTop: '1px solid #e4ddd2',
            padding: '8px 10px',
            display: 'flex',
            gap: 6,
          }}
        >
          {filter !== 'archived' ? (
            <button
              type="button"
              data-feedback-bar-action=""
              disabled={selectedVisible.length === 0}
              onClick={() => { void setStatus(selectedVisible, primaryStatus(filter), filter === 'new' ? 'Moved to Read' : undefined); }}
              style={barBtn}
            >
              {primaryLabel(filter)} ({selectedVisible.length})
            </button>
          ) : (
            <button
              type="button"
              data-feedback-bar-action=""
              disabled={selectedVisible.length === 0}
              onClick={() => { void setStatus(selectedVisible, 'new'); }}
              style={barBtn}
            >
              Restore ({selectedVisible.length})
            </button>
          )}
          {filter !== 'archived' ? (
            <button
              type="button"
              disabled={selectedVisible.length === 0}
              onClick={() => { void setStatus(selectedVisible, 'archived'); }}
              style={barBtn}
            >
              Archive ({selectedVisible.length})
            </button>
          ) : null}
          <button
            type="button"
            data-feedback-bar-action=""
            disabled={selectedVisible.length === 0}
            onClick={() => setConfirmIds(selectedVisible)}
            style={{ ...barBtn, borderColor: '#f0c9c4', color: '#8f2a24', background: '#fff7f6' }}
          >
            Delete ({selectedVisible.length})
          </button>
        </div>
      ) : null}
      {toast ? (
        <div
          data-feedback-toast=""
          style={{
            position: 'fixed',
            left: 16,
            right: 16,
            bottom: toastBottom,
            zIndex: 45,
            background: '#2d4a3e',
            color: '#fff',
            borderRadius: 14,
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 14,
            fontWeight: 700,
            boxShadow: '0 8px 18px rgba(26,46,39,.18)',
          }}
        >
          <span>{toast.message}</span>
          <button type="button" onClick={() => { void undoToast(); }} style={{ border: 0, background: 'transparent', color: '#d7eadc', fontWeight: 700, fontFamily: 'inherit' }}>Undo</button>
        </div>
      ) : null}
      {confirmIds ? (
        <BottomSheetPortal onBackdropClick={() => { if (!deleting) setConfirmIds(null); }}>
          <div className="kyr-bottom-sheet" data-feedback-delete="" style={{ ...sheetPanelStyle, background: '#fff', borderRadius: '18px 18px 0 0', marginBottom: frame.tabClearance }} onClick={(event) => event.stopPropagation()}>
            <div style={{ ...sheetBodyStyle, padding: '1.1rem 1rem 0', textAlign: 'center' }}>
              <div aria-hidden="true" style={{ width: 44, height: 44, margin: '0 auto 10px', borderRadius: '50%', background: '#fdecea', color: '#c0392b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                  <path d="M5 7h14M10 7V5h4v2M8 7l.7 12h6.6L16 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <h2 style={{ margin: 0, fontSize: '1.2rem', color: '#1a2e27' }}>{deleteConfirmTitle(confirmIds.length)}</h2>
              <p style={{ margin: '8px 0 0', color: '#4d5c56', fontSize: '0.88rem', lineHeight: 1.4 }}>This can&apos;t be undone.</p>
            </div>
            <div style={{ ...sheetFooterStyle, padding: `0.6rem 1rem ${sheetFooterPad(0, frame.keyboardInset)}` }}>
              <button data-sheet-submit="" data-feedback-delete-submit="" type="button" disabled={deleting} onClick={() => { void confirmDelete(); }} style={{ width: '100%', background: '#c0392b', color: '#fff', border: 0, borderRadius: 12, padding: '0.85rem', fontWeight: 750, fontFamily: 'inherit' }}>
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
              <button type="button" onClick={() => setConfirmIds(null)} style={{ width: '100%', marginTop: 8, background: 'transparent', border: 0, color: '#2d4a3e', fontWeight: 650, fontFamily: 'inherit' }}>Cancel</button>
            </div>
          </div>
        </BottomSheetPortal>
      ) : null}
    </div>
  );
}

const card = { background: '#fffdf9', border: '1px solid #e7e0d4', borderRadius: 14, padding: 12, marginBottom: 8 };
const action = { border: '1px solid #d5e6da', background: '#fff', color: '#2d4a3e', borderRadius: 999, padding: '5px 10px', fontWeight: 700, fontFamily: 'inherit' };
const danger = { ...action, border: '1px solid #f0c9c4', color: '#8f2a24' };
const barBtn = { flex: 1, minHeight: 40, borderRadius: 12, border: '1px solid #d5e6da', background: '#fff', color: '#2d4a3e', fontWeight: 750, fontSize: 12, fontFamily: 'inherit' } as const;
function chip(on: boolean) {
  return { borderRadius: 999, padding: '5px 9px', fontSize: 12, fontWeight: 700, border: on ? '1px solid #2d4a3e' : '1px solid #e4ddd2', background: on ? '#2d4a3e' : '#fffdf9', color: on ? '#fff' : '#2b2a27', fontFamily: 'inherit' };
}
function checkStyle(on: boolean) {
  return {
    width: 22,
    height: 22,
    borderRadius: 6,
    border: on ? '1.5px solid #2d4a3e' : '1.5px solid #c9c1b2',
    background: on ? '#2d4a3e' : '#fff',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#fff',
    fontSize: 13,
    fontWeight: 800,
    flex: '0 0 22px',
  } as const;
}
