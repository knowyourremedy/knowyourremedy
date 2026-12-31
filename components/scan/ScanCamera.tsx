'use client';

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import BrandLoadingScreen from '@/components/BrandLoadingScreen';
import {
  BARCODE_CAMERA_VIDEO,
  barcodeCenterCrop,
  visibleBarcodeTarget,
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
import { normalizeAmazonFnsku } from '@/lib/scan/amazonFnsku';
import { readWasmBarcode, warmWasmBarcode } from '@/lib/scan/wasmBarcode';

const RETAIL_FORMATS = [
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.CODE_128,
  BarcodeFormat.ITF,
];

const NATIVE_FORMATS = ['upc_a', 'upc_e', 'ean_13', 'ean_8', 'code_128', 'itf'];

type NativeDetector = { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>> };

function retailDigits(text: string): string | null {
  const digits = text.replace(/\D/g, '');
  return /^\d{8,14}$/.test(digits) ? digits : null;
}

async function nativeOneDDetector(): Promise<NativeDetector | null> {
  const ctor = (window as unknown as {
    BarcodeDetector?: {
      new (options?: { formats?: string[] }): NativeDetector;
      getSupportedFormats?: () => Promise<string[]>;
    };
  }).BarcodeDetector;
  if (!ctor) return null;
  try {
    const supported = ctor.getSupportedFormats ? await ctor.getSupportedFormats() : NATIVE_FORMATS;
    const formats = NATIVE_FORMATS.filter((format) => supported.includes(format));
    if (formats.length === 0) return null;
    return new ctor({ formats });
  } catch {
    return null;
  }
}

function drawCenterSquare(video: HTMLVideoElement, canvas: HTMLCanvasElement): ImageData | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return null;
  const crop = barcodeCenterCrop(video.videoWidth, video.videoHeight);
  if (canvas.width !== crop.dw) canvas.width = crop.dw;
  if (canvas.height !== crop.dh) canvas.height = crop.dh;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(video, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, crop.dw, crop.dh);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

const GREEN = '#2d4a3e';

export default function ScanCamera({
  onCode,
  onError,
  onStoreBarcode,
}: {
  onCode: (code: string) => void;
  onError: (message: string) => void;
  onStoreBarcode?: (fnsku: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const onCodeRef = useRef(onCode);
  const onErrorRef = useRef(onError);
  const onStoreBarcodeRef = useRef(onStoreBarcode);
  const [ready, setReady] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [zoomRange, setZoomRange] = useState<ZoomRange | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [focusRing, setFocusRing] = useState<{ x: number; y: number } | null>(null);
  const [target, setTarget] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  onCodeRef.current = onCode;
  onErrorRef.current = onError;
  onStoreBarcodeRef.current = onStoreBarcode;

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
    const frame = document.createElement('canvas');
    let stopped = false;
    let stopCamera: (() => void) | undefined;
    let stream: MediaStream | null = null;
    let detector: NativeDetector | null = null;
    let reader: 'pending' | 'native' | 'wasm' | 'js' = 'pending';
    let inFlight = false;
    let jsReader: BrowserMultiFormatReader | null = null;
    const nativeCtor = (window as unknown as { BarcodeDetector?: unknown }).BarcodeDetector;
    if (typeof nativeCtor !== 'function') void warmWasmBarcode();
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

    const syncTarget = () => {
      const next = visibleBarcodeTarget(video.videoWidth, video.videoHeight, video.clientWidth, video.clientHeight);
      setTarget(next);
    };
    const onMedia = () => {
      bindTrack(true);
      syncTarget();
    };
    video.addEventListener('loadedmetadata', onMedia);
    video.addEventListener('loadeddata', onMedia);
    video.addEventListener('playing', onMedia);
    const resize = new ResizeObserver(syncTarget);
    resize.observe(video);

    const accept = (text: string) => {
      if (stopped) return false;
      const fnsku = normalizeAmazonFnsku(text);
      if (fnsku) {
        stopped = true;
        stopCamera?.();
        onStoreBarcodeRef.current?.(fnsku);
        return true;
      }
      const digits = retailDigits(text);
      if (!digits) return false;
      stopped = true;
      stopCamera?.();
      onCodeRef.current(digits);
      return true;
    };

    const scanFrame = () => {
      if (stopped || reader === 'pending' || video.readyState < 2 || inFlight) return;
      if (reader === 'native' && detector) {
        inFlight = true;
        void detector.detect(video).then((hits) => {
          if (stopped) return;
          for (const hit of hits) {
            if (hit.rawValue && accept(hit.rawValue)) return;
          }
        }).catch(() => {
          // Stay on the native reader. A missed frame is not a reason to switch engines.
        }).finally(() => {
          inFlight = false;
        });
        return;
      }
      const image = drawCenterSquare(video, frame);
      if (!image) return;
      if (reader === 'wasm') {
        inFlight = true;
        void readWasmBarcode(image).then((text) => {
          if (text) accept(text);
        }).catch(() => {
          reader = 'js';
        }).finally(() => {
          inFlight = false;
        });
        return;
      }
      if (!jsReader) {
        const hints = new Map<DecodeHintType, unknown>();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, RETAIL_FORMATS);
        hints.set(DecodeHintType.TRY_HARDER, true);
        jsReader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 100 });
      }
      try {
        accept(jsReader.decodeFromCanvas(frame).getText());
      } catch {
        // This frame has no retail barcode yet.
      }
    };

    const timer = window.setInterval(scanFrame, 110);
    stopCamera = () => {
      window.clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
    };

    void nativeOneDDetector().then(async (next) => {
      if (stopped) return;
      if (next) {
        detector = next;
        reader = 'native';
        return;
      }
      reader = await warmWasmBarcode() ? 'wasm' : 'js';
    });

    navigator.mediaDevices.getUserMedia({ video: BARCODE_CAMERA_VIDEO, audio: false }).then((next) => {
      if (stopped) {
        next.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = next;
      video.srcObject = next;
      void video.play().catch(() => undefined);
      bindTrack(true);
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
      resize.disconnect();
      const track = trackRef.current;
      if (track) {
        track.onunmute = null;
        const range = readCameraCapabilities(track).zoom;
        if (range) void applyZoom(track, zoomStops(range).wide);
        void applyTorch(track, false);
      }
      clearPolls();
      trackRef.current = null;
      if (video.srcObject instanceof MediaStream) {
        video.srcObject.getTracks().forEach((track) => track.stop());
        video.srcObject = null;
      }
      video.pause();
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
        <button type="button" onClick={toggleZoom} style={{ ...flashButton, left: 'calc(12px + env(safe-area-inset-left))', right: 'auto' }}>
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
      {target ? (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: target.left,
            top: target.top,
            width: target.width,
            height: target.height,
            border: '2px solid rgba(255,255,255,0.92)',
            borderRadius: 16,
            boxShadow: '0 0 0 999px rgba(0,0,0,0.28)',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        />
      ) : null}
    </>
  );
}

const flashButton: CSSProperties = {
  position: 'absolute',
  top: 'calc(12px + env(safe-area-inset-top))',
  right: 'calc(56px + env(safe-area-inset-right))',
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
