'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

type Count = { name: string; count: number };
type Trends = {
  missing?: boolean;
  scans: number;
  searches: number;
  alternatives: number;
  dealClicks: number;
  products: Count[];
  brands: Count[];
  categories: Count[];
  actives: Count[];
};

const EMPTY: Trends = {
  scans: 0,
  searches: 0,
  alternatives: 0,
  dealClicks: 0,
  products: [],
  brands: [],
  categories: [],
  actives: [],
};

export default function MasterTrendsPanel({ species = 'human' }: { species?: 'human' | 'dog' }) {
  const [trends, setTrends] = useState<Trends>(EMPTY);
  const [error, setError] = useState('');

  useEffect(() => {
    void (async () => {
      const { data } = await supabase.auth.getSession();
      const access = data.session?.access_token;
      if (!access) return;
      const response = await fetch(`/api/master/trends?species=${species}`, { headers: { Authorization: `Bearer ${access}` } });
      const body = await response.json().catch(() => ({})) as Trends & { error?: string };
      if (!response.ok && !body.products) {
        setError(body.error || 'Trends are not ready yet.');
        return;
      }
      setTrends({ ...EMPTY, ...body });
    })();
  }, [species]);

  return (
    <section>
      <h2 className="font-serif text-2xl mb-2">Trends</h2>
      <p className="text-sm text-[#5c665f] mb-4">Anonymous counts. No names and no accounts.</p>
      {trends.missing ? <p className="text-sm text-[#5c665f] mb-4">The trends table is not on the database yet.</p> : null}
      {error ? <p className="text-sm text-[#8a2a1f] mb-4">{error}</p> : null}
      <p className="text-sm mb-4">
        {trends.scans} scans · {trends.searches} searches · {trends.alternatives} clean alternative clicks · {trends.dealClicks} deal clicks
      </p>
      <div className="grid gap-4">
        <List title="Most-scanned products" rows={trends.products} />
        <List title="Brands" rows={trends.brands} />
        <List title="Categories" rows={trends.categories} />
        <List title="Active ingredients" rows={trends.actives} />
      </div>
    </section>
  );
}

function List({ title, rows }: { title: string; rows: Count[] }) {
  return (
    <div className="bg-white border border-[#dad2c3] rounded-xl p-4">
      <h3 className="font-semibold mb-2">{title}</h3>
      {rows.length === 0 ? <p className="text-sm text-[#5c665f]">Nothing counted yet.</p> : (
        <ul className="space-y-1 text-sm">
          {rows.map((row) => (
            <li key={row.name} className="flex justify-between gap-3">
              <span className="break-all">{row.name}</span>
              <span className="font-semibold">{row.count}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
