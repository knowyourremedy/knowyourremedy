'use client';

import { useEffect, useState } from 'react';
import { chooseFamilyProfile, getFamilySnapshot, refreshFamily, subscribeFamily, type FamilyProfile } from '@/lib/account/familyStore';
import { profileSubtitle } from '@/lib/account/familyCabinet';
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
  const [state, setState] = useState(getFamilySnapshot);
  useEffect(() => subscribeFamily(() => setState(getFamilySnapshot())), []);
  useEffect(() => {
    let cancelled = false;
    const boot = (userId: string | null) => {
      if (!cancelled) void refreshFamily(userId);
    };
    void supabase.auth.getSession().then(({ data }) => boot(data.session?.user.id ?? null));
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

export function FamilyProfileMenu() {
  const { ready, userId, profiles, activeId } = useFamilyProfiles();
  const [open, setOpen] = useState(false);
  const active = profiles.find((profile) => profile.id === activeId);
  if (!ready || !userId) return null;
  const label = active?.name ?? 'You';
  return (
    <div style={{ position: 'absolute', right: 46, top: '50%', transform: 'translateY(-50%)' }}>
      <button
        type="button"
        aria-expanded={open}
        aria-label={active ? `Active profile ${active.name}` : 'Profile menu'}
        onClick={() => setOpen((value) => !value)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          maxWidth: 108,
          background: '#fff',
          border: '1px solid #dad2c3',
          borderRadius: 999,
          padding: '3px 8px',
          color: GREEN,
          fontWeight: 700,
          fontSize: '0.75rem',
          cursor: 'pointer',
          fontFamily: 'inherit',
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open ? (
        <div style={{
          position: 'absolute',
          right: 0,
          top: 'calc(100% + 6px)',
          width: 220,
          background: '#fff',
          border: '1px solid #dad2c3',
          borderRadius: 14,
          boxShadow: '0 10px 24px rgba(26,46,39,0.12)',
          padding: 8,
          zIndex: 30,
        }}>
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
          <a href="/account#add-person" style={addPersonLink}>+ Add person</a>
          <a href="/account#family" style={{ ...addPersonLink, fontWeight: 650 }}>
            Manage profiles
          </a>
        </div>
      ) : null}
    </div>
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
