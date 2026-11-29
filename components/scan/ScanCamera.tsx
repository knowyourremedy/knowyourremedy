'use client';

import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';

async function preferContinuousFocus(stream: MediaStream) {
  const track = stream.getVideoTracks()[0];
  if (!track) return;
  const focus = { focusMode: 'continuous' } as MediaTrackConstraintSet;
  try {
    await track.applyConstraints({ advanced: [focus] });
  } catch (err) {
    console.error('continuous focus was not applied', err instanceof Error ? err.message : 'unknown');
  }
}

export default function ScanCamera({
  onCode,
  onError,
}: {
  onCode: (code: string) => void;
  onError: (message: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onCodeRef = useRef(onCode);
  const onErrorRef = useRef(onError);
  const [ready, setReady] = useState(false);
  onCodeRef.current = onCode;
  onErrorRef.current = onError;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const reader = new BrowserMultiFormatReader();
    let stopped = false;
    let stopCamera: (() => void) | undefined;

    reader.decodeFromConstraints(
      { video: { facingMode: { ideal: 'environment' } }, audio: false },
      video,
      (result) => {
        if (stopped || !result) return;
        const digits = result.getText().replace(/\D/g, '');
        if (!/^\d{8,14}$/.test(digits)) return;
        stopped = true;
        stopCamera?.();
        onCodeRef.current(digits);
      },
    ).then((controls) => {
      stopCamera = () => controls.stop();
      const stream = video.srcObject;
      if (stream instanceof MediaStream) void preferContinuousFocus(stream);
      if (stopped) controls.stop();
    }).catch((err) => {
      if (stopped) return;
      console.error('camera failed', err instanceof Error ? err.message : 'unknown');
      onErrorRef.current('The camera could not be opened. Allow camera access in your browser settings and try again.');
    });

    return () => {
      stopped = true;
      stopCamera?.();
    };
  }, []);

  return (
    <>
      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        onLoadedData={() => setReady(true)}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          background: '#111',
        }}
      />
      {ready ? null : (
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff',
          fontWeight: 700,
          background: 'rgba(0,0,0,0.35)',
        }}>
          Loading…
        </div>
      )}
    </>
  );
}
