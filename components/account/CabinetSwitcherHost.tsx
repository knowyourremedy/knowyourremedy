'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import AddFamilyMemberModal from '@/components/account/AddFamilyMemberModal';
import EditCabinetName from '@/components/account/EditCabinetName';
import EditChildBirthYear from '@/components/account/EditChildBirthYear';
import EditOwnerCabinet from '@/components/account/EditOwnerCabinet';
import { useFamilyProfiles } from '@/components/account/FamilyProfileControls';
import AddDogModal from '@/components/dog/AddDogModal';
import EditDogModal from '@/components/dog/EditDogModal';
import { Paw } from '@/components/dog/DogStrip';
import DeleteCabinetSheet from '@/components/scan/DeleteCabinetSheet';
import {
  cabinetDisplayName,
  PROFILE_SWITCHER_EVENT,
  scannerDisplayName,
  switcherRowLabel,
  type SwitcherNaming,
} from '@/lib/account/cabinetSwitcher';
import { chooseFamilyProfile, type FamilyProfile } from '@/lib/account/familyStore';

const GREEN = '#2d4a3e';
const DOG_BLUE = '#46627a';

function roleLabel(relationship: string | null | undefined): string {
  if (relationship === 'self') return 'You';
  if (relationship === 'spouse') return 'Spouse';
  if (relationship === 'parent') return 'Parent';
  if (relationship === 'sibling') return 'Sibling';
  if (relationship === 'other') return 'Other';
  return 'Self';
}

function Pencil() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 20h4l10.5-10.5a1.8 1.8 0 0 0 0-2.5l-1.5-1.5a1.8 1.8 0 0 0-2.5 0L4 16v4z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M13.2 6.8l4 4" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function CabinetNamePill({
  profile,
  naming,
  onOpen,
}: {
  profile: FamilyProfile;
  naming: SwitcherNaming;
  onOpen: () => void;
}) {
  const dog = profile.relationship === 'dog';
  const label = naming === 'name' ? scannerDisplayName(profile) : cabinetDisplayName(profile);
  const ink = dog ? DOG_BLUE : GREEN;
  const initial = (profile.relationship === 'self' && label === 'You' ? 'Y' : profile.name.trim().charAt(0).toUpperCase()) || '?';
  return (
    <button
      type="button"
      aria-label={`Active Cabinet ${label}`}
      aria-haspopup="dialog"
      onClick={onOpen}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        minHeight: 44,
        height: 44,
        maxWidth: 'min(240px, calc(100% - 120px))',
        padding: '0 10px 0 4px',
        borderRadius: 999,
        border: dog ? '1px solid #c9d6e0' : '1px solid #dad2c3',
        background: dog ? '#e6edf2' : '#fff',
        color: ink,
        fontFamily: 'inherit',
        fontWeight: 700,
        fontSize: 13,
        lineHeight: 1,
        cursor: 'pointer',
      }}
    >
      <span style={{
        width: 28,
        height: 28,
        borderRadius: '50%',
        background: dog ? '#fff' : '#e7efe9',
        color: ink,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        fontSize: 12,
        flex: '0 0 28px',
      }}>
        {dog ? <Paw size={14} /> : initial}
      </span>
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
      <span aria-hidden="true" style={{ fontSize: 12, lineHeight: 1 }}>▾</span>
    </button>
  );
}

export default function CabinetSwitcherHost({
  naming,
  savedCounts,
  masterExempt = false,
  onBlockingChange,
}: {
  naming: SwitcherNaming;
  savedCounts?: Record<string, number>;
  masterExempt?: boolean;
  onBlockingChange?: (open: boolean) => void;
}) {
  const family = useFamilyProfiles();
  const [open, setOpen] = useState(false);
  const [menuNaming, setMenuNaming] = useState<SwitcherNaming>(naming);
  const [addOpen, setAddOpen] = useState(false);
  const [dogOpen, setDogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [menuTop, setMenuTop] = useState(96);
  const blocking = open || addOpen || dogOpen || Boolean(editId) || deleteOpen;
  const inlineSlot = open && typeof document !== 'undefined' ? document.getElementById('kyr-cabinet-switcher-slot') : null;

  useEffect(() => {
    const openSwitcher = (event: Event) => {
      const detail = (event as CustomEvent<{ naming?: SwitcherNaming }>).detail;
      setMenuNaming(detail?.naming ?? naming);
      setOpen(true);
    };
    window.addEventListener(PROFILE_SWITCHER_EVENT, openSwitcher);
    return () => window.removeEventListener(PROFILE_SWITCHER_EVENT, openSwitcher);
  }, [naming]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    onBlockingChange?.(blocking);
    return () => onBlockingChange?.(false);
  }, [blocking, onBlockingChange]);

  useEffect(() => {
    if (!open || inlineSlot) return undefined;
    const place = () => {
      const header = document.querySelector('header');
      setMenuTop(header ? Math.round(header.getBoundingClientRect().bottom + 8) : 96);
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open, inlineSlot]);

  const editing = family.profiles.find((profile) => profile.id === editId) ?? null;
  const active = family.profiles.find((profile) => profile.id === family.activeId) ?? null;
  const deleteTarget = active && active.relationship !== 'self' ? active : null;

  function startEdit(profile: FamilyProfile) {
    setOpen(false);
    setEditId(profile.id);
  }

  const menu = (
          <div
            data-cabinet-menu=""
            role="dialog"
            aria-label="Your household Cabinets"
            style={{
              position: inlineSlot ? 'relative' : 'absolute',
              top: inlineSlot ? undefined : menuTop,
              left: inlineSlot ? undefined : 10,
              right: inlineSlot ? undefined : 10,
              marginTop: inlineSlot ? 8 : undefined,
              background: '#fff',
              border: '1px solid #e4ddd2',
              borderRadius: 14,
              padding: '0.7rem 0.55rem 0.75rem 0.7rem',
              maxHeight: inlineSlot ? 'min(52vh, 360px)' : `min(70vh, calc(100dvh - ${menuTop}px - 88px))`,
              overflowY: 'auto',
              boxShadow: '0 10px 24px rgba(26,46,39,0.12)',
            }}
          >
            <p style={{ margin: '0 0 6px', fontSize: '0.68rem', letterSpacing: '0.08em', fontWeight: 750, color: '#6b756f' }}>YOUR HOUSEHOLD CABINETS</p>
            {family.profiles.map((profile) => {
              const dog = profile.relationship === 'dog';
              const child = profile.relationship === 'child';
              const role = dog ? 'Dog' : child ? 'Child' : `Adult · ${roleLabel(profile.relationship)}`;
              const count = savedCounts?.[profile.id] ?? 0;
              const title = switcherRowLabel(profile, menuNaming);
              return (
                <div key={profile.id} style={{ display: 'flex', alignItems: 'center', gap: 2, minHeight: 48 }}>
                  <button
                    type="button"
                    onClick={() => {
                      chooseFamilyProfile(profile.id);
                      setOpen(false);
                    }}
                    style={{ flex: 1, minWidth: 0, minHeight: 44, display: 'flex', alignItems: 'center', gap: 8, background: 'transparent', border: 0, padding: '0.35rem 0', textAlign: 'left', fontFamily: 'inherit', cursor: 'pointer' }}
                  >
                    <span style={{ width: 32, height: 32, borderRadius: '50%', background: dog ? '#e6edf2' : '#e7efe9', color: dog ? DOG_BLUE : GREEN, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, flex: '0 0 32px' }}>
                      {dog ? <Paw size={14} /> : (profile.name.trim().charAt(0).toUpperCase() || '?')}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: '#1a2e27' }}>{dog ? <Paw size={14} /> : null}{title}</span>
                      <span style={{ display: 'block', fontSize: '0.72rem', color: '#6b756f' }}>{role} · {count} saved</span>
                    </span>
                    {profile.id === family.activeId ? <span aria-hidden="true" style={{ color: GREEN, fontWeight: 800, paddingRight: 4 }}>✓</span> : <span style={{ width: 14 }} />}
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit ${profile.name}`}
                    onClick={() => startEdit(profile)}
                    style={{
                      minWidth: 44,
                      minHeight: 44,
                      height: 44,
                      padding: '0 8px',
                      border: 0,
                      background: 'transparent',
                      color: dog ? DOG_BLUE : GREEN,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                      fontFamily: 'inherit',
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                      flex: '0 0 auto',
                    }}
                  >
                    <Pencil />
                    Edit
                  </button>
                </div>
              );
            })}
            <div style={{ height: 1, background: '#e4ddd2', margin: '6px 0' }} />
            <button type="button" onClick={() => { setOpen(false); setAddOpen(true); }} style={{ width: '100%', minHeight: 44, background: 'transparent', border: 0, textAlign: 'left', padding: '0.35rem 0', fontFamily: 'inherit', cursor: 'pointer' }}>
              <span style={{ display: 'block', fontWeight: 700, color: GREEN }}>Add family member</span>
              <span style={{ display: 'block', fontSize: '0.72rem', color: '#6b756f' }}>2 adults max · unlimited kids under 18</span>
            </button>
            <button type="button" onClick={() => { setOpen(false); setDogOpen(true); }} style={{ width: '100%', minHeight: 44, background: 'transparent', border: 0, textAlign: 'left', padding: '0.35rem 0', fontFamily: 'inherit', cursor: 'pointer' }}>
              <span style={{ display: 'block', fontWeight: 700, color: '#2b4254' }}>Add a dog</span>
              <span style={{ display: 'block', fontSize: '0.72rem', color: '#6b756f' }}>A separate Cabinet for your dog&apos;s medicines &amp; supplements</span>
            </button>
            {deleteTarget ? (
              <>
                <div style={{ height: 1, background: '#e4ddd2', margin: '6px 0' }} />
                <button type="button" onClick={() => { setOpen(false); setDeleteOpen(true); }} style={{ width: '100%', minHeight: 44, background: 'transparent', border: 0, textAlign: 'left', padding: '0.45rem 0', color: '#c0392b', fontWeight: 750, fontFamily: 'inherit', cursor: 'pointer' }}>
                  Delete {deleteTarget.name}&apos;s Cabinet
                </button>
              </>
            ) : null}
          </div>
  );

  return (
    <>
      {open && family.userId && typeof document !== 'undefined' ? (
        inlineSlot ? createPortal(menu, inlineSlot) : createPortal(
        <div style={{ position: 'fixed', inset: 0, zIndex: 70 }}>
          <button type="button" aria-label="Close Cabinet switcher" onClick={() => setOpen(false)} style={{ position: 'absolute', inset: 0, border: 0, background: 'rgba(26,46,39,0.28)' }} />
          {menu}
        </div>,
        document.body,
      )
      ) : null}
      {addOpen && family.userId ? (
        <AddFamilyMemberModal
          userId={family.userId}
          profiles={family.profiles}
          masterExempt={masterExempt}
          onClose={() => setAddOpen(false)}
          onSaved={() => setAddOpen(false)}
        />
      ) : null}
      {dogOpen && family.userId ? (
        <AddDogModal userId={family.userId} onClose={() => setDogOpen(false)} onSaved={() => setDogOpen(false)} />
      ) : null}
      {editing && family.userId && editing.relationship === 'self' ? (
        <EditOwnerCabinet userId={family.userId} profileId={editing.id} name={editing.name} onClose={() => setEditId(null)} />
      ) : null}
      {editing && family.userId && editing.relationship === 'dog' ? (
        <EditDogModal
          userId={family.userId}
          profileId={editing.id}
          name={editing.name}
          weightLbs={editing.weight_lbs ?? null}
          isGrowing={editing.is_growing === true}
          onClose={() => setEditId(null)}
        />
      ) : null}
      {editing && family.userId && editing.relationship === 'child' ? (
        <EditChildBirthYear
          userId={family.userId}
          profileId={editing.id}
          name={editing.name}
          birthYear={editing.birth_year ?? null}
          birthMonth={editing.birth_month ?? null}
          onClose={() => setEditId(null)}
        />
      ) : null}
      {editing && family.userId && editing.relationship !== 'self' && editing.relationship !== 'dog' && editing.relationship !== 'child' ? (
        <EditCabinetName userId={family.userId} profileId={editing.id} name={editing.name} onClose={() => setEditId(null)} />
      ) : null}
      {deleteOpen && deleteTarget ? (
        <DeleteCabinetSheet
          profileId={deleteTarget.id}
          name={deleteTarget.name}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => setDeleteOpen(false)}
        />
      ) : null}
    </>
  );
}
