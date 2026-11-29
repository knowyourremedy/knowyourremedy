'use client';

import { useEffect, useRef } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';

const GREEN = '#2d4a3e';

export default function ScanCamera({
  onCode,
  onClose,
  onError,
}: {
  onCode: (code: string) => void;
  onClose: () => void;
  onError: (message: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onCodeRef = useRef(onCode);
  const onErrorRef = useRef(onError);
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
    <div style={{
      background: '#111',
      minHeight: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
    }}>
      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        style={{ width: '100%', flex: 1, objectFit: 'cover', background: '#111' }}
      />
      <button
        type="button"
        onClick={onClose}
        style={{
          position: 'absolute',
          top: 12,
          left: 12,
          background: '#fff',
          color: GREEN,
          border: 'none',
          borderRadius: 999,
          padding: '0.45rem 0.8rem',
          fontWeight: 700,
          fontFamily: 'inherit',
          cursor: 'pointer',
        }}
      >
        Close
      </button>
    </div>
  );
}
