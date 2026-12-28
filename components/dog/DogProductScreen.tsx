'use client';

import { useState } from 'react';
import { dogIngredientById, type DogIngredient, type DogProduct } from '@/lib/scan/dog/dogCatalog';
import { gradeDogProduct } from '@/lib/scan/dog/dogGrade';

const GRADE_COLOR: Record<string, string> = { Clean: '#2f7d4a', Usable: '#c4a035', 'Not clean': '#b42318', 'Not rated yet': '#6b756f' };

export default function DogProductScreen({ product, weightLbs, onBack }: { product: DogProduct; weightLbs: number | null; onBack: () => void }) {
  const [open, setOpen] = useState<DogIngredient | null>(null);
  const grade = gradeDogProduct(product, weightLbs);
  if (open) return <DogIngredientSheet ingredient={open} onBack={() => setOpen(null)} />;
  return (
    <div style={{ background: '#faf7f2', minHeight: '100%', paddingBottom: 24 }}>
      <div style={{ background: GRADE_COLOR[grade] ?? '#46627a', color: '#fff', padding: '0.8rem 1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
        <button type="button" onClick={onBack} style={{ background: 'transparent', border: 0, color: '#fff', fontSize: '1.2rem' }}>‹</button>
        <strong style={{ flex: 1, textAlign: 'center' }}>{grade}</strong>
      </div>
      <div style={{ margin: 12, background: '#fff', borderRadius: 14, padding: 12, display: 'flex', gap: 10 }}>
        <div style={{ width: 64, height: 64, borderRadius: 10, background: '#e6edf2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#46627a', fontWeight: 800 }}>Dog</div>
        <div>
          <div style={{ fontSize: '0.75rem', color: '#6b756f' }}>{product.brand}</div>
          <div style={{ fontWeight: 750 }}>{product.name}</div>
          <div style={{ fontSize: '0.8rem', color: '#6b756f' }}>{product.sizeOrCount}</div>
        </div>
      </div>
      <div style={{ margin: '0 12px', background: '#fff', borderRadius: 14, padding: 12 }}>
        <div style={{ fontWeight: 800, letterSpacing: '0.04em', fontSize: '0.78rem' }}>INGREDIENTS</div>
        {product.ingredients.map((row) => {
          const ingredient = dogIngredientById(row.id);
          const label = ingredient?.grade ?? 'Not rated yet';
          return (
            <button key={row.id} type="button" onClick={() => ingredient && setOpen(ingredient)} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', gap: 8, background: 'transparent', border: 0, borderTop: '1px solid #f0ebe3', padding: '0.7rem 0', textAlign: 'left' }}>
              <span>
                <span style={{ display: 'block', fontWeight: 700 }}>{ingredient?.displayName ?? row.canonicalName}</span>
                {ingredient?.marker ? <span style={{ display: 'block', fontSize: '0.75rem', color: '#6b756f' }}>{ingredient.marker}</span> : null}
              </span>
              <span style={{ color: GRADE_COLOR[label], fontWeight: 700, fontSize: '0.78rem' }}>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DogIngredientSheet({ ingredient, onBack }: { ingredient: DogIngredient; onBack: () => void }) {
  const tint = ingredient.grade === 'Not clean' ? '#fdecea' : ingredient.grade === 'Usable' ? '#fbf6e8' : '#eef6f0';
  return (
    <div style={{ background: tint, minHeight: '100%', padding: '1rem', color: '#1a1a1a' }}>
      <button type="button" onClick={onBack} style={{ background: 'transparent', border: 0, color: '#46627a', fontWeight: 700 }}>‹ Back to product</button>
      <h1 style={{ marginBottom: 4 }}>{ingredient.displayName}</h1>
      <div style={{ color: '#5c675f' }}>{ingredient.card.role}</div>
      <h2 style={{ fontSize: '0.78rem', letterSpacing: '0.04em' }}>WHAT IT IS &amp; WHY IT&apos;S HERE</h2>
      <p>{ingredient.card.whatItIs}</p>
      <h2 style={{ fontSize: '0.78rem', letterSpacing: '0.04em' }}>POTENTIAL ASSOCIATED RISKS</h2>
      {ingredient.card.risks.map((risk) => <p key={risk}>{risk}</p>)}
      <p>{ingredient.card.why}</p>
      {ingredient.card.flagNote ? <p>{ingredient.card.flagNote}</p> : null}
      {ingredient.marker ? <p>{ingredient.marker}</p> : null}
      <h2 style={{ fontSize: '0.78rem', letterSpacing: '0.04em' }}>INDEPENDENT SOURCES</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {ingredient.card.sources.map((source) => (
          <a key={source.url} href={source.url} target="_blank" rel="noreferrer" style={{ border: '1px solid #e4cfc8', borderRadius: 999, padding: '4px 8px', color: '#1a2e27', textDecoration: 'none', fontSize: '0.78rem' }}>{source.label}</a>
        ))}
      </div>
    </div>
  );
}
