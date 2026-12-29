'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app/AppChrome';
import BrandLoadingScreen from '@/components/BrandLoadingScreen';
import TallyReviewSheet from '@/components/master/TallyReviewSheet';
import DogReviewSheet, { type DogReviewSeed } from '@/components/master/DogReviewSheet';
import { masterGradeLabel } from '@/lib/master/gradeLabel';
import MasterDealsPanel from '@/components/master/MasterDealsPanel';
import MasterTrendsPanel from '@/components/master/MasterTrendsPanel';
import { lastUsedLine } from '@/lib/account/lastActive';
import InviteAckNote from '@/components/master/InviteAckNote';
import BarcodeLinkQueue from '@/components/master/BarcodeLinkQueue';
import ShopperPhotoViewer, { reviewPhotos } from '@/components/master/ShopperPhotoViewer';
import AutoLinkedBarcodes from '@/components/master/AutoLinkedBarcodes';
import { supabase } from '@/lib/supabase';

type Invite = {
  id: string;
  token: string;
  label: string | null;
  link: string;
  status: 'unused' | 'used' | 'revoked';
  used_by_email: string | null;
  used_at: string | null;
  last_active_at: string | null;
  grade_notice_acknowledged_at: string | null;
};

type Tab = 'invites' | 'tally' | 'tokens' | 'feedback' | 'inbox' | 'launches' | 'deals' | 'trends' | 'links' | 'linked';
type Species = 'human' | 'dog';

type LaunchSignup = {
  email: string;
  created_at: string;
};

type TallyRow = {
  id: string;
  barcode: string | null;
  pack_count?: string | null;
  form?: string | null;
  category?: string | null;
  inactive_lines?: string[] | null;
  front_photo_path?: string | null;
  front_photo_url?: string | null;
  ingredients_photo_path?: string | null;
  facts_photo_path?: string | null;
  photos?: { front: string | null; ingredients: string | null; facts: string | null };
  product_name: string;
  brand_name: string | null;
  last_verdict: string | null;
  scan_count: number;
  status: 'new' | 'added' | 'ignored';
  latest_payload?: unknown;
};

type TokenRow = {
  id: string;
  raw_token: string;
  hit_count: number;
  sample_products: { product_name?: string; brand_name?: string; barcode?: string }[];
  status: 'open' | 'locked' | 'ignored';
};

type DogInboxRow = {
  id: string;
  product_name: string | null;
  brand_name: string | null;
  barcode?: string | null;
  pack_count?: string | null;
  form?: string | null;
  category?: string | null;
  front_photo_path?: string | null;
  inactive_lines: string[];
  verdict: string | null;
  status: string;
  created_at: string;
  photos?: { front: string | null; ingredients: string | null; facts: string | null };
};

type FeedbackRow = {
  id: string;
  user_email: string | null;
  category: string;
  message: string;
  status: 'new' | 'resolved';
  created_at: string;
};

function signupWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Signed up';
  return `Signed up ${date.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}`;
}

function downloadCsv(name: string, header: string[], rows: string[][]) {
  const lines = [header, ...rows].map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

async function token(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export default function MasterInvitesPage() {
  const [gate, setGate] = useState<'checking' | 'denied' | 'ready'>('checking');
  const [label, setLabel] = useState('');
  const [invites, setInvites] = useState<Invite[]>([]);
  const [fresh, setFresh] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  const [tab, setTab] = useState<Tab>('invites');
  const [tallyFilter, setTallyFilter] = useState('new');
  const [tokenFilter, setTokenFilter] = useState('open');
  const [feedbackFilter, setFeedbackFilter] = useState('new');
  const [tally, setTally] = useState<TallyRow[]>([]);
  const [reviewRow, setReviewRow] = useState<TallyRow | null>(null);
  const [dogReview, setDogReview] = useState<DogReviewSeed | null>(null);
  const [inboxViewer, setInboxViewer] = useState<{ title: string; code: string; photos: ReturnType<typeof reviewPhotos>; startIndex: number } | null>(null);
  const [tokens, setTokens] = useState<TokenRow[]>([]);
  const [feedback, setFeedback] = useState<FeedbackRow[]>([]);
  const [counts, setCounts] = useState({ tally: 0, tokens: 0, feedback: 0, links: 0, autoLinks: 0, dogTally: 0, dogTokens: 0, dogInbox: 0 });
  const [species, setSpecies] = useState<Species>('human');
  const [inbox, setInbox] = useState<DogInboxRow[]>([]);
  const [inboxFilter, setInboxFilter] = useState('inbox');
  const [launches, setLaunches] = useState<LaunchSignup[]>([]);
  const [launchNote, setLaunchNote] = useState('');

  async function load() {
    const access = await token();
    if (!access) {
      setGate('denied');
      return;
    }
    const gateRes = await fetch('/api/master', { headers: { Authorization: `Bearer ${access}` } });
    const gateJson = await gateRes.json() as { master?: boolean };
    if (!gateJson.master) {
      setGate('denied');
      return;
    }
    const [list, countsRes] = await Promise.all([
      fetch('/api/master/invites', { headers: { Authorization: `Bearer ${access}` } }),
      fetch('/api/master/counts', { headers: { Authorization: `Bearer ${access}` } }),
    ]);
    const body = await list.json() as { invites?: Invite[]; error?: string };
    if (!list.ok) {
      setError(body.error || 'Invite list is not ready yet.');
      setGate('ready');
      return;
    }
    setInvites(body.invites ?? []);
    const [tallyRows, tokenRows, feedbackRows] = await Promise.all([
      loadQueue('/api/master/tally', 'new'),
      loadQueue('/api/master/tokens', 'open'),
      loadQueue('/api/master/feedback', 'new'),
    ]);
    if (tallyRows) setTally(tallyRows as TallyRow[]);
    if (tokenRows) setTokens(tokenRows as TokenRow[]);
    if (feedbackRows) setFeedback(feedbackRows as FeedbackRow[]);
    if (countsRes.ok) {
      const open = await countsRes.json() as { tally?: number; tokens?: number; feedback?: number; links?: number; autoLinks?: number; dog?: { tally?: number; tokens?: number; inbox?: number } };
      setCounts({ tally: open.tally ?? 0, tokens: open.tokens ?? 0, feedback: open.feedback ?? 0, links: open.links ?? 0, autoLinks: open.autoLinks ?? 0, dogTally: open.dog?.tally ?? 0, dogTokens: open.dog?.tokens ?? 0, dogInbox: open.dog?.inbox ?? 0 });
    }
    const launchRes = await fetch('/api/launch-signup', { headers: { Authorization: `Bearer ${access}` } });
    if (launchRes.ok) {
      const launchBody = await launchRes.json() as { signups?: LaunchSignup[] };
      setLaunches(launchBody.signups ?? []);
      setLaunchNote('');
    } else {
      const launchBody = await launchRes.json().catch(() => ({})) as { error?: string };
      setLaunchNote(launchBody.error || 'Launch emails are not ready yet.');
    }
    setGate('ready');
  }

  async function refreshCounts() {
    const access = await token();
    if (!access) return;
    const res = await fetch('/api/master/counts', { headers: { Authorization: `Bearer ${access}` } });
    if (!res.ok) return;
    const open = await res.json() as { tally?: number; tokens?: number; feedback?: number; links?: number; autoLinks?: number; dog?: { tally?: number; tokens?: number; inbox?: number } };
    setCounts({ tally: open.tally ?? 0, tokens: open.tokens ?? 0, feedback: open.feedback ?? 0, links: open.links ?? 0, autoLinks: open.autoLinks ?? 0, dogTally: open.dog?.tally ?? 0, dogTokens: open.dog?.tokens ?? 0, dogInbox: open.dog?.inbox ?? 0 });
  }

  useEffect(() => { void load(); }, []);

  async function createInvite() {
    setError('');
    const access = await token();
    if (!access) return;
    const res = await fetch('/api/master/invites', {
      method: 'POST',
      headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ label }),
    });
    const body = await res.json() as { link?: string; error?: string };
    if (!res.ok || !body.link) {
      setError(body.error || 'Could not create the invite.');
      return;
    }
    setFresh(body.link);
    setLabel('');
    await load();
  }

  async function copy(link: string, id: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(id);
    } catch {
      setCopied('');
    }
  }

  async function loadQueue(path: string, filter: string, forSpecies: Species = species) {
    const access = await token();
    if (!access) return null;
    const query = new URLSearchParams();
    if (filter) query.set('status', filter);
    if (forSpecies === 'dog') query.set('species', 'dog');
    const suffix = query.toString() ? `?${query.toString()}` : '';
    const res = await fetch(`${path}${suffix}`, { headers: { Authorization: `Bearer ${access}` } });
    const body = await res.json() as { rows?: unknown[]; error?: string };
    if (!res.ok) {
      setError(body.error || 'That list is not ready yet.');
      return null;
    }
    return body.rows ?? [];
  }

  async function setStatus(path: string, id: string, previous: string, status: string, reload: () => Promise<void>) {
    const access = await token();
    if (!access) return;
    const dog = species === 'dog' && (path.includes('/tally') || path.includes('/tokens') || path.includes('/dog-inbox'));
    const key = path.endsWith('/tokens') ? (dog ? 'dogTokens' : 'tokens') : path.endsWith('/feedback') ? 'feedback' : path.includes('/dog-inbox') ? 'dogInbox' : dog ? 'dogTally' : 'tally';
    const openStatus = key === 'tokens' || key === 'dogTokens' ? 'open' : key === 'dogInbox' ? 'inbox' : 'new';
    const delta = (status === openStatus ? 1 : 0) - (previous === openStatus ? 1 : 0);
    if (delta !== 0) {
      setCounts((current) => ({ ...current, [key]: Math.max(0, current[key] + delta) }));
    }
    const target = dog && !path.includes('species=dog') ? `${path}${path.includes('?') ? '&' : '?'}species=dog` : path;
    const res = await fetch(target, {
      method: 'POST',
      headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    if (!res.ok) {
      const body = await res.json() as { error?: string };
      setError(body.error || 'Could not update that row.');
      await refreshCounts();
      return;
    }
    await reload();
    await refreshCounts();
  }

  async function revoke(id: string) {
    const access = await token();
    if (!access) return;
    const res = await fetch('/api/master/invites/revoke', {
      method: 'POST',
      headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) {
      const body = await res.json() as { error?: string };
      setError(body.error || 'Could not revoke that invite.');
      return;
    }
    await load();
  }

  async function removeInvite(id: string) {
    const access = await token();
    if (!access) return;
    const res = await fetch('/api/master/invites', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) {
      const body = await res.json() as { error?: string };
      setError(body.error || 'Could not delete that invite.');
      return;
    }
    setInvites((rows) => rows.filter((row) => row.id !== id));
  }

  if (gate === 'checking') return <AppShell active="master" initialMaster={false}><BrandLoadingScreen fill /></AppShell>;
  if (gate === 'denied') {
    return (
      <AppShell active="master" initialMaster={false}>
        <div className="min-h-full bg-[#f1ece2] px-4 py-6 text-[#1a1a1a]">
          <p>This page is for the admin account.</p>
          <Link href="/account" className="text-[#2d4a3e] underline">Sign in</Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell active="master" initialMaster>
      <div className="min-h-full min-w-0 max-w-full overflow-x-clip bg-[#f1ece2] px-4 pt-4 pb-6 text-[#1a1a1a] [overflow-wrap:anywhere]">
        {tab === 'links' ? (
          <BarcodeLinkQueue onBack={() => setTab('invites')} species={species} />
        ) : tab === 'linked' ? (
          <AutoLinkedBarcodes onBack={() => setTab('invites')} species={species} />
        ) : (
        <>
        <h1 className="font-serif text-2xl mb-3">Master</h1>
        <div className="grid grid-cols-2 gap-1 mb-4 p-1 rounded-2xl bg-white border border-[#dad2c3]">
          {([
            ['human', 'Human', counts.tally + counts.tokens + counts.feedback],
            ['dog', 'Dog', counts.dogTally + counts.dogTokens + counts.dogInbox],
          ] as const).map(([key, labelText, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setSpecies(key);
                setTab('invites');
                setError('');
                if (key === 'dog') {
                  void loadQueue('/api/master/tally', 'new', 'dog').then((rows) => { if (rows) setTally(rows as TallyRow[]); });
                  void loadQueue('/api/master/tokens', 'open', 'dog').then((rows) => { if (rows) setTokens(rows as TokenRow[]); });
                  void loadQueue('/api/master/dog-inbox', 'inbox', 'dog').then((rows) => { if (rows) setInbox(rows as DogInboxRow[]); });
                  void loadQueue('/api/master/feedback', 'new', 'dog').then((rows) => { if (rows) setFeedback(rows as FeedbackRow[]); });
                } else {
                  void loadQueue('/api/master/tally', tallyFilter, 'human').then((rows) => { if (rows) setTally(rows as TallyRow[]); });
                  void loadQueue('/api/master/tokens', tokenFilter, 'human').then((rows) => { if (rows) setTokens(rows as TokenRow[]); });
                }
              }}
              className={`min-h-11 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 ${species === key ? (key === 'dog' ? 'bg-[#46627a] text-white' : 'bg-[#2d4a3e] text-white') : 'bg-transparent text-[#3a3a3a]'}`}
            >
              {key === 'dog' ? <span aria-hidden="true">🐕</span> : null}
              {labelText}
              {count > 0 ? <span className={`min-w-5 px-1.5 rounded-full text-[11px] leading-5 font-bold ${species === key ? 'bg-white text-[#2d4a3e]' : 'bg-[#2d4a3e] text-white'}`}>{count}</span> : null}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 mb-4">
          {(species === 'dog' ? [
            ['invites', 'Invites', invites.filter((row) => row.status === 'used').length, false],
            ['tally', 'Dog Instant Grade Tally', counts.dogTally, true],
            ['tokens', 'Dog Unlocked Tokens', counts.dogTokens, true],
            ['inbox', 'Dog Review Inbox', counts.dogInbox, true],
            ['feedback', 'Dog Feedback', counts.feedback, true],
          ] as const : [
            ['invites', 'Invites', invites.filter((row) => row.status === 'used').length, false],
            ['tally', 'Instant Grade Tally', counts.tally, true],
            ['tokens', 'Unlocked Tokens', counts.tokens, true],
            ['feedback', 'Feedback', counts.feedback, true],
          ] as const).map(([key, labelText, count, alert]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                setError('');
                if (key === 'tally') void loadQueue('/api/master/tally', tallyFilter).then((rows) => { if (rows) setTally(rows as TallyRow[]); });
                if (key === 'tokens') void loadQueue('/api/master/tokens', tokenFilter).then((rows) => { if (rows) setTokens(rows as TokenRow[]); });
                if (key === 'feedback') void loadQueue('/api/master/feedback', feedbackFilter).then((rows) => { if (rows) setFeedback(rows as FeedbackRow[]); });
                if (key === 'inbox') void loadQueue('/api/master/dog-inbox', inboxFilter).then((rows) => { if (rows) setInbox(rows as DogInboxRow[]); });
              }}
              className={`w-full min-w-0 min-h-11 px-2 py-2.5 rounded-xl text-sm font-semibold leading-tight inline-flex flex-col items-center justify-center gap-1 ${tab === key ? 'bg-[#2d4a3e] text-white' : 'bg-white border border-[#dad2c3] shadow-[0_2px_8px_rgba(26,46,39,0.065)] text-[#3a3a3a]'}`}
            >
              <span className="inline-flex items-center gap-1.5">
                {labelText}
                {alert && count > 0 ? (
                  <span className={`min-w-5 px-1.5 rounded-full text-[11px] leading-5 font-bold ${tab === key ? 'bg-white text-[#2d4a3e]' : 'bg-[#2d4a3e] text-white'}`}>{count}</span>
                ) : null}
              </span>
              {!alert && count > 0 ? (
                <span className={`text-[11px] font-medium ${tab === key ? 'text-white/75' : 'text-[#6b756f]'}`}>{count} used</span>
              ) : null}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => { setTab('launches'); setError(''); }}
          className={`w-full mb-2 px-3 py-2.5 rounded-xl text-sm font-semibold leading-tight ${tab === 'launches' ? 'bg-[#2d4a3e] text-white border border-[#c4a574]' : 'bg-white text-[#3a3a3a] border border-dashed border-[#c4a574]'}`}
        >
          <span className="block">Launch emails</span>
          <span className={`block text-[11px] font-medium mt-0.5 ${tab === 'launches' ? 'text-white/80' : 'text-[#6b756f]'}`}>
            {`"Notify me" list · ${launches.length}`}
          </span>
        </button>
        <button
          type="button"
          onClick={() => { setTab('links'); setError(''); }}
          className="w-full mb-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-white border border-[#dad2c3] text-[#3a3a3a] inline-flex items-center justify-center gap-2"
        >
          Barcode links
          {counts.links > 0 ? <span className="min-w-5 px-1.5 rounded-full bg-[#2d4a3e] text-white text-[11px] leading-5 font-bold">{counts.links}</span> : null}
        </button>
        <button
          type="button"
          onClick={() => { setTab('linked'); setError(''); }}
          className="w-full mb-2 px-3 py-2.5 rounded-xl text-sm font-semibold bg-white border border-[#dad2c3] text-[#3a3a3a] inline-flex items-center justify-center gap-2"
        >
          Auto-linked barcodes
          {counts.autoLinks > 0 ? <span className="min-w-5 px-1.5 rounded-full bg-[#2d4a3e] text-white text-[11px] leading-5 font-bold">{counts.autoLinks}</span> : null}
        </button>
        <div className="grid grid-cols-2 gap-2 mb-4">
          <button type="button" onClick={() => setTab('deals')} className={`w-full min-h-11 px-2 py-2.5 rounded-xl text-sm font-semibold ${tab === 'deals' ? 'bg-[#1D4ED8] text-white' : 'bg-white border border-[#dad2c3] text-[#3a3a3a]'}`}>Deal$</button>
          <button type="button" onClick={() => setTab('trends')} className={`w-full min-h-11 px-2 py-2.5 rounded-xl text-sm font-semibold ${tab === 'trends' ? 'bg-[#1D4ED8] text-white' : 'bg-white border border-[#dad2c3] text-[#3a3a3a]'}`}>Trends</button>
        </div>
        <Link href="/master/most-saved" className="mb-4 flex min-h-11 items-center justify-center rounded-xl border border-[#dad2c3] bg-white text-sm font-semibold text-[#3a3a3a]">Most saved</Link>
        {error && tab !== 'invites' && tab !== 'deals' && tab !== 'trends' ? <p className="text-sm text-[#8a2a1f] mb-4">{error}</p> : null}
        {tab === 'launches' ? (
          <section>
            <h2 className="font-serif text-2xl mb-2">Launch emails</h2>
            <p className="text-sm text-[#5c665f] mb-4">
              Emails left on the landing page &ldquo;Notify me&rdquo; form. These people asked to hear when Know Your Remedy opens. None of them created an account.
            </p>
            <div className="bg-white border border-[#dad2c3] rounded-xl p-4 mb-4 text-sm space-y-2">
              <p className="flex items-center gap-3">
                <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#f6e7c1] text-[#8a6a12]">Notify me</span>
                <span className="text-[#5c665f]">Asked to be emailed at launch</span>
              </p>
              <p className="flex items-center gap-3">
                <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#2d4a3e] text-white">Created account</span>
                <span className="text-[#5c665f]">Signed up and can log in</span>
              </p>
            </div>
            {launchNote ? <p className="text-sm text-[#8a2a1f] mb-4">{launchNote}</p> : null}
            {!launchNote && launches.length === 0 ? <p className="text-sm text-[#5c665f]">No launch emails yet.</p> : null}
            <ul className="space-y-3">
              {launches.map((row) => (
                <li key={row.email} className="bg-white border border-[#dad2c3] shadow-[0_2px_8px_rgba(26,46,39,0.065)] rounded-xl p-4 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold break-all">{row.email}</p>
                    <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#f6e7c1] text-[#8a6a12]">Notify me</span>
                  </div>
                  <p className="text-[#3a3a3a] mt-2">Asked to be emailed at launch. Did not create an account.</p>
                  <p className="text-[#5c665f] mt-2">{signupWhen(row.created_at)}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {tab === 'deals' ? <MasterDealsPanel species={species} /> : null}
        {tab === 'trends' ? <MasterTrendsPanel species={species} /> : null}
        {tab !== 'invites' ? null : (
        <>
        <h2 className="font-serif text-2xl mb-2">Invite links</h2>
        <p className="text-sm text-[#5c665f] mb-6">One-time founding tester links. Each link works once.</p>
        <form
          className="bg-white border border-[#dad2c3] shadow-[0_2px_8px_rgba(26,46,39,0.065)] rounded-xl p-5 mb-6"
          onSubmit={(event) => { event.preventDefault(); void createInvite(); }}
        >
          <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" htmlFor="invite-label">Label</label>
          <input
            id="invite-label"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Mom"
            className="w-full px-3 py-2.5 border border-[#d5ccb9] rounded-md text-sm mb-3"
          />
          <button type="submit" className="w-full px-4 py-3 bg-[#2d4a3e] text-white text-sm font-semibold rounded-md">
            Create invite link
          </button>
          {fresh ? (
            <div className="mt-4">
              <p className="text-xs break-all mb-2">{fresh}</p>
              <button type="button" onClick={() => void copy(fresh, 'fresh')} className="text-sm text-[#2d4a3e] underline">
                {copied === 'fresh' ? 'Copied' : 'Copy link'}
              </button>
            </div>
          ) : null}
        </form>
        {error ? <p className="text-sm text-[#8a2a1f] mb-4">{error}</p> : null}
        <p className="text-sm mb-4">
          <span className="font-semibold">{invites.filter((row) => row.status === 'unused').length} unused</span>
          <span className="text-[#5c665f]"> · {invites.filter((row) => row.status === 'used').length} used · {invites.filter((row) => row.status === 'revoked').length} revoked</span>
        </p>
        <ul className="space-y-3">
          {invites.map((invite) => (
            <li key={invite.id} className={`bg-white border shadow-[0_2px_8px_rgba(26,46,39,0.065)] rounded-xl p-4 text-sm ${invite.status === 'used' ? 'border-[#2d4a3e]' : 'border-[#dad2c3]'}`}>
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold">{invite.label || 'Untitled invite'}</p>
                <span className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold ${invite.status === 'used' ? 'bg-[#2d4a3e] text-white' : invite.status === 'revoked' ? 'bg-[#f3e6e2] text-[#8a3b32]' : 'bg-[#f4f1ea] text-[#5c574e]'}`}>
                  {invite.status === 'used' ? 'Created account' : invite.status === 'revoked' ? 'Revoked' : 'Unused'}
                </span>
              </div>
              {invite.status === 'used' ? (
                <>
                  <p className="text-[#1a1a1a] mt-2">
                    {lastUsedLine(invite.used_by_email, invite.last_active_at, invite.used_at)}
                  </p>
                  <InviteAckNote at={invite.grade_notice_acknowledged_at} />
                </>
              ) : (
                <p className="text-[#5c665f] mt-2">{invite.status === 'revoked' ? 'This link can no longer be used.' : 'Still available.'}</p>
              )}
              {invite.status === 'unused' ? (
                <div className="flex gap-4 mt-2">
                  <button type="button" className="text-[#2d4a3e] underline" onClick={() => void copy(invite.link, invite.id)}>
                    {copied === invite.id ? 'Copied' : 'Copy'}
                  </button>
                  <button type="button" className="text-[#8a2a1f] underline" onClick={() => void revoke(invite.id)}>Revoke</button>
                </div>
              ) : null}
              {invite.status === 'revoked' ? (
                <button type="button" className="mt-2 text-[#8a2a1f] underline" onClick={() => void removeInvite(invite.id)}>Delete</button>
              ) : null}
            </li>
          ))}
        </ul>
        </>
        )}
        {tab === 'tally' ? (
          <QueuePanel
            filter={tallyFilter}
            filters={['', 'new', 'added', 'ignored']}
            onFilter={(value) => {
              setTallyFilter(value);
              void loadQueue('/api/master/tally', value).then((rows) => { if (rows) setTally(rows as TallyRow[]); });
            }}
            onExport={() => downloadCsv(species === 'dog' ? 'dog-instant-grade-tally.csv' : 'instant-grade-tally.csv', ['product', 'brand', 'barcode', 'verdict', 'scans', 'status'], tally.map((row) => [row.product_name, row.brand_name ?? '', row.barcode ?? '', masterGradeLabel(row.last_verdict), String(row.scan_count), row.status]))}
          >
            {tally.map((row) => (
              <li key={row.id} className="bg-white border border-[#dad2c3] shadow-[0_2px_8px_rgba(26,46,39,0.065)] rounded-xl p-4 text-sm">
                <p className="font-semibold">{row.product_name}</p>
                <p className="text-[#5c665f] mt-1">{row.brand_name || 'No brand'} · {row.barcode || 'No barcode'} · {masterGradeLabel(row.last_verdict)} · {row.scan_count} scans</p>
                <button type="button" onClick={() => {
                  if (species === 'human') setReviewRow(row);
                  else setDogReview({
                    tallyId: row.id,
                    brand: row.brand_name ?? '',
                    name: row.product_name,
                    barcode: row.barcode ?? '',
                    form: (row as TallyRow & { form?: string | null }).form ?? '',
                    sizeOrCount: (row as TallyRow & { pack_count?: string | null }).pack_count ?? '',
                    category: (row as TallyRow & { category?: string | null }).category ?? '',
                    lines: ((row as TallyRow & { inactive_lines?: string[] | null }).inactive_lines ?? []).join('\n'),
                    frontPhotoPath: (row as TallyRow & { front_photo_path?: string | null }).front_photo_path ?? null,
                    frontUrl: (row as TallyRow & { front_photo_url?: string | null }).front_photo_url ?? null,
                    photos: (row as TallyRow).photos ?? { front: (row as TallyRow).front_photo_url ?? null, ingredients: null, facts: null },
                  });
                }} className={`mt-3 px-3 py-1.5 rounded-full text-xs font-semibold text-white ${species === 'dog' ? 'bg-[#2d4a3e]' : 'bg-[#1D4ED8]'}`}>
                  {row.status === 'added' ? 'Review' : 'Review & Add'}
                </button>
                <StatusButtons current={row.status} options={['new', 'added', 'ignored']} onPick={(status) => void setStatus('/api/master/tally', row.id, row.status, status, async () => {
                  const rows = await loadQueue('/api/master/tally', tallyFilter);
                  if (rows) setTally(rows as TallyRow[]);
                })} />
              </li>
            ))}
          </QueuePanel>
        ) : null}
        {tab === 'tokens' ? (
          <QueuePanel
            filter={tokenFilter}
            filters={['', 'open', 'locked', 'ignored']}
            onFilter={(value) => {
              setTokenFilter(value);
              void loadQueue('/api/master/tokens', value).then((rows) => { if (rows) setTokens(rows as TokenRow[]); });
            }}
            onExport={() => downloadCsv('unlocked-tokens.csv', ['token', 'hits', 'status', 'samples'], tokens.map((row) => [row.raw_token, String(row.hit_count), row.status, (row.sample_products ?? []).map((item) => item.product_name || '').join('; ')]))}
          >
            {tokens.map((row) => (
              <li key={row.id} className="bg-white border border-[#dad2c3] shadow-[0_2px_8px_rgba(26,46,39,0.065)] rounded-xl p-4 text-sm">
                <p className="font-semibold">{row.raw_token}</p>
                <p className="text-[#5c665f] mt-1">{row.hit_count} hits</p>
                <p className="text-[#5c665f] mt-1">{(row.sample_products ?? []).map((item) => [item.brand_name, item.product_name, item.barcode].filter(Boolean).join(' · ')).join(' | ') || 'No sample yet'}</p>
                <StatusButtons current={row.status} options={['open', 'locked', 'ignored']} onPick={(status) => void setStatus('/api/master/tokens', row.id, row.status, status, async () => {
                  const rows = await loadQueue('/api/master/tokens', tokenFilter);
                  if (rows) setTokens(rows as TokenRow[]);
                })} />
              </li>
            ))}
          </QueuePanel>
        ) : null}
        {tab === 'inbox' ? (
          <QueuePanel
            filter={inboxFilter}
            filters={['', 'inbox', 'reviewed', 'ignored']}
            onFilter={(value) => {
              setInboxFilter(value);
              void loadQueue('/api/master/dog-inbox', value).then((rows) => { if (rows) setInbox(rows as DogInboxRow[]); });
            }}
            onExport={() => downloadCsv('dog-review-inbox.csv', ['when', 'product', 'brand', 'verdict', 'status'], inbox.map((row) => [row.created_at, row.product_name ?? '', row.brand_name ?? '', masterGradeLabel(row.verdict), row.status]))}
          >
            {inbox.map((row) => (
              <li key={row.id} className="bg-white border border-[#dad2c3] shadow-[0_2px_8px_rgba(26,46,39,0.065)] rounded-xl p-4 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold">{row.product_name || 'Dog scan'}</p>
                  <GradePill label={masterGradeLabel(row.verdict)} />
                </div>
                <p className="text-[#5c665f] mt-1">{row.brand_name || 'No brand'}</p>
                <button type="button" onClick={() => setDogReview({
                  inboxId: row.id,
                  brand: row.brand_name ?? '',
                  name: row.product_name ?? '',
                  barcode: row.barcode ?? '',
                  form: row.form ?? '',
                  sizeOrCount: row.pack_count ?? '',
                  category: row.category ?? '',
                  lines: (row.inactive_lines ?? []).join('\n'),
                  frontPhotoPath: row.front_photo_path ?? null,
                  frontUrl: row.photos?.front ?? null,
                  photos: row.photos ?? { front: null, ingredients: null, facts: null },
                })} className="mt-3 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#2d4a3e] text-white">
                  Review & Add
                </button>
                <p className="text-[#5c665f] mt-1">{new Date(row.created_at).toLocaleString()}</p>
                {row.inactive_lines?.length ? <p className="mt-2 whitespace-pre-wrap">{row.inactive_lines.join(', ')}</p> : null}
                <div className="flex gap-2 mt-3 overflow-x-auto">
                  {reviewPhotos(row.photos).map((photo, index) => (
                    <button key={photo.label} type="button" onClick={() => setInboxViewer({ title: row.product_name || 'Dog scan', code: row.barcode ?? '', photos: reviewPhotos(row.photos), startIndex: index })} className="border-0 bg-transparent p-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.url} alt="" className="h-24 w-24 object-contain rounded-lg bg-[#f4f1ea]" />
                    </button>
                  ))}
                </div>
                <StatusButtons current={row.status} options={['inbox', 'reviewed', 'ignored']} onPick={(status) => void setStatus('/api/master/dog-inbox', row.id, row.status, status, async () => {
                  const rows = await loadQueue('/api/master/dog-inbox', inboxFilter);
                  if (rows) setInbox(rows as DogInboxRow[]);
                })} />
              </li>
            ))}
          </QueuePanel>
        ) : null}
        {tab === 'feedback' ? (
          <QueuePanel
            filter={feedbackFilter}
            filters={['', 'new', 'resolved']}
            onFilter={(value) => {
              setFeedbackFilter(value);
              void loadQueue('/api/master/feedback', value).then((rows) => { if (rows) setFeedback(rows as FeedbackRow[]); });
            }}
            onExport={() => downloadCsv('feedback.csv', ['when', 'category', 'email', 'status', 'message'], feedback.map((row) => [row.created_at, row.category, row.user_email ?? '', row.status, row.message]))}
          >
            {feedback.map((row) => (
              <li key={row.id} className="bg-white border border-[#dad2c3] shadow-[0_2px_8px_rgba(26,46,39,0.065)] rounded-xl p-4 text-sm">
                <p className="font-semibold capitalize">{row.category} · {row.user_email || 'No email'}</p>
                <p className="text-[#5c665f] mt-1">{new Date(row.created_at).toLocaleString()}</p>
                <p className="mt-2 whitespace-pre-wrap">{row.message}</p>
                <StatusButtons current={row.status} options={['new', 'resolved']} onPick={(status) => void setStatus('/api/master/feedback', row.id, row.status, status, async () => {
                  const rows = await loadQueue('/api/master/feedback', feedbackFilter);
                  if (rows) setFeedback(rows as FeedbackRow[]);
                })} />
              </li>
            ))}
          </QueuePanel>
        ) : null}
        <p className="mt-6 text-sm"><Link href={species === 'dog' ? '/master/compare-readers?species=dog' : '/master/compare-readers'} className="text-[#2d4a3e] underline">Compare readers</Link></p>
        {inboxViewer ? <ShopperPhotoViewer title={inboxViewer.title} code={inboxViewer.code} photos={inboxViewer.photos} startIndex={inboxViewer.startIndex} onClose={() => setInboxViewer(null)} /> : null}
        {dogReview ? (
          <DogReviewSheet
            seed={dogReview}
            onClose={() => setDogReview(null)}
            onAdded={() => {
              void loadQueue('/api/master/dog-inbox', inboxFilter).then((rows) => { if (rows) setInbox(rows as DogInboxRow[]); });
              void loadQueue('/api/master/tally', tallyFilter, 'dog').then((rows) => { if (rows) setTally(rows as TallyRow[]); });
            }}
          />
        ) : null}
        {reviewRow ? (
          <TallyReviewSheet
            row={reviewRow}
            onClose={() => setReviewRow(null)}
            onAdded={(id) => {
              setTally((current) => current.flatMap((item) => {
                if (item.id !== id) return [item];
                if (tallyFilter === 'new') return [];
                return [{ ...item, status: 'added' }];
              }));
              setCounts((current) => ({ ...current, tally: Math.max(0, current.tally - (reviewRow.status === 'new' ? 1 : 0)) }));
            }}
          />
        ) : null}
        </>
        )}
      </div>
    </AppShell>
  );
}

function QueuePanel({
  filter,
  filters,
  onFilter,
  onExport,
  children,
}: {
  filter: string;
  filters: string[];
  onFilter: (value: string) => void;
  onExport: () => void;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {filters.map((value) => (
          <button key={value || 'all'} type="button" onClick={() => onFilter(value)} className={`px-3 py-1 rounded-full text-xs font-semibold ${filter === value ? 'bg-[#2d4a3e] text-white' : 'bg-white border border-[#d7cebe]'}`}>
            {value ? value[0].toUpperCase() + value.slice(1) : 'All'}
          </button>
        ))}
        <button type="button" onClick={onExport} className="px-3 py-1 rounded-full text-xs font-semibold bg-white border border-[#d7cebe]">Export CSV</button>
      </div>
      <ul className="space-y-3">{children}</ul>
    </div>
  );
}

function GradePill({ label }: { label: string }) {
  const tone = label === 'Clean'
    ? { background: '#27ae60', color: '#ffffff' }
    : label === 'Usable'
      ? { background: '#c4a035', color: '#000000' }
      : label === 'Not clean'
        ? { background: '#c0392b', color: '#ffffff' }
        : { background: '#e5dfd4', color: '#1a2e27' };
  return <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold" style={tone}>{label}</span>;
}

function StatusButtons({ current, options, onPick }: { current: string; options: string[]; onPick: (status: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2 mt-3">
      {options.map((status) => (
        <button key={status} type="button" onClick={() => onPick(status)} className={`px-2.5 py-1 rounded-full text-xs font-semibold ${current === status ? 'bg-[#2d4a3e] text-white' : 'bg-[#f4f1ea] text-[#3a3a3a]'}`}>
          {status[0].toUpperCase() + status.slice(1)}
        </button>
      ))}
    </div>
  );
}
