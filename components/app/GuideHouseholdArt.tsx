import type { ReactNode } from 'react';

const SPARK = 'M12 0c1.5 7.8 4.2 10.5 12 12-7.8 1.5-10.5 4.2-12 12-1.5-7.8-4.2-10.5-12-12C7.8 10.5 10.5 7.8 12 0Z';

export function GuideDogArt({ size = 54 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <ellipse cx="50" cy="50" rx="25" ry="27" fill="#c9844a" />
      <path d="M30 30 C16 30 12 48 14 66 C15 74 24 76 28 68 C32 58 34 44 34 34 Z" fill="#8a5a32" />
      <path d="M70 30 C84 30 88 48 86 66 C85 74 76 76 72 68 C68 58 66 44 66 34 Z" fill="#8a5a32" />
      <ellipse cx="62" cy="40" rx="8" ry="7" fill="#8a5a32" opacity=".55" />
      <ellipse cx="50" cy="66" rx="15" ry="12" fill="#f3d2b0" />
      <circle cx="40" cy="47" r="3.4" fill="#2e2823" /><circle cx="60" cy="47" r="3.4" fill="#2e2823" />
      <circle cx="41" cy="46" r="1" fill="#fff" /><circle cx="61" cy="46" r="1" fill="#fff" />
      <ellipse cx="50" cy="60" rx="6" ry="4.2" fill="#3d2d26" />
      <path d="M50 64v4M43 68q7 5 14 0" fill="none" stroke="#3d2d26" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M46 70q4 10 8 0z" fill="#e2747a" />
    </svg>
  );
}

export function GuideHouseholdHero() {
  return (
    <div style={{ position: 'relative', minHeight: 190, margin: '12px 0 16px', borderRadius: 26, overflow: 'hidden', background: '#2F4A3A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ position: 'absolute', width: 310, height: 310, border: '1.5px solid rgba(255,255,255,.12)', borderRadius: '50%', top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }} />
      <span style={{ position: 'absolute', width: 230, height: 230, border: '1.5px solid rgba(255,255,255,.12)', borderRadius: '50%', background: 'rgba(255,255,255,.035)', top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }} />
      <Spark left={25} top={25} size={23} color="#f5d780" />
      <Spark left={289} top={18} size={13} color="#fff4d8" />
      <Spark right={23} bottom={20} size={22} color="#f0ad83" />
      <Spark left={20} bottom={23} size={14} color="#fff4d8" />
      <span style={{ position: 'absolute', width: 9, height: 9, borderRadius: '50%', background: '#e9b93f', left: 177, top: 22 }} />
      <span style={{ position: 'absolute', width: 7, height: 7, borderRadius: '50%', background: '#a9cfa9', left: 100, top: 203 }} />
      <span style={{ position: 'absolute', width: 8, height: 8, borderRadius: '50%', background: '#e8a07e', left: 270, top: 207 }} />
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', padding: '0 10px', zIndex: 2 }}>
        <Avatar tone="#F5D6BD" shift="-8px" rotate="-6deg" z={1}><WomanArt /></Avatar>
        <Avatar tone="#C9E5E0" shift="12px" rotate="4deg" z={2}><ManArt /></Avatar>
        <Avatar tone="#E6D5E8" size={80} shift="-10px" rotate="-5deg" z={3}><GirlArt /></Avatar>
        <span style={{ position: 'relative', flexShrink: 0, width: 94, height: 94, marginLeft: -9, borderRadius: '50%', border: '4px solid #fff8ec', overflow: 'hidden', background: '#f3cf70', boxShadow: '0 8px 16px rgba(15,35,24,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: 'translateY(9px) rotate(6deg)', zIndex: 4 }}>
          <GuideDogArt size={78} />
        </span>
      </div>
    </div>
  );
}

function Spark({ left, top, right, bottom, size, color }: { left?: number; top?: number; right?: number; bottom?: number; size: number; color: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" style={{ position: 'absolute', left, top, right, bottom, color, zIndex: 5 }}>
      <path fill="currentColor" d={SPARK} />
    </svg>
  );
}

function Avatar({ tone, size = 88, shift, rotate, z, children }: { tone: string; size?: number; shift: string; rotate: string; z: number; children: ReactNode }) {
  return (
    <span style={{ position: 'relative', flexShrink: 0, width: size, height: size, marginLeft: z === 1 ? 0 : -9, borderRadius: '50%', border: '4px solid #fff8ec', overflow: 'hidden', background: tone, boxShadow: '0 8px 16px rgba(15,35,24,.25)', transform: `translateY(${shift}) rotate(${rotate})`, zIndex: z }}>
      {children}
    </span>
  );
}

function WomanArt() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" width="100%" height="100%">
      <path d="M27 49c-2-30 47-34 47 1l4 32H23z" fill="#3D2D26" />
      <path d="M14 103v-9c0-16 15-24 36-24s36 8 36 24v9z" fill="#D8754E" />
      <path d="M43 57h14v18c-4 7-10 7-14 0z" fill="#B97850" />
      <circle cx="32" cy="47" r="5" fill="#B97850" /><circle cx="68" cy="47" r="5" fill="#B97850" />
      <ellipse cx="50" cy="44" rx="18.5" ry="23" fill="#B97850" />
      <path d="M31 43c-2-24 39-29 40-3-12-1-19-7-22-12-5 10-10 13-18 15z" fill="#3D2D26" />
      <circle cx="43" cy="45" r="1.8" fill="#2e2823" /><circle cx="57" cy="45" r="1.8" fill="#2e2823" />
      <circle cx="38.5" cy="51" r="3" fill="#d9785e" opacity=".35" /><circle cx="61.5" cy="51" r="3" fill="#d9785e" opacity=".35" />
      <path d="M43.5 54q6.5 8 13 0" fill="#fff8ed" stroke="#4c3026" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

function ManArt() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" width="100%" height="100%">
      <path d="M14 103v-9c0-16 15-24 36-24s36 8 36 24v9z" fill="#287F82" />
      <path d="M43 57h14v18c-4 7-10 7-14 0z" fill="#F0C29B" />
      <circle cx="32" cy="47" r="5" fill="#F0C29B" /><circle cx="68" cy="47" r="5" fill="#F0C29B" />
      <ellipse cx="50" cy="44" rx="18.5" ry="23" fill="#F0C29B" />
      <path d="M32 45c-7-15 2-27 18-27 15 0 22 12 18 28l-4-12c-10 1-18-4-22-6l-6 17z" fill="#65432E" />
      <path d="M33 49c4 9 8 12 17 12s14-4 17-12c0 18-9 23-17 23S33 65 33 49z" fill="#65432E" opacity=".92" />
      <circle cx="43" cy="45" r="1.8" fill="#2e2823" /><circle cx="57" cy="45" r="1.8" fill="#2e2823" />
      <circle cx="38.5" cy="51" r="3" fill="#d9785e" opacity=".35" /><circle cx="61.5" cy="51" r="3" fill="#d9785e" opacity=".35" />
      <path d="M43.5 54q6.5 8 13 0" fill="#fff8ed" stroke="#4c3026" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

function GirlArt() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" width="100%" height="100%">
      <circle cx="29" cy="35" r="11" fill="#302722" /><circle cx="71" cy="35" r="11" fill="#302722" />
      <path d="M14 103v-9c0-16 15-24 36-24s36 8 36 24v9z" fill="#80517F" />
      <path d="M43 57h14v18c-4 7-10 7-14 0z" fill="#8E573B" />
      <circle cx="32" cy="47" r="5" fill="#8E573B" /><circle cx="68" cy="47" r="5" fill="#8E573B" />
      <ellipse cx="50" cy="44" rx="18.5" ry="23" fill="#8E573B" />
      <path d="M32 44c-4-28 40-31 37 0-7-4-11-9-13-13-7 8-14 11-24 13z" fill="#302722" />
      <circle cx="43" cy="45" r="1.8" fill="#2e2823" /><circle cx="57" cy="45" r="1.8" fill="#2e2823" />
      <circle cx="38.5" cy="51" r="3" fill="#d9785e" opacity=".35" /><circle cx="61.5" cy="51" r="3" fill="#d9785e" opacity=".35" />
      <path d="M43.5 54q6.5 8 13 0" fill="#fff8ed" stroke="#4c3026" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

export function GuidePawWatermark() {
  return (
    <svg aria-hidden="true" width="110" height="110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="6" cy="10" r="2" /><circle cx="10" cy="5.8" r="2" /><circle cx="15.2" cy="5.8" r="2" /><circle cx="19" cy="10" r="2" />
      <path d="M12.5 11c-3 0-6.5 4.4-6.5 6.7 0 2.4 2.3 2.7 4 1.8 1.6-.8 3.4-.8 5 0 1.7.9 4 .6 4-1.8C19 15.4 15.5 11 12.5 11Z" />
    </svg>
  );
}
