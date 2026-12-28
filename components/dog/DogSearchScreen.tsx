'use client';

import { useMemo, useState } from 'react';
import { DOG_PRODUCTS, type DogProduct } from '@/lib/scan/dog/dogCatalog';
import { gradeDogProduct } from '@/lib/scan/dog/dogGrade';

const GRADE_COLOR: Record<string, string> = { Clean: '#2f7d4a', Usable: '#c4a035', 'Not clean': '#b42318', 'Not rated yet': '#6b756f' };

export default function DogSearchScreen({ weightLbs, onOpen }: { weightLbs: number | null; onOpen: (product: DogProduct) => void }) {
  const [query, setQuery] = useState('');
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DOG_PRODUCTS.filter((product) => !q || `${product.brand} ${product.name}`.toLowerCase().includes(q)).slice(0, 40);
  }, [query]);
  return (
    <div style={{ padding: '0.8rem', background: '#faf7f2', minHeight: '100%' }}>
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search dog medicines and supplements" style={{ width: '100%', boxSizing: 'border-box', borderRadius: 12, border: '1px solid #c9d6e0', padding: '0.75rem' }} />
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rows.map((product) => {
          const grade = gradeDogProduct(product, weightLbs);
          return (
            <button key={product.id} type="button" onClick={() => onOpen(product)} style={{ textAlign: 'left', background: '#fff', border: '1px solid #e4ddd2', borderRadius: 12, padding: '0.7rem' }}>
              <div style={{ fontSize: '0.75rem', color: '#6b756f' }}>{product.brand}</div>
              <div style={{ fontWeight: 700, color: '#1a2e27' }}>{product.name}</div>
              <div style={{ marginTop: 4, color: GRADE_COLOR[grade], fontWeight: 700, fontSize: '0.8rem' }}>{grade}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
