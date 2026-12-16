import type { CSSProperties } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import LaunchEmailForm from '@/components/landing/LaunchEmailForm';

const serif = 'var(--font-playfair), Georgia, serif';

export default function LandingPage() {
  return (
    <div style={{
      minHeight: '100dvh',
      background: '#faf7f2',
      color: '#1f2a24',
      fontFamily: 'var(--font-inter), sans-serif',
      WebkitFontSmoothing: 'antialiased',
    }}
    >
      <div style={{ maxWidth: 480, margin: '0 auto' }}>
        <header style={{
          minHeight: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 'env(safe-area-inset-top) 16px 0 18px',
          background: '#faf7f2',
          borderBottom: '1px solid #e8e2d6',
        }}
        >
          <span style={{ fontFamily: serif, fontWeight: 700, fontSize: 18, color: '#2d4a3e', letterSpacing: '-0.1px' }}>
            KnowYourRemedy
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Link href="/account" style={{ fontSize: 14, fontWeight: 600, color: '#2d4a3e', textDecoration: 'none', padding: '8px 2px' }}>
              Sign In
            </Link>
            <Link href="/signup" style={{
              fontSize: 14,
              fontWeight: 600,
              color: '#2d4a3e',
              textDecoration: 'none',
              border: '1.5px solid #2d4a3e',
              borderRadius: 999,
              padding: '7px 13px',
              lineHeight: '18px',
            }}
            >
              Sign Up
            </Link>
          </div>
        </header>

        <div style={{ padding: '30px 24px 0', textAlign: 'center' }}>
          <div style={{
            display: 'inline-block',
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: '#3f6150',
            background: '#e3efe3',
            borderRadius: 999,
            padding: '5px 11px',
            marginBottom: 14,
          }}
          >
            Coming soon
          </div>
          <h1 style={{
            margin: 0,
            fontFamily: serif,
            fontWeight: 700,
            fontSize: 33,
            lineHeight: 1.14,
            color: '#23382d',
            letterSpacing: '-0.3px',
          }}
          >
            Know what&rsquo;s really in your remedies
          </h1>
          <p style={{
            margin: '14px auto 0',
            maxWidth: 330,
            fontSize: 15.5,
            lineHeight: 1.5,
            color: '#4b5650',
          }}
          >
            Scan a barcode or search by name to see a Clean, Usable, or Not clean grade for the inactive ingredients, and tap any ingredient to see why.
          </p>
        </div>

        <div style={{
          margin: '22px 20px 0',
          background: '#fff',
          border: '1px solid #e5e0d4',
          borderRadius: 16,
          padding: '16px 16px 14px',
          boxShadow: '0 1px 2px rgba(45,74,62,.04)',
        }}
        >
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#23382d', textAlign: 'left' }}>Get launch updates</h2>
          <p style={{ fontSize: 13, lineHeight: 1.4, color: '#5d6761', margin: '3px 0 0', textAlign: 'left' }}>
            Leave your email and we&rsquo;ll let you know when Know Your Remedy opens.
          </p>
          <LaunchEmailForm tone="card" />
          <p style={{ margin: '9px 0 0', fontSize: 11.5, lineHeight: 1.4, color: '#7b827d', textAlign: 'left' }}>
            Only launch news. Unsubscribe anytime.
          </p>
          <p style={{ margin: '14px 0 0', textAlign: 'center', fontSize: 13.5, color: '#5d6761' }}>
            Already a member? <Link href="/account" style={{ color: '#2d4a3e', fontWeight: 600, textUnderlineOffset: 2 }}>Sign in</Link>
          </p>
        </div>

        <div style={{
          position: 'relative',
          height: 384,
          marginTop: 30,
          overflow: 'hidden',
          background: 'linear-gradient(#faf7f2 0, #f1ece2 36%, #f1ece2 100%)',
        }}
        >
          <div aria-hidden="true" style={{
            position: 'absolute',
            left: '50%',
            top: 54,
            width: 330,
            height: 330,
            marginLeft: -165,
            borderRadius: '50%',
            background: '#e3ecdf',
          }}
          />
          <Phone src="/landing/shot-scan.png" alt="Scan screen" side="back" />
          <Phone src="/landing/shot-result.png" alt="Graded result" side="front" />
        </div>

        <section style={{ padding: '34px 24px 6px', background: '#faf7f2' }}>
          <div style={kicker}>How it works</div>
          <h2 style={sectionTitle}>Three ways to get a grade</h2>
          <ol style={{ listStyle: 'none', margin: '18px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Step n="1" title="Scan a barcode in‑store" body="Point your camera at the barcode and see the grade right away." />
            <Step n="2" title="Search our catalog" body="Shopping online? Look up a product by name and filter by grade or form." />
            <Step n="3" title="Grade it from photos" body="Not in our catalog? Use Instant Grade on a label photo, or grade it from screenshots." />
          </ol>
        </section>

        <section style={{ margin: '30px 20px 0', background: '#f1ece2', borderRadius: 18, padding: '22px 18px 18px' }}>
          <div style={kicker}>How we grade</div>
          <h2 style={sectionTitle}>Clean, Usable, or Not clean</h2>
          <Grade name="Clean" pill={{ color: '#2f7d4f', border: '#9cc9ab', background: '#eef7f0' }} text="We did not find a flagged inactive ingredient on the panel we reviewed." />
          <Grade name="Usable" pill={{ color: '#9a6a12', border: '#e2c27a', background: '#fdf6e6' }} text="A more limited compromise under the same rules." />
          <Grade name="Not clean" pill={{ color: '#b3372f', border: '#e3a49f', background: '#fdf0ef' }} text="At least one high‑risk inactive ingredient, or three or more limited ones." />
          <p style={{ margin: '8px 0 0', fontSize: 12, lineHeight: 1.45, color: '#6d756f' }}>
            Grades are editorial opinions based on the inactive ingredients, not a medical or safety ruling. Where we can, we also show cleaner alternatives and let you save products to your Cabinet.
          </p>
        </section>

        <div style={{
          margin: '30px 20px 0',
          textAlign: 'center',
          background: '#2d4a3e',
          borderRadius: 18,
          padding: '24px 18px 22px',
          color: '#fff',
        }}
        >
          <h2 style={{ margin: 0, fontFamily: serif, fontWeight: 700, fontSize: 23, lineHeight: 1.2 }}>Be first to know</h2>
          <p style={{ fontSize: 13.5, lineHeight: 1.45, color: '#d5e3d8', margin: '6px 0 0' }}>
            Get an email when Know Your Remedy opens.
          </p>
          <LaunchEmailForm tone="band" />
        </div>

        <footer style={{
          marginTop: 34,
          background: '#1e3329',
          color: '#b8d4c0',
          padding: '28px 24px calc(26px + env(safe-area-inset-bottom))',
          textAlign: 'center',
        }}
        >
          <div style={{ fontFamily: serif, fontWeight: 700, fontSize: 19, color: '#fff' }}>
            Know<span style={{ color: '#7a9e7e' }}>Your</span>Remedy
          </div>
          <div style={{ fontSize: 12.5, color: '#7a9e7e', marginTop: 6 }}>
            From the shelf to the root and everything in between. Honest always. No agenda.
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px 18px', marginTop: 18 }}>
            <FooterLink href="/privacy">Privacy Policy</FooterLink>
            <FooterLink href="/terms">Terms</FooterLink>
            <FooterLink href="/help">Help</FooterLink>
          </div>
          <p style={{ margin: '18px 0 0', fontSize: 11.5, lineHeight: 1.5, color: '#8fb39a' }}>
            By using KnowYourRemedy you agree that the information on this site is for reference only and is not a substitute for professional medical advice.
          </p>
          <p style={{ margin: '10px 0 0', fontSize: 11.5, color: '#7a9e7e' }}>&copy; 2026 Know Your Remedy</p>
        </footer>
      </div>
    </div>
  );
}

const kicker: CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
  color: '#3f6150',
};

const sectionTitle: CSSProperties = {
  margin: '6px 0 0',
  fontFamily: 'var(--font-playfair), Georgia, serif',
  fontWeight: 700,
  fontSize: 25,
  lineHeight: 1.2,
  color: '#23382d',
};

function Phone({ src, alt, side }: { src: string; alt: string; side: 'back' | 'front' }) {
  return (
    <div style={{
      position: 'absolute',
      width: '44%',
      border: '5px solid #23382d',
      borderBottom: 0,
      borderRadius: '26px 26px 0 0',
      overflow: 'hidden',
      background: '#f1ece2',
      boxSizing: 'border-box',
      boxShadow: '0 10px 28px rgba(35,56,45,.18)',
      left: side === 'back' ? 17 : undefined,
      right: side === 'front' ? 17 : undefined,
      top: side === 'back' ? 44 : 26,
      zIndex: side === 'back' ? 1 : 2,
    }}
    >
      <Image
        src={src}
        alt={alt}
        width={324}
        height={side === 'back' ? 452 : 424}
        unoptimized
        style={{ display: 'block', width: '100%', height: 'auto' }}
      />
    </div>
  );
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <li style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
      <div style={{
        flex: '0 0 32px',
        height: 32,
        borderRadius: '50%',
        background: '#2d4a3e',
        color: '#fff',
        fontWeight: 700,
        fontSize: 14,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 1,
      }}
      >
        {n}
      </div>
      <div>
        <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, color: '#23382d' }}>{title}</h3>
        <p style={{ margin: '2px 0 0', fontSize: 14, lineHeight: 1.45, color: '#4b5650' }}>{body}</p>
      </div>
    </li>
  );
}

function Grade({ name, pill, text }: { name: string; pill: { color: string; border: string; background: string }; text: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 0', borderTop: '1px solid #e2dacb', marginTop: name === 'Clean' ? 14 : 0 }}>
      <span style={{
        flex: '0 0 82px',
        textAlign: 'center',
        fontSize: 12.5,
        fontWeight: 700,
        borderRadius: 999,
        padding: '5px 0',
        border: `1.5px solid ${pill.border}`,
        background: pill.background,
        color: pill.color,
      }}
      >
        {name}
      </span>
      <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.45, color: '#4b5650', paddingTop: 3 }}>{text}</p>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} style={{
      fontSize: 13.5,
      color: '#d5e3d8',
      textDecoration: 'underline',
      textUnderlineOffset: 3,
      textDecorationColor: 'rgba(213,227,216,.45)',
    }}
    >
      {children}
    </Link>
  );
}
