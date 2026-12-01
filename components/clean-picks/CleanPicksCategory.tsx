'use client';

import Link from 'next/link';
import PickCard from '@/components/clean-picks/PickCard';
import BrandLoadingScreen from '@/components/BrandLoadingScreen';
import { useCleanPicks } from '@/lib/clean-picks/useCleanPicks';

type Props = {
  title: string;
  category: string;
  detail: string;
};

export default function CleanPicksCategory({ title, category, detail }: Props) {
  const { status, error, rows } = useCleanPicks();
  const picks = rows
    .filter((row) => row.category === category)
    .sort((a, b) => a.rank - b.rank);

  if (status === 'loading') {
    return (
      <main style={{ backgroundColor: '#faf7f2', minHeight: '100vh' }}>
        <BrandLoadingScreen />
      </main>
    );
  }

  return (
    <main style={{
      maxWidth: '900px',
      margin: '0 auto',
      padding: '2rem 1.5rem 6rem',
      fontFamily: 'var(--font-inter), sans-serif',
      backgroundColor: '#faf7f2',
      minHeight: '100vh',
    }}>
      <Link
        href="/clean-picks"
        style={{
          color: '#4a6741',
          fontSize: '0.9rem',
          textDecoration: 'none',
          fontWeight: 600,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.3rem',
          marginBottom: '1.5rem',
        }}
      >
        ← Back to all categories
      </Link>

      <div style={{ marginBottom: '1.5rem' }}>
        <h1 style={{
          fontFamily: 'var(--font-playfair), Georgia, serif',
          fontSize: '1.8rem',
          fontWeight: 700,
          color: '#2d4a3e',
          margin: '0 0 0.3rem',
        }}>
          {title}
        </h1>
        <p style={{
          fontSize: '0.95rem',
          color: '#5a7a6e',
          margin: 0,
        }}>
          {status === 'ready' ? `${picks.length} ${detail}` : detail}
        </p>
      </div>

      {status === 'error' && (
        <div style={{ fontSize: '0.92rem', color: '#3a433e', lineHeight: 1.5 }}>
          {error ?? 'Clean Picks are unavailable.'}
        </div>
      )}
      {status === 'ready' && picks.length === 0 && (
        <div style={{ fontSize: '0.92rem', color: '#3a433e', lineHeight: 1.5 }}>
          No picks in this category yet.
        </div>
      )}
      {status === 'ready' && picks.map((pick) => (
        <PickCard key={pick.id} pick={pick} />
      ))}
    </main>
  );
}
