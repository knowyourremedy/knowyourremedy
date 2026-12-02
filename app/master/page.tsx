'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

type Invite = {
  id: string;
  token: string;
  label: string | null;
  link: string;
  status: 'unused' | 'used' | 'revoked';
  used_by_email: string | null;
  used_at: string | null;
};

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
    const list = await fetch('/api/master/invites', { headers: { Authorization: `Bearer ${access}` } });
    const body = await list.json() as { invites?: Invite[]; error?: string };
    if (!list.ok) {
      setError(body.error || 'Invite list is not ready yet.');
      setGate('ready');
      return;
    }
    setInvites(body.invites ?? []);
    setGate('ready');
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

  if (gate === 'checking') return <main className="min-h-screen bg-[#faf7f2]" />;
  if (gate === 'denied') {
    return (
      <main className="min-h-screen bg-[#faf7f2] px-6 py-16 text-[#1a1a1a]">
        <p>This page is for the admin account.</p>
        <Link href="/account" className="text-[#2d4a3e] underline">Sign in</Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf7f2] text-[#1a1a1a]">
      <div className="max-w-xl mx-auto px-6 py-12">
        <h1 className="font-serif text-3xl mb-2">Invite links</h1>
        <p className="text-sm text-[#5c665f] mb-6">One-time founding tester links. Each link works once.</p>
        <form
          className="bg-white border border-[#e5e3dc] rounded-xl p-5 mb-6"
          onSubmit={(event) => { event.preventDefault(); void createInvite(); }}
        >
          <label className="block text-xs font-semibold uppercase tracking-wide mb-1.5" htmlFor="invite-label">Label</label>
          <input
            id="invite-label"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Mom"
            className="w-full px-3 py-2.5 border border-[#d4d1c5] rounded-md text-sm mb-3"
          />
          <button type="submit" className="px-4 py-2.5 bg-[#2d4a3e] text-white text-sm font-semibold rounded-md">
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
        <ul className="space-y-3">
          {invites.map((invite) => (
            <li key={invite.id} className="bg-white border border-[#e5e3dc] rounded-xl p-4 text-sm">
              <p className="font-semibold">{invite.label || 'Untitled invite'}</p>
              <p className="text-[#5c665f] mt-1">
                {invite.status === 'unused' ? 'Unused' : invite.status === 'revoked' ? 'Revoked' : `Used by ${invite.used_by_email || 'a tester'}${invite.used_at ? ` on ${new Date(invite.used_at).toLocaleDateString()}` : ''}`}
              </p>
              {invite.status === 'unused' ? (
                <div className="flex gap-4 mt-2">
                  <button type="button" className="text-[#2d4a3e] underline" onClick={() => void copy(invite.link, invite.id)}>
                    {copied === invite.id ? 'Copied' : 'Copy'}
                  </button>
                  <button type="button" className="text-[#8a2a1f] underline" onClick={() => void revoke(invite.id)}>Revoke</button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
        <p className="mt-8 text-sm"><Link href="/master/compare-readers" className="text-[#2d4a3e] underline">Compare readers</Link></p>
      </div>
    </main>
  );
}
