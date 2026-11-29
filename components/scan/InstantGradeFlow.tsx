'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  VERDICT_COLORS,
  VERDICT_LABELS,
  VERDICT_SUBLINES,
  VERDICT_TYPE_COLORS,
  type Verdict,
} from '@/lib/clean-picks/verdictLabels';
import { instantGradeFromLines } from '@/lib/scan/instantGrade';
import { rememberPreviouslyScanned } from '@/lib/scan-preview/previewClient';

const GREEN = '#2d4a3e';
const CANVAS = '#faf7f2';

const FRONT_DIRECTION = 'Take a clear photo of the front of the bottle or box so we can see the product name and form.';
const INGREDIENTS_DIRECTION = 'Take a clear photo of the other ingredients or inactive ingredients panel.';
const FACTS_DIRECTION = 'Add a photo of the Supplement Facts panel? (optional)';
const REVIEW_LINE = 'Instant grade is for this scan only. It will not be added to the public catalog.';
const CANT_GRADE = "We can't grade this one yet — too many unrecognized ingredients. We've saved the photos so the team can review.";
const CAMERA_ERROR = 'The camera could not be opened. Allow camera access in your browser settings and try again.';

type Step = 'front' | 'ingredients' | 'facts' | 'review' | 'result';

type Photos = {
  front: string;
  ingredients: string;
  facts: string | null;
};

async function authHeader(): Promise<HeadersInit | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  const client = createClient(url, key);
  const { data } = await client.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;
  return { Authorization: `Bearer ${token}` };
}

function dataUrlToFile(dataUrl: string, name: string): File {
  const [meta, body] = dataUrl.split(',');
  const type = /data:(.*?);/.exec(meta)?.[1] || 'image/jpeg';
  const binary = atob(body ?? '');
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new File([bytes], name, { type });
}

async function readInactiveLines(photos: Photos): Promise<string[] | null> {
  const headers = await authHeader();
  if (!headers) return null;
  const body = new FormData();
  body.set('front', dataUrlToFile(photos.front, 'front.jpg'));
  body.set('facts', dataUrlToFile(photos.ingredients, 'ingredients.jpg'));
  const response = await fetch('/api/read-label', { method: 'POST', headers, body });
  if (!response.ok) return null;
  const payload = await response.json() as { ok?: boolean; read?: { inactiveLines?: string[] } | null };
  if (!payload.ok || !payload.read) return null;
  return Array.isArray(payload.read.inactiveLines) ? payload.read.inactiveLines : null;
}

export default function InstantGradeFlow({
  upc,
  onClose,
}: {
  upc: string;
  onClose: () => void;
}) {
  const [step, setStep] = useState<Step>('front');
  const [photos, setPhotos] = useState<Photos | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(next: Photos) {
    setBusy(true);
    let graded: Verdict | null = null;
    try {
      const lines = await readInactiveLines(next);
      if (lines) {
        const result = instantGradeFromLines(lines);
        graded = result.graded ? result.verdict : null;
      }
    } catch (err) {
      console.error('instant grade read failed', err instanceof Error ? err.message : 'unknown');
    }
    rememberPreviouslyScanned({
      id: `${upc}-${Date.now()}`,
      upc,
      at: new Date().toISOString(),
      verdict: graded,
      front: next.front,
      ingredients: next.ingredients,
      facts: next.facts,
    });
    setVerdict(graded);
    setBusy(false);
    setStep('result');
  }

  return (
    <div style={shell}>
      {step === 'front' || step === 'ingredients' || step === 'facts' ? (
        <CaptureStep
          direction={step === 'front' ? FRONT_DIRECTION : step === 'ingredients' ? INGREDIENTS_DIRECTION : FACTS_DIRECTION}
          allowSkip={step === 'facts'}
          onBack={onClose}
          onShot={(shot) => {
            if (step === 'front') {
              setPhotos({ front: shot, ingredients: '', facts: null });
              setStep('ingredients');
              return;
            }
            if (step === 'ingredients') {
              setPhotos((current) => ({ front: current?.front ?? '', ingredients: shot, facts: null }));
              setStep('facts');
              return;
            }
            setPhotos((current) => ({
              front: current?.front ?? '',
              ingredients: current?.ingredients ?? '',
              facts: shot,
            }));
            setStep('review');
          }}
          onSkip={() => setStep('review')}
        />
      ) : null}
      {step === 'review' && photos ? (
        <div style={scroll}>
          <button type="button" onClick={onClose} style={textButton}>Back</button>
          <PhotoFrame src={photos.front} label="Front" />
          <PhotoFrame src={photos.ingredients} label="Other ingredients" />
          {photos.facts ? <PhotoFrame src={photos.facts} label="Supplement Facts" /> : null}
          <p style={reviewLine}>{REVIEW_LINE}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => { void submit(photos); }}
            style={primary}
          >
            Submit for instant grade
          </button>
        </div>
      ) : null}
      {step === 'result' ? (
        <div style={scroll}>
          <button type="button" onClick={onClose} style={textButton}>Back</button>
          <p style={upcLine}>{upc}</p>
          {verdict ? <GradeBadge verdict={verdict} /> : <p style={cant}>{CANT_GRADE}</p>}
        </div>
      ) : null}
    </div>
  );
}

function CaptureStep({
  direction,
  allowSkip,
  onBack,
  onShot,
  onSkip,
}: {
  direction: string;
  allowSkip: boolean;
  onBack: () => void;
  onShot: (dataUrl: string) => void;
  onSkip: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    }).then((next) => {
      if (cancelled) {
        next.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = next;
      video.srcObject = next;
      void video.play().catch(() => undefined);
    }).catch((err) => {
      if (cancelled) return;
      console.error('instant grade camera failed', err instanceof Error ? err.message : 'unknown');
      setError(CAMERA_ERROR);
    });
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function takePhoto() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;
    const scale = Math.min(1, 480 / video.videoWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    onShot(canvas.toDataURL('image/jpeg', 0.6));
  }

  return (
    <div style={capture}>
      <button type="button" onClick={onBack} style={textButton}>Back</button>
      <p style={directionStyle}>{direction}</p>
      <div style={cameraBox}>
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          onLoadedMetadata={() => setReady(true)}
          style={videoStyle}
        />
        <button type="button" disabled={!ready} onClick={takePhoto} style={shutter}>
          Take photo
        </button>
      </div>
      {allowSkip ? (
        <button type="button" onClick={onSkip} style={skip}>
          Skip
        </button>
      ) : null}
      {error ? <p style={cant}>{error}</p> : null}
    </div>
  );
}

function PhotoFrame({ src, label }: { src: string; label: string }) {
  return (
    <figure style={{ margin: '0.7rem 0 0' }}>
      <img src={src} alt={label} style={photo} />
    </figure>
  );
}

function GradeBadge({ verdict }: { verdict: Verdict }) {
  const subline = VERDICT_SUBLINES[verdict];
  return (
    <div style={{ marginTop: '0.8rem' }}>
      <div style={{
        display: 'inline-block',
        background: VERDICT_COLORS[verdict],
        color: VERDICT_TYPE_COLORS[verdict],
        borderRadius: 999,
        padding: '0.35rem 0.8rem',
        fontWeight: 700,
        fontSize: '0.95rem',
      }}>
        {VERDICT_LABELS[verdict]}
      </div>
      {subline ? <p style={upcLine}>{subline}</p> : null}
    </div>
  );
}

const shell: CSSProperties = {
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  background: CANVAS,
  fontFamily: 'var(--font-inter), sans-serif',
};

const capture: CSSProperties = {
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  padding: '0.85rem 0.9rem 0.7rem',
};

const scroll: CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflow: 'auto',
  padding: '0.85rem 0.9rem 1rem',
};

const directionStyle: CSSProperties = {
  margin: '0.55rem 0 0.65rem',
  color: '#1a2e27',
  fontSize: '0.95rem',
  lineHeight: 1.4,
  fontWeight: 600,
};

const cameraBox: CSSProperties = {
  position: 'relative',
  flex: 1,
  minHeight: 220,
  borderRadius: 12,
  overflow: 'hidden',
  background: '#111',
};

const videoStyle: CSSProperties = {
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  display: 'block',
  background: '#111',
};

const shutter: CSSProperties = {
  position: 'absolute',
  left: '50%',
  bottom: 12,
  transform: 'translateX(-50%)',
  background: '#fff',
  color: GREEN,
  border: 'none',
  borderRadius: 999,
  padding: '0.55rem 1rem',
  fontWeight: 700,
  fontFamily: 'inherit',
  cursor: 'pointer',
};

const skip: CSSProperties = {
  marginTop: 10,
  background: 'none',
  border: 'none',
  color: GREEN,
  fontWeight: 700,
  fontFamily: 'inherit',
  fontSize: '0.95rem',
  cursor: 'pointer',
  alignSelf: 'center',
};

const textButton: CSSProperties = {
  background: 'none',
  border: 'none',
  color: GREEN,
  fontWeight: 700,
  padding: 0,
  fontFamily: 'inherit',
  cursor: 'pointer',
  alignSelf: 'flex-start',
};

const reviewLine: CSSProperties = {
  margin: '0.85rem 0 0',
  color: '#1a2e27',
  fontSize: '0.92rem',
  lineHeight: 1.45,
};

const primary: CSSProperties = {
  width: '100%',
  marginTop: '0.85rem',
  background: GREEN,
  color: '#fff',
  border: 'none',
  borderRadius: 999,
  padding: '0.75rem 0.9rem',
  fontWeight: 700,
  fontFamily: 'inherit',
  cursor: 'pointer',
};

const cant: CSSProperties = {
  margin: '0.8rem 0 0',
  color: '#1a2e27',
  fontSize: '0.95rem',
  lineHeight: 1.45,
};

const upcLine: CSSProperties = {
  margin: '0.45rem 0 0',
  color: '#5a635e',
  fontSize: '0.84rem',
};

const photo: CSSProperties = {
  width: '100%',
  maxHeight: 180,
  objectFit: 'cover',
  borderRadius: 10,
  background: '#111',
};
