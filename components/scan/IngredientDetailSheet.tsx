'use client';

import { useEffect, useId, useRef } from 'react';
import { BottomSheetPortal, sheetFooterPad, useSheetFrame } from '@/components/app/BottomSheet';
import type { IngredientFlag } from '@/lib/ratingRecord';
import { ingredientWhy } from '@/lib/scan-preview/previewClient';
import {
  ingredientDetail,
  linkedWhyParts,
  unratedDogIngredientDetail,
  type ShopperGrade,
} from '@/lib/scan-preview/ingredientDetail';

const GOLD = '#c4a035';
const GOLD_TEXT = '#6d5614';
const INK = '#111111';
const CHARCOAL = '#1F2937';

function sheetTheme(grade: ShopperGrade): {
  background: string;
  chipBackground: string;
  chipBorder: string;
  closeBorder: string;
} {
  if (grade === 'Not clean') {
    return { background: '#FCECEA', chipBackground: '#FFFFFF', chipBorder: '#EBCBC5', closeBorder: '#EBCBC5' };
  }
  if (grade === 'Limited') {
    return { background: '#F2E5D2', chipBackground: '#FFFCF7', chipBorder: '#D8C2A2', closeBorder: '#D8C2A2' };
  }
  if (grade === 'Usable') {
    return { background: '#FCF6DA', chipBackground: '#FFFDF5', chipBorder: '#E6D7A0', closeBorder: '#E6D7A0' };
  }
  if (grade === 'Not rated yet') {
    return { background: '#EEF1F0', chipBackground: '#FFFFFF', chipBorder: '#D5DCDA', closeBorder: '#D5DCDA' };
  }
  return { background: '#EDF7F1', chipBackground: '#FFFFFF', chipBorder: '#C6E2D1', closeBorder: '#C6E2D1' };
}

export function gradePillStyle(grade: ShopperGrade): {
  background: string;
  color: string;
  border: string;
} {
  if (grade === 'Not clean') return { background: '#c0392b', color: '#ffffff', border: '1px solid #c0392b' };
  if (grade === 'Usable') return { background: GOLD, color: '#1a2e27', border: `1px solid ${GOLD}` };
  if (grade === 'Limited') return { background: '#ffffff', color: GOLD_TEXT, border: `1px solid ${GOLD}` };
  if (grade === 'Not rated yet') return { background: '#6b756f', color: '#ffffff', border: '1px solid #6b756f' };
  return { background: '#27ae60', color: '#ffffff', border: '1px solid #27ae60' };
}

export function GradePill({ grade }: { grade: ShopperGrade }) {
  const style = gradePillStyle(grade);
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      borderRadius: 999,
      padding: '0.18rem 0.5rem',
      fontSize: '0.68rem',
      fontWeight: 700,
      letterSpacing: '0.01em',
      lineHeight: 1.2,
      whiteSpace: 'nowrap',
      background: style.background,
      color: style.color,
      border: style.border,
    }}>
      {grade}
    </span>
  );
}

function LinkedText({ text }: { text: string }) {
  return (
    <>
      {linkedWhyParts(text).map((part, index) => (
        part.href ? (
          <a
            key={`${part.text}-${index}`}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: INK, fontWeight: 650, textDecoration: 'underline' }}
          >
            {part.text}
          </a>
        ) : <span key={`${part.text}-${index}`}>{part.text}</span>
      ))}
    </>
  );
}

export default function IngredientDetailSheet({
  ingredient,
  form,
  onClose,
  dogCard,
  dogMode = false,
}: {
  ingredient: IngredientFlag;
  form?: string;
  onClose: () => void;
  dogMode?: boolean;
  dogCard?: {
    name: string;
    role: string;
    grade: ShopperGrade;
    whatItIs: string;
    why: string;
    risks: string[];
    doseNote: string | null;
    opacityNote: string | null;
    flagNote: { text: string; sources: { label: string; url: string }[] } | null;
    sources: { label: string; url: string }[];
  } | null;
}) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const frame = useSheetFrame();
  const why = ingredientWhy(ingredient);
  const humanDetail = ingredientDetail(ingredient, form, why.body);
  const unratedDog = dogMode && (
    ingredient.source === 'Not rated yet'
    || !dogCard
    || dogCard.grade === 'Not rated yet'
  );
  const detail = unratedDog
    ? {
      ...unratedDogIngredientDetail(dogCard?.name || ingredient.name),
      whatItIs: dogCard?.whatItIs || unratedDogIngredientDetail(ingredient.name).whatItIs,
      whyBody: dogCard?.why || unratedDogIngredientDetail(ingredient.name).whyBody,
    }
    : dogCard ? {
      ...humanDetail,
      name: dogCard.name,
      role: dogCard.role,
      grade: dogCard.grade,
      whatItIs: dogCard.whatItIs,
      whyHeading: dogCard.grade === 'Not clean' ? 'WHY IT\'S NOT CLEAN' : dogCard.grade === 'Usable' ? 'WHY IT\'S USABLE' : 'WHY IT\'S CLEAN',
      whyBody: dogCard.why,
      risks: dogCard.risks,
      opacity: Boolean(dogCard.opacityNote),
      countsTowardStack: false,
      comparison: null,
      sources: dogCard.sources.map((source) => ({ chip: source.label, name: source.label, href: source.url })),
      labelDatabaseNote: null,
    } : humanDetail;
  const theme = sheetTheme(detail.grade);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = [...panelRef.current.querySelectorAll<HTMLElement>('button, a[href]')];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <BottomSheetPortal background="rgba(26, 46, 39, 0.46)" onBackdropClick={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="kyr-ingredient-sheet kyr-bottom-sheet"
        onClick={(event) => event.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 560,
          maxHeight: '92vh',
          overflow: 'auto',
          background: theme.background,
          borderRadius: '18px 18px 0 0',
          padding: `0.85rem 1rem ${sheetFooterPad(frame.tabClearance, frame.keyboardInset)}`,
          boxShadow: '0 -8px 28px rgba(26,46,39,0.18)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: INK,
              fontWeight: 650,
              fontSize: '0.82rem',
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            ‹ Back to product
          </button>
          <div style={{
            marginLeft: 'auto',
            fontSize: '0.68rem',
            fontWeight: 700,
            letterSpacing: '0.08em',
            color: CHARCOAL,
          }}>
            INGREDIENT DETAILS
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close ingredient details"
            data-sheet-submit=""
            onClick={onClose}
            style={{
              width: 32,
              height: 32,
              borderRadius: 999,
              border: `1px solid ${theme.closeBorder}`,
              background: '#FFFFFF',
              cursor: 'pointer',
              fontSize: '1.1rem',
              lineHeight: 1,
              color: INK,
            }}
          >
            ×
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <h2
            id={titleId}
            style={{
              margin: 0,
              flex: 1,
              fontFamily: 'var(--font-playfair), serif',
              fontSize: '1.45rem',
              lineHeight: 1.2,
              color: INK,
              fontWeight: 600,
            }}
          >
            {detail.name}
          </h2>
          <GradePill grade={detail.grade} />
        </div>
        <p style={{ margin: '0.35rem 0 0', color: CHARCOAL, fontSize: '0.84rem' }}>{detail.role}</p>

        <section style={{ marginTop: '1.05rem' }}>
          <h3 style={sectionLabel}>WHAT IT IS & WHY IT&apos;S HERE</h3>
          <p style={bodyText}>{detail.whatItIs}</p>
        </section>

        <section style={{ marginTop: '0.95rem' }}>
          <h3 style={sectionLabel}>{detail.whyHeading}</h3>
          <p style={bodyText}><LinkedText text={detail.whyBody} /></p>
          {detail.risks.length > 0 ? (
            <ul style={{ margin: '0.45rem 0 0', paddingLeft: '1.1rem', color: INK, fontSize: '0.84rem', lineHeight: 1.45, listStyleType: dogMode ? 'disc' : undefined }}>
              {detail.risks.map((risk) => <li key={risk}>{risk}</li>)}
            </ul>
          ) : null}
        </section>

        {dogCard?.doseNote ? (
          <section style={{ marginTop: '0.95rem' }}>
            <h3 style={sectionLabel}>DOSE NOTE</h3>
            <p style={bodyText}>{dogCard.doseNote}</p>
          </section>
        ) : null}

        {dogCard?.opacityNote ? (
          <section style={{ marginTop: '0.95rem' }}>
            <h3 style={sectionLabel}>LABEL NOTE</h3>
            <p style={bodyText}>{dogCard.opacityNote}</p>
          </section>
        ) : null}

        {dogCard?.flagNote?.text ? (
          <p style={{ ...bodyText, marginTop: '0.95rem' }}>
            {dogCard.flagNote.text}
            {dogCard.flagNote.sources.map((source) => (
              <span key={source.url}>
                {' '}
                <a href={source.url} target="_blank" rel="noopener noreferrer" style={{ color: INK, fontWeight: 650 }}>
                  {source.label}
                </a>
              </span>
            ))}
          </p>
        ) : null}

        {detail.opacity && !dogCard ? (
          <section style={{
            marginTop: '0.9rem',
            background: theme.chipBackground,
            borderLeft: `4px solid ${GOLD}`,
            borderRadius: 10,
            padding: '0.75rem 0.85rem',
          }}>
            <h3 style={{ ...sectionLabel, color: CHARCOAL }}>Exact ingredients not disclosed</h3>
            <p style={bodyText}>
              The panel does not name the exact formula. Under{' '}
              <a href={FDA_HREF} target="_blank" rel="noopener noreferrer" style={{ color: INK, fontWeight: 650 }}>
                FDA 21 CFR § 101.22
              </a>
              , a brand does not have to list the exact flavor formula or the incidental solvents and carriers, so a shopper cannot verify every component.
            </p>
          </section>
        ) : null}

        {detail.countsTowardStack ? (
          <div style={{
            marginTop: '0.8rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            border: `1px dashed ${GOLD}`,
            borderRadius: 999,
            padding: '0.28rem 0.65rem',
            background: theme.chipBackground,
            color: INK,
            fontSize: '0.74rem',
            fontWeight: 650,
          }}>
            <span aria-hidden="true">●</span>
            Counts toward KYR&apos;s 3+ Limited rule
          </div>
        ) : null}

        {detail.comparison ? (
          <section style={{
            marginTop: '0.95rem',
            border: `1px solid ${theme.chipBorder}`,
            borderRadius: 12,
            padding: '0.75rem 0.85rem',
            background: theme.chipBackground,
          }}>
            <h3 style={sectionLabel}>{detail.comparison.title}</h3>
            <ul style={{ margin: '0.45rem 0 0', padding: 0, listStyle: 'none' }}>
              {detail.comparison.rows.map((row) => (
                <li
                  key={row.print}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '0.35rem 0',
                    borderTop: `1px solid ${theme.chipBorder}`,
                    fontSize: '0.82rem',
                    color: INK,
                    fontWeight: row.current ? 700 : 500,
                  }}
                >
                  <span>{row.print}{row.current ? ' (this label)' : ''}</span>
                  <span>{row.grade}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {detail.sources.length > 0 ? (
          <section style={{ marginTop: '0.95rem' }}>
            <h3 style={sectionLabel}>INDEPENDENT SOURCES</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
              {detail.sources.map((source) => (
                <a
                  key={source.href}
                  href={source.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    border: `1px solid ${theme.chipBorder}`,
                    borderRadius: 999,
                    padding: '0.32rem 0.65rem',
                    color: INK,
                    fontSize: '0.74rem',
                    fontWeight: 650,
                    textDecoration: 'none',
                    background: theme.chipBackground,
                  }}
                >
                  {source.chip} ↗
                </a>
              ))}
            </div>
          </section>
        ) : null}

        {detail.labelDatabaseNote ? (
          <p style={{ margin: '0.9rem 0 0', color: CHARCOAL, fontSize: '0.72rem', lineHeight: 1.4 }}>
            {detail.labelDatabaseNote}
          </p>
        ) : null}
      </div>
      <style>{`
        @media (min-width: 768px) {
          .kyr-ingredient-sheet {
            border-radius: 18px !important;
            margin: auto 0 8vh;
          }
        }
      `}</style>
    </BottomSheetPortal>
  );
}

const FDA_HREF = 'https://www.ecfr.gov/current/title-21/chapter-I/subchapter-B/part-101/subpart-B/section-101.22';

const sectionLabel = {
  margin: 0,
  fontSize: '0.68rem',
  fontWeight: 750,
  letterSpacing: '0.06em',
  color: CHARCOAL,
} as const;

const bodyText = {
  margin: '0.4rem 0 0',
  fontSize: '0.88rem',
  lineHeight: 1.5,
  color: INK,
} as const;
