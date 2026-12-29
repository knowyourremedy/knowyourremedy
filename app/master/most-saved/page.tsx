'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AppShell } from '@/components/app/AppChrome';
import { supabase } from '@/lib/supabase';
import type { MostSavedBrand, MostSavedCategory, MostSavedProduct, MostSavedSegment } from '@/lib/master/mostSaved';

const SEGMENTS: { id: MostSavedSegment; label: string }[] = [
  { id: 'everyone', label: 'Everyone' },
  { id: 'adults', label: 'Adults' },
  { id: 'kids', label: 'Kids' },
  { id: 'dogs', label: 'Dogs' },
];
const CATEGORIES: { id: MostSavedCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'vitamins', label: 'Vitamins' },
  { id: 'allergy', label: 'Allergy' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'more', label: 'More' },
];

function gradeTone(grade: string) {
  if (grade === 'Clean') return { background: '#27ae60', color: '#fff' };
  if (grade === 'Usable') return { background: '#c4a035', color: '#000' };
  if (grade === 'Not clean') return { background: '#c0392b', color: '#fff' };
  return { background: '#e5dfd4', color: '#1a2e27' };
}

function Change({ value }: { value: number | null }) {
  if (value == null || value === 0) return null;
  const up = value > 0;
  return <span style={{ color: up ? '#1f7a3a' : '#b42318', fontWeight: 750, fontSize: 12 }}>{up ? `↑+${value}` : `↓−${Math.abs(value)}`}</span>;
}

export default function MostSavedPage() {
  const [gate, setGate] = useState<'checking' | 'denied' | 'ready'>('checking');
  const [tab, setTab] = useState<'products' | 'brands'>('products');
  const [segment, setSegment] = useState<MostSavedSegment>('everyone');
  const [category, setCategory] = useState<MostSavedCategory>('all');
  const [products, setProducts] = useState<MostSavedProduct[]>([]);
  const [brands, setBrands] = useState<MostSavedBrand[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) {
        if (!cancelled) setGate('denied');
        return;
      }
      const response = await fetch(`/api/master/most-saved?segment=${segment}&category=${category}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await response.json().catch(() => ({})) as { products?: MostSavedProduct[]; brands?: MostSavedBrand[]; error?: string };
      if (cancelled) return;
      if (response.status === 401 || response.status === 403) {
        setGate('denied');
        return;
      }
      if (!response.ok) {
        setError(body.error || 'Most saved is not ready yet.');
        setGate('ready');
        return;
      }
      setProducts(body.products ?? []);
      setBrands(body.brands ?? []);
      setError('');
      setGate('ready');
    })();
    return () => { cancelled = true; };
  }, [segment, category]);

  if (gate === 'checking') return <AppShell active="master" initialMaster><p className="p-4">Checking Master access…</p></AppShell>;
  if (gate === 'denied') return <AppShell active="master"><p className="p-4">Master sign-in required.</p></AppShell>;

  return (
    <AppShell active="master" initialMaster>
      <div className="min-h-full bg-[#f1ece2] px-4 pt-4 pb-8 text-[#1a2e27]">
        <Link href="/master" className="text-sm font-semibold text-[#2d4a3e]">‹ Back to Master</Link>
        <p className="mt-3 inline-flex rounded-full bg-[#2d4a3e] px-3 py-1 text-xs font-bold text-white">Master</p>
        <h1 className="mt-2 font-serif text-3xl">Most saved</h1>
        <div className="mt-3 flex gap-4 border-b border-[#dad2c3]">
          {(['products', 'brands'] as const).map((item) => (
            <button key={item} type="button" onClick={() => setTab(item)} className={`pb-2 text-sm font-semibold ${tab === item ? 'border-b-2 border-[#2d4a3e] text-[#2d4a3e]' : 'text-[#5c665f]'}`}>
              {item === 'products' ? 'Products' : 'Top brands'}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-[#5c665f]">{tab === 'products' ? "Anonymous totals from shoppers' Cabinets." : 'Choose which brands to contact for featured Deal$.'}</p>
        <div className="mt-3 flex rounded-full bg-white p-1 border border-[#dad2c3]">
          {SEGMENTS.map((item) => (
            <button key={item.id} type="button" onClick={() => setSegment(item.id)} className={`flex-1 rounded-full py-1.5 text-xs font-bold ${segment === item.id ? 'bg-[#2d4a3e] text-white' : 'text-[#3a3a3a]'}`}>{item.label}</button>
          ))}
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {CATEGORIES.map((item) => (
            <button key={item.id} type="button" onClick={() => setCategory(item.id)} className={`rounded-full px-3 py-1 text-xs font-semibold ${category === item.id ? 'bg-[#2d4a3e] text-white' : 'bg-white border border-[#dad2c3]'}`}>{item.label}</button>
          ))}
        </div>
        <p className="mt-3 rounded-xl bg-[#e7f4ee] px-3 py-2 text-xs font-semibold text-[#2d4a3e]">Private to Master. Not exported or shared. Views are logged.</p>
        {error ? <p className="mt-3 text-sm text-[#8a2a1f]">{error}</p> : null}
        <div className="mt-3 space-y-2">
          {tab === 'products' ? products.map((product, index) => (
            <article key={product.id} className="rounded-xl border border-[#dad2c3] bg-white p-3">
              <div className="flex items-start gap-3">
                <span className="w-5 text-sm font-bold text-[#5c665f]">{index + 1}</span>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#e7efe9] text-sm font-bold text-[#2d4a3e]">{product.brand.trim().charAt(0).toUpperCase() || '?'}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">{product.name}</p>
                    <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold" style={gradeTone(product.grade)}>{product.grade}</span>
                  </div>
                  <p className="text-xs text-[#5c665f]">{product.brand}</p>
                  <p className="mt-1 text-sm">Saved in <strong>{product.households}</strong> households <Change value={product.change} /></p>
                </div>
              </div>
            </article>
          )) : brands.map((brand, index) => (
            <article key={brand.brand} className="rounded-xl border border-[#dad2c3] bg-white p-3">
              <div className="flex items-start gap-3">
                <span className="w-5 text-sm font-bold text-[#5c665f]">{index + 1}</span>
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#e7efe9] text-sm font-bold text-[#2d4a3e]">{brand.brand.trim().charAt(0).toUpperCase() || '?'}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{brand.brand}</p>
                  <p className="text-sm">Saved in <strong>{brand.households}</strong> households <Change value={brand.change} /></p>
                  <p className="mt-1 flex flex-wrap gap-1 text-[11px] font-bold">
                    {brand.clean > 0 ? <span className="rounded-full bg-[#27ae60] px-2 py-0.5 text-white">{brand.clean} Clean</span> : null}
                    {brand.usable > 0 ? <span className="rounded-full bg-[#c4a035] px-2 py-0.5 text-black">{brand.usable} Usable</span> : null}
                    {brand.notClean > 0 ? <span className="rounded-full bg-[#c0392b] px-2 py-0.5 text-white">{brand.notClean} Not clean</span> : null}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-4 text-xs leading-relaxed text-[#5c665f]">
          Products saved by fewer than 10 households aren&apos;t shown. A household counts once, even with several Cabinets.
          {tab === 'brands' ? ' Sponsored or affiliate Deal$ are labeled and never change a grade.' : ''}
        </p>
      </div>
    </AppShell>
  );
}
