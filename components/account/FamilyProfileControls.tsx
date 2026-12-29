'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { chooseFamilyProfile, getFamilyServerSnapshot, getFamilySnapshot, refreshFamily, saveSelfProfileName, subscribeFamily, type FamilyProfile } from '@/lib/account/familyStore';
import { PROFILE_SWITCHER_EVENT } from '@/lib/account/childAge';
import { profileSubtitle } from '@/lib/account/familyCabinet';
import { HEADER_COMPACT_NAME_PX, normalizeProfileName, PROFILE_MENU_MAX_HEIGHT, PROFILE_MENU_WIDTH } from '@/lib/account/profileName';
import { readSession } from '@/lib/account/readSession';
import { supabase } from '@/lib/supabase';

const GREEN = '#2d4a3e';
const STONE = '#f1ece2';

function monogram(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?';
}

function ProfileMark({ name, size = 44 }: { name: string; size?: number }) {
  return (
    <span style={{
      width: size,
      height: size,
      borderRadius: '50%',
      background: '#e7efe9',
      color: GREEN,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontWeight: 700,
      fontSize: size < 36 ? '0.85rem' : '1.05rem',
      flexShrink: 0,
    }}>
      {monogram(name)}
    </span>
  );
}

export function useFamilyProfiles() {
  const state = useSyncExternalStore(subscribeFamily, getFamilySnapshot, getFamilyServerSnapshot);
  useEffect(() => {
    let cancelled = false;
    const boot = (userId: string | null) => {
      if (!cancelled) void refreshFamily(userId);
    };
    const bootSession = (attempt: number) => {
      void readSession().then((result) => {
        if (cancelled) return;
        if (result.timedOut || result.error) {
          if (attempt < 6) window.setTimeout(() => bootSession(attempt + 1), 400 * 2 ** attempt);
          return;
        }
        boot(result.data.session?.user.id ?? null);
      });
    };
    bootSession(0);
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      boot(session?.user.id ?? null);
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);
  return state;
}

const addPersonLink = {
  display: 'block',
  padding: '8px',
  color: GREEN,
  fontSize: '16px',
  fontWeight: 700,
  textDecoration: 'none',
} as const;

function useCompactHeaderName() {
  const query = `(max-width: ${HEADER_COMPACT_NAME_PX}px)`;
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => true,
  );
}

export function FamilyProfileMenu() {
  const { ready, userId, profiles, activeId } = useFamilyProfiles();
  const compact = useCompactHeaderName();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const openSwitcher = () => setOpen(true);
    window.addEventListener(PROFILE_SWITCHER_EVENT, openSwitcher);
    return () => window.removeEventListener(PROFILE_SWITCHER_EVENT, openSwitcher);
  }, []);
  const active = profiles.find((profile) => profile.id === activeId);
  if (!ready || !userId) return null;
  const label = active?.name ?? 'You';
  return (
    <div style={{ minWidth: 0, maxWidth: compact ? 44 : 'calc(100% - 48px)', flex: '0 1 auto', overflow: 'hidden' }}>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-label={active ? `Active profile ${active.name}` : 'Profile menu'}
        onClick={() => setOpen((value) => !value)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          boxSizing: 'border-box',
          minWidth: 44,
          minHeight: 44,
          maxWidth: '100%',
          width: compact ? 44 : '100%',
          height: compact ? 44 : undefined,
          overflow: 'hidden',
          background: '#fff',
          border: '1px solid #dad2c3',
          borderRadius: 999,
          padding: compact ? 0 : '0 10px',
          color: GREEN,
          fontWeight: 700,
          fontSize: compact ? '0.95rem' : '0.78rem',
          cursor: 'pointer',
          fontFamily: 'inherit',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0, maxWidth: compact ? '1.1em' : '11rem' }}>
          {compact ? monogram(label) : label}
        </span>
        <span aria-hidden="true" style={{ flexShrink: 0, fontSize: compact ? '0.7rem' : '0.85rem', lineHeight: 1 }}>▾</span>
      </button>
      {open ? (
        <ProfileMenuPortal anchorRef={buttonRef} onClose={() => setOpen(false)}>
          {profiles.map((profile) => (
            <button
              key={profile.id}
              type="button"
              onClick={() => {
                chooseFamilyProfile(profile.id);
                setOpen(false);
              }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                textAlign: 'left',
                background: profile.id === activeId ? '#f3f7f4' : 'transparent',
                border: 'none',
                borderRadius: 10,
                padding: '8px',
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              <ProfileMark name={profile.name} size={32} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 700, color: '#1a2e27', fontSize: '0.86rem' }}>{profile.name}</span>
                <ProfileHint profile={profile} />
              </span>
              {profile.id === activeId ? <span aria-hidden="true" style={{ color: GREEN, fontWeight: 700 }}>✓</span> : null}
            </button>
          ))}
          {profiles.length === 0 ? (
            <SetYourNameForm userId={userId} onSaved={() => setOpen(false)} />
          ) : null}
          <a href="/account#add-person" style={addPersonLink}>+ Add person</a>
          <a href="/account#family" style={{ ...addPersonLink, fontWeight: 650 }}>
            {profiles.length === 0 ? 'Set your name on Account' : 'Manage profiles'}
          </a>
        </ProfileMenuPortal>
      ) : null}
    </div>
  );
}

function ProfileMenuPortal({
  anchorRef,
  onClose,
  children,
}: {
  anchorRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ top: number; right: number } | null>(null);
  useEffect(() => {
    const place = () => {
      const node = anchorRef.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      setBox({ top: rect.bottom + 6, right: Math.max(12, window.innerWidth - rect.right) });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [anchorRef]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (anchorRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      onClose();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [anchorRef, onClose]);
  if (!box || typeof document === 'undefined') return null;
  return createPortal(
    <div
      ref={panelRef}
      style={{
        position: 'fixed',
        top: box.top,
        right: box.right,
        width: PROFILE_MENU_WIDTH,
        maxHeight: PROFILE_MENU_MAX_HEIGHT,
        overflowY: 'auto',
        background: '#fff',
        border: '1px solid #dad2c3',
        borderRadius: 14,
        boxShadow: '0 10px 24px rgba(26,46,39,0.12)',
        padding: 8,
        zIndex: 80,
        boxSizing: 'border-box',
      }}
    >
      {children}
    </div>,
    document.body,
  );
}

function SetYourNameForm({ userId, onSaved }: { userId: string; onSaved: () => void }) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!normalizeProfileName(draft)) {
          setError('Use a name or initials, up to 40 characters.');
          return;
        }
        setSaving(true);
        void saveSelfProfileName(userId, draft).then((id) => {
          setSaving(false);
          if (!id) {
            setError('Could not save that name.');
            return;
          }
          onSaved();
        });
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '4px 8px 8px' }}
    >
      <label htmlFor="set-your-name" style={{ color: '#1a2e27', fontSize: '0.78rem', fontWeight: 700 }}>
        Set your name
      </label>
      <input
        id="set-your-name"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Name or initials"
        autoComplete="nickname"
        style={{
          width: '100%',
          boxSizing: 'border-box',
          border: '1px solid #dad2c3',
          borderRadius: 8,
          padding: '8px 10px',
          fontSize: 16,
          fontFamily: 'inherit',
        }}
      />
      {error ? <span style={{ color: '#8a3b32', fontSize: '0.75rem' }}>{error}</span> : null}
      <button
        type="submit"
        disabled={saving}
        style={{
          border: 'none',
          borderRadius: 8,
          background: GREEN,
          color: '#fff',
          fontWeight: 700,
          fontSize: 16,
          padding: '8px 10px',
          fontFamily: 'inherit',
          cursor: 'pointer',
        }}
      >
        {saving ? 'Saving…' : 'Save name'}
      </button>
    </form>
  );
}

function ProfileHint({ profile }: { profile: FamilyProfile }) {
  const text = profileSubtitle(profile);
  if (!text) return null;
  return <span style={{ display: 'block', color: '#6b756f', fontSize: '0.72rem' }}>{text}</span>;
}

export function WhoChecking({ profiles }: { profiles: FamilyProfile[] }) {
  return (
    <div style={{
      flex: 1,
      minHeight: 0,
      overflow: 'auto',
      background: STONE,
      padding: '1.4rem 1.1rem calc(2rem + env(safe-area-inset-bottom))',
    }}>
      <h1 style={{ margin: '0 0 0.35rem', color: '#1a2e27', fontSize: '1.55rem', letterSpacing: '-0.03em' }}>
        Who&apos;s checking today?
      </h1>
      <p style={{ margin: '0 0 1rem', color: '#5c665f', fontSize: '0.9rem' }}>
        Choose a profile to open their cabinet.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {profiles.map((profile) => (
          <button
            key={profile.id}
            type="button"
            onClick={() => chooseFamilyProfile(profile.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              width: '100%',
              textAlign: 'left',
              background: '#fff',
              border: '1px solid #dad2c3',
              borderRadius: 16,
              boxShadow: '0 2px 8px rgba(26,46,39,0.065)',
              padding: '12px 14px',
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            <ProfileMark name={profile.name} />
            <span>
              <span style={{ display: 'block', fontWeight: 700, color: '#1a2e27', fontSize: '1rem' }}>{profile.name}</span>
              <ProfileHint profile={profile} />
            </span>
          </button>
        ))}
      </div>
      <a href="/account#add-person" style={{ display: 'inline-block', marginTop: 16, color: GREEN, fontWeight: 700, fontSize: '16px' }}>
        Add person
      </a>
    </div>
  );
}
