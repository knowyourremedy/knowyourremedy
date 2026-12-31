'use client';

import { useFamilyProfiles } from '@/components/account/FamilyProfileControls';
import {
  cabinetLabelLine,
  childAgeGuard,
  formatChildAge,
  formatLabelAge,
  labelSaysHeadline,
  openProfileSwitcher,
  type ChildAgeGuard,
  type LabelAgeLimit,
} from '@/lib/account/childAge';

export function useChildAgeGuard(): ChildAgeGuard | null {
  const family = useFamilyProfiles();
  const active = family.profiles.find((profile) => profile.id === family.activeId) ?? null;
  return childAgeGuard(active);
}

const RED = '#C62828';

function WarningIcon({ color = '#fff' }: { color?: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path d="M12 3.4 21.2 20H2.8L12 3.4Z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M12 9.2v5.2" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="12" cy="16.8" r="0.9" fill={color} />
    </svg>
  );
}

export function ChildAgeAlert({ guard, limit }: { guard: ChildAgeGuard; limit: LabelAgeLimit | number | null | undefined }) {
  return (
    <div
      role="alert"
      style={{
        width: '100%',
        boxSizing: 'border-box',
        background: RED,
        color: '#fff',
        padding: '0.75rem 0.9rem',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <WarningIcon />
        <div style={{ minWidth: 0 }}>
          <p style={{ margin: 0, fontWeight: 750, fontSize: '0.95rem', lineHeight: 1.3 }}>{labelSaysHeadline(guard, limit)}</p>
          <p style={{ margin: '4px 0 0', fontSize: '0.8rem', lineHeight: 1.35 }}>Scanning for an adult? Switch profiles before saving.</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => openProfileSwitcher('name')}
        style={{
          alignSelf: 'flex-start',
          background: '#fff',
          color: RED,
          border: 0,
          borderRadius: 999,
          padding: '0.4rem 0.8rem',
          fontWeight: 750,
          fontSize: '0.78rem',
          fontFamily: 'inherit',
          cursor: 'pointer',
        }}
      >
        Switch profile
      </button>
    </div>
  );
}

export function ChildAgeUnknownNote({ name }: { name: string }) {
  return (
    <div
      role="status"
      style={{
        width: '100%',
        boxSizing: 'border-box',
        background: '#fff6e4',
        color: '#6a4b12',
        borderBottom: '1px solid #efd7a4',
        padding: '0.7rem 0.9rem',
      }}
    >
      <p style={{ margin: 0, fontWeight: 750, fontSize: '0.9rem' }}>We couldn&apos;t find an age on this label</p>
      <p style={{ margin: '4px 0 0', fontSize: '0.8rem', lineHeight: 1.4 }}>
        Double-check the box for age directions, and ask {name}&apos;s pediatrician if you&apos;re not sure.
      </p>
    </div>
  );
}

export function ChildAgePill({
  limit,
  cabinet = false,
}: {
  limit: LabelAgeLimit | number | null | undefined;
  cabinet?: boolean;
  age?: number;
  name?: string;
}) {
  const text = cabinet ? cabinetLabelLine(limit) : (formatLabelAge(limit) || 'Age label');
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        background: RED,
        color: '#fff',
        borderRadius: 999,
        padding: '3px 8px',
        fontSize: '0.66rem',
        fontWeight: 750,
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
      }}
    >
      <WarningIcon />
      {text}
    </span>
  );
}

export function SaveAgePill({ name }: { name: string }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        background: RED,
        color: '#fff',
        borderRadius: 999,
        padding: '3px 8px',
        fontSize: '0.66rem',
        fontWeight: 750,
        whiteSpace: 'nowrap',
      }}
    >
      <WarningIcon />
      Not for {name}&apos;s age
    </span>
  );
}

export default function ChildStrip({ name, age, guard }: { name: string; age: number | null; guard?: ChildAgeGuard | null }) {
  const monthAge = guard?.monthSet ? formatChildAge(guard) : null;
  const label = monthAge
    ? `${name}'s profile · ${monthAge}`
    : age == null
      ? `${name}'s profile`
      : `${name}'s profile · age ${age}`;
  return (
    <div style={{ height: 34, display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px 0 14px', background: '#f8efe4', borderBottom: '1px solid #e4d3bf', color: '#5c4632' }}>
      <span style={{ flex: 1, fontSize: 13, fontWeight: 700 }}>
        {label}
      </span>
      <span style={{ background: '#fff', border: '1px solid #e4d3bf', color: '#8a5a2b', borderRadius: 999, padding: '3px 9px', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>Child profile</span>
    </div>
  );
}
