'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { DOG_GRADE_SOURCES, HUMAN_GRADE_SOURCES } from '@/lib/grades/gradeSources';

const OPEN_EVENT = 'kyr-open-grade-meanings';

export function openGradeMeanings(detail: { dog?: boolean; dogName?: string } = {}) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail }));
}

export default function GradeMeanings() {
  const [open, setOpen] = useState(false);
  const [dog, setDog] = useState(false);
  const [dogName, setDogName] = useState('');
  const [sourcesOpen, setSourcesOpen] = useState(false);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ dog?: boolean; dogName?: string }>).detail ?? {};
      setDog(Boolean(detail.dog));
      setDogName(detail.dogName ?? '');
      setSourcesOpen(false);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  if (!open || typeof document === 'undefined') return null;

  const groups = dog ? DOG_GRADE_SOURCES : HUMAN_GRADE_SOURCES;
  const bad = dog
    ? "At least one ingredient our sources flag as a real concern, or three or more so-so ingredients adding up, or an amount that's too high for your dog's weight. There's likely a cleaner option."
    : "At least one ingredient our sources flag as a real concern, or three or more so-so ingredients adding up. There's likely a cleaner option.";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="grade-meanings-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1700,
        background: '#faf7f2',
        display: 'flex',
        justifyContent: 'center',
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        boxSizing: 'border-box',
      }}
    >
      <div style={{ width: 'min(430px, 100%)', height: '100%', display: 'flex', flexDirection: 'column', background: '#faf7f2' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px 0' }}>
          <button
            type="button"
            onClick={() => setOpen(false)}
            style={{ border: 0, background: 'transparent', color: '#2d4a3e', fontWeight: 700, fontSize: 14, padding: '6px 0', fontFamily: 'inherit' }}
          >
            Back
          </button>
        </div>
        {dog ? (
          <div style={{ margin: '4px 16px 0', background: '#e6edf2', color: '#2b4254', borderRadius: 999, padding: '6px 12px', fontSize: 13, fontWeight: 700 }}>
            {dogName ? `Grading for ${dogName}` : 'Dog profile'}
          </div>
        ) : null}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '10px 16px 16px' }}>
          <h1 id="grade-meanings-title" style={{ margin: 0, fontFamily: 'var(--font-playfair), Georgia, serif', fontSize: 24, lineHeight: 1.1, color: '#1a2e27' }}>
            What the grades mean
          </h1>
          <p style={{ margin: '5px 0 8px', color: '#4d5852', fontSize: 13, lineHeight: 1.35 }}>
            Here&apos;s what each grade means. Grades are about what&apos;s in the product, not medical advice.
          </p>
          <GradeCard tone="clean" label="Clean" body="Every ingredient in this product checks out. Our trusted sources found nothing to worry about." />
          <section style={cardStyle('usable')}>
            <span style={badgeStyle('usable')}>Usable</span>
            <p style={bodyStyle}>Mostly clean, but not perfect. Usually that&apos;s because of one of these:</p>
            <ul style={{ margin: '4px 0 0', paddingLeft: 16, listStyle: 'disc' }}>
              <li style={itemStyle}>A vague ingredient, like “natural flavors,” where the label doesn&apos;t say what&apos;s really in it.</li>
              <li style={itemStyle}>An ingredient that&apos;s fine in small amounts, but not one we&apos;d call clean.</li>
              {dog ? <li style={itemStyle}>An amount that&apos;s on the high side for your dog&apos;s weight.</li> : null}
            </ul>
            <p style={{ ...bodyStyle, marginTop: 4 }}>Usable doesn&apos;t mean bad. It just isn&apos;t a perfect score.</p>
          </section>
          <GradeCard tone="bad" label="Not clean" body={bad} />
          <GradeCard tone="none" label="Not rated yet" body="We don't have the full label yet, so we won't guess." />
          <section style={{ ...cardStyle('sources'), padding: 0 }}>
            <button
              type="button"
              aria-expanded={sourcesOpen}
              onClick={() => setSourcesOpen((value) => !value)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                border: 0,
                background: 'transparent',
                padding: '11px 12px 11px 14px',
                color: '#2d4a3e',
                fontFamily: 'inherit',
                fontSize: 14,
                fontWeight: 750,
                cursor: 'pointer',
              }}
            >
              Our trusted sources
              <span aria-hidden="true" style={{ fontSize: 16, lineHeight: 1 }}>{sourcesOpen ? '⌃' : '⌄'}</span>
            </button>
            {sourcesOpen ? (
              <div style={{ padding: '0 12px 10px 14px' }}>
                {groups.map((group) => (
                  <div key={group.title}>
                    <h2 style={{ margin: '8px 0 2px', color: '#2d4a3e', fontSize: 12, fontWeight: 750 }}>{group.title}</h2>
                    {group.sources.map((source) => (
                      <a
                        key={source.name}
                        href={source.url}
                        target="_blank"
                        rel="noreferrer"
                        style={{ display: 'block', padding: '5px 0', borderTop: '1px solid #ebe4d8', textDecoration: 'none' }}
                      >
                        <b style={{ display: 'block', color: '#2d4a3e', fontSize: 12.5 }}>{source.name}</b>
                        <span style={{ display: 'block', color: '#3d4742', fontSize: 11.5, lineHeight: 1.3, marginTop: 1 }}>{source.note}</span>
                      </a>
                    ))}
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function GradeCard({ tone, label, body }: { tone: 'clean' | 'bad' | 'none'; label: string; body: string }) {
  return (
    <section style={cardStyle(tone)}>
      <span style={badgeStyle(tone)}>{label}</span>
      <p style={bodyStyle}>{body}</p>
    </section>
  );
}

function cardStyle(tone: 'clean' | 'usable' | 'bad' | 'none' | 'sources') {
  const background = tone === 'clean' ? '#f4faf6' : tone === 'usable' ? '#fbf7ee' : tone === 'bad' ? '#fbf5f4' : tone === 'none' ? '#f6f7f6' : '#f7f5f1';
  const bar = tone === 'clean' ? '#27ae60' : tone === 'usable' ? '#c4a035' : tone === 'bad' ? '#c0392b' : tone === 'none' ? '#6b756f' : '#2d4a3e';
  return {
    position: 'relative' as const,
    background,
    border: '1px solid #e7e0d4',
    borderLeft: `4px solid ${bar}`,
    borderRadius: 14,
    padding: '8px 11px 8px 12px',
    margin: '0 0 6px',
  };
}

function badgeStyle(tone: 'clean' | 'usable' | 'bad' | 'none') {
  const look = tone === 'clean'
    ? { background: '#e5f6ec', color: '#1d7a43' }
    : tone === 'usable'
      ? { background: '#f7edd6', color: '#6d5414' }
      : tone === 'bad'
        ? { background: '#fdf3f2', color: '#8f2a24' }
        : { background: '#eceae6', color: '#4d5852' };
  return {
    display: 'inline-flex',
    borderRadius: 999,
    padding: '2px 8px',
    fontSize: 11.5,
    fontWeight: 750,
    ...look,
  };
}

const bodyStyle = { margin: '4px 0 0', color: '#24302b', fontSize: 12.5, lineHeight: 1.34 };
const itemStyle = { margin: '0 0 2px', color: '#24302b', fontSize: 12.5, lineHeight: 1.32, display: 'list-item' };
