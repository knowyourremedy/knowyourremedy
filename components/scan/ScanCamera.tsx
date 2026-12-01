'use client';

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import BrandLoadingScreen from '@/components/BrandLoadingScreen';
import {
  REAR_CAMERA_VIDEO,
  applyTorch,
  applyZoom,
  focusAt,
  formatZoom,
  normalizedVideoPoint,
  prepareCameraTrack,
  readCameraCapabilities,
  zoomStops,
  type ZoomRange,
} from '@/lib/scan/cameraControls';

const GREEN = '#2d4a3e';

export default function ScanCamera({
  onCode,
  onError,
}: {
  onCode: (code: string) => void;
  onError: (message: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const onCodeRef = useRef(onCode);
  const onErrorRef = useRef(onError);
  const [ready, setReady] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [zoomRange, setZoomRange] = useState<ZoomRange | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [focusRing, setFocusRing] = useState<{ x: number; y: number } | null>(null);
  onCodeRef.current = onCode;
  onErrorRef.current = onError;

  function toggleTorch() {
    const track = trackRef.current;
    if (!track) return;
    const next = !torchOn;
    void applyTorch(track, next).then((ok) => {
      if (!ok) {
        setTorchAvailable(false);
        setTorchOn(false);
        return;
      }
      setTorchOn(next);
    });
  }

  function toggleZoom() {
    const track = trackRef.current;
    if (!track || !zoomRange) return;
    const stops = zoomStops(zoomRange);
    const current = zoom ?? stops.wide;
    const next = Math.abs(current - stops.wide) < 0.05 ? stops.tight : stops.wide;
    void applyZoom(track, next).then((ok) => {
      if (ok) setZoom(next);
    });
  }

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    const video: HTMLVideoElement = videoEl;
    const reader = new BrowserMultiFormatReader();
    let stopped = false;
    let stopCamera: (() => void) | undefined;
    let focused = false;
    let pollsArmed = false;
    let rafId = 0;
    const timers: number[] = [];

    function clearPolls() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      for (const id of timers) window.clearTimeout(id);
      timers.length = 0;
      pollsArmed = false;
    }

    function liveTrack(): MediaStreamTrack | null {
      const stream = video.srcObject;
      if (!(stream instanceof MediaStream)) return null;
      return stream.getVideoTracks()[0] ?? null;
    }

    function maybeFocus() {
      if (focused || stopped) return;
      const stream = video.srcObject;
      if (!(stream instanceof MediaStream)) return;
      focused = true;
      const track = stream.getVideoTracks()[0];
      if (track) void prepareCameraTrack(track);
    }

    function bindTrack(fromEvent: boolean) {
      if (stopped) return;
      maybeFocus();
      const track = liveTrack();
      if (!track) {
        if (fromEvent) armPolls();
        return;
      }
      if (trackRef.current !== track) {
        trackRef.current = track;
        track.onunmute = () => bindTrack(true);
      }
      const caps = readCameraCapabilities(track);
      const raw = track.getCapabilities?.();
      const empty = !raw || Object.keys(raw).length === 0;
      if (!empty) setZoomRange(caps.zoom);
      if (caps.torch) {
        setTorchAvailable(true);
        clearPolls();
        return;
      }
      if (!empty) {
        setTorchAvailable(false);
        setTorchOn(false);
        clearPolls();
        return;
      }
      if (fromEvent) armPolls();
    }

    function armPolls() {
      if (pollsArmed || stopped) return;
      pollsArmed = true;
      let pending = 6;
      const step = () => {
        if (stopped) return;
        bindTrack(false);
        pending -= 1;
        if (pending > 0 || stopped) return;
        const track = liveTrack();
        const raw = track?.getCapabilities?.();
        const empty = !track || !raw || Object.keys(raw).length === 0;
        if (empty) pollsArmed = false;
      };
      rafId = requestAnimationFrame(step);
      for (const ms of [60, 150, 300, 600, 1200]) {
        timers.push(window.setTimeout(step, ms));
      }
    }

    const onMedia = () => bindTrack(true);
    video.addEventListener('loadedmetadata', onMedia);
    video.addEventListener('loadeddata', onMedia);
    video.addEventListener('playing', onMedia);

    reader.decodeFromConstraints(
      { video: REAR_CAMERA_VIDEO, audio: false },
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
      if (!stopped) bindTrack(true);
      if (stopped) controls.stop();
    }).catch((err) => {
      if (stopped) return;
      console.error('camera failed', err instanceof Error ? err.message : 'unknown');
      onErrorRef.current('The camera could not be opened. Allow camera access in your browser settings and try again.');
    });

    return () => {
      stopped = true;
      video.removeEventListener('loadedmetadata', onMedia);
      video.removeEventListener('loadeddata', onMedia);
      video.removeEventListener('playing', onMedia);
      const track = trackRef.current;
      if (track) {
        track.onunmute = null;
        const range = readCameraCapabilities(track).zoom;
        if (range) void applyZoom(track, zoomStops(range).wide);
        void applyTorch(track, false);
      }
      clearPolls();
      trackRef.current = null;
      stopCamera?.();
    };
  }, []);

  function focusVideo(event: MouseEvent<HTMLVideoElement>) {
    const video = videoRef.current;
    const track = trackRef.current;
    if (!video || !track) return;
    const point = normalizedVideoPoint(video, event.clientX, event.clientY);
    if (!point) return;
    const rect = video.getBoundingClientRect();
    setFocusRing({ x: event.clientX - rect.left, y: event.clientY - rect.top });
    window.setTimeout(() => setFocusRing(null), 700);
    void focusAt(track, point.x, point.y);
  }

  return (
    <>
      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        onLoadedData={() => setReady(true)}
        onClick={focusVideo}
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
        <div style={{ position: 'absolute', inset: 0, zIndex: 3, display: 'flex' }}>
          <BrandLoadingScreen fill />
        </div>
      )}
      {zoomRange ? (
        <button type="button" onClick={toggleZoom} style={{ ...flashButton, left: 12, right: 'auto' }}>
          {formatZoom(zoom ?? zoomStops(zoomRange).wide)}
        </button>
      ) : null}
      {torchAvailable ? (
        <button
          type="button"
          aria-pressed={torchOn}
          onClick={toggleTorch}
          style={{ ...flashButton, ...(torchOn ? flashButtonOn : null) }}
        >
          Flashlight
        </button>
      ) : null}
      {focusRing ? <span style={{ ...focusRingStyle, left: focusRing.x, top: focusRing.y }} /> : null}
    </>
  );
}

const flashButton: CSSProperties = {
  position: 'absolute',
  top: 12,
  right: 12,
  zIndex: 2,
  background: 'rgba(0,0,0,0.45)',
  color: '#fff',
  border: '1px solid #fff',
  borderRadius: 999,
  padding: '0.35rem 0.75rem',
  fontWeight: 700,
  fontFamily: 'inherit',
  cursor: 'pointer',
};

const flashButtonOn: CSSProperties = {
  background: '#fff',
  color: GREEN,
};

const focusRingStyle: CSSProperties = {
  position: 'absolute',
  width: 64,
  height: 64,
  marginLeft: -32,
  marginTop: -32,
  border: '2px solid #fff',
  borderRadius: '50%',
  boxShadow: '0 0 0 1px rgba(0,0,0,0.35)',
  pointerEvents: 'none',
  zIndex: 2,
};
