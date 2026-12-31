/**
 * Shared camera controls for the barcode scanner and instant-grade photos.
 * Torch, focus, and exposure are non-standard track constraints.
 */

type TorchCaps = { torch?: boolean };
type FocusCaps = { focusMode?: string[] };
type ExposureCaps = { exposureMode?: string[] };
type PointCaps = { pointsOfInterest?: boolean };
type ZoomCaps = { zoom?: { min?: number; max?: number } };

export type ZoomRange = { min: number; max: number };

export type CameraCapabilities = {
  torch: boolean;
  focusModes: string[];
  exposureModes: string[];
  pointsOfInterest: boolean;
  zoom: ZoomRange | null;
};

export const REAR_CAMERA_VIDEO = {
  facingMode: { ideal: 'environment' },
  width: { ideal: 1280 },
  height: { ideal: 720 },
};

/** Barcode scans ask for more pixels. Instant-grade photos stay on REAR_CAMERA_VIDEO. */
export const BARCODE_CAMERA_VIDEO = {
  facingMode: { ideal: 'environment' },
  width: { ideal: 1920 },
  height: { ideal: 1080 },
};

/** Visible part of the barcode decode square after object-fit: cover. */
export function visibleBarcodeTarget(
  videoWidth: number,
  videoHeight: number,
  viewWidth: number,
  viewHeight: number,
): { left: number; top: number; width: number; height: number } | null {
  if (!videoWidth || !videoHeight || !viewWidth || !viewHeight) return null;
  const crop = barcodeCenterCrop(videoWidth, videoHeight);
  const scale = Math.max(viewWidth / videoWidth, viewHeight / videoHeight);
  const offsetX = (videoWidth * scale - viewWidth) / 2;
  const offsetY = (videoHeight * scale - viewHeight) / 2;
  const left = crop.sx * scale - offsetX;
  const top = crop.sy * scale - offsetY;
  const right = (crop.sx + crop.sw) * scale - offsetX;
  const bottom = (crop.sy + crop.sh) * scale - offsetY;
  const visLeft = Math.max(0, left);
  const visTop = Math.max(0, top);
  const visRight = Math.min(viewWidth, right);
  const visBottom = Math.min(viewHeight, bottom);
  if (visRight - visLeft < 1 || visBottom - visTop < 1) return null;
  return {
    left: visLeft,
    top: visTop,
    width: visRight - visLeft,
    height: visBottom - visTop,
  };
}

/** Square center of a frame, large enough for a barcode held sideways, scaled so the long edge stays readable. */
export function barcodeCenterCrop(width: number, height: number): {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dw: number;
  dh: number;
} {
  const side = Math.max(1, Math.round(Math.min(width, height) * 0.8));
  const sw = Math.min(width, side);
  const sh = Math.min(height, side);
  const longEdge = Math.max(sw, sh);
  const scale = longEdge > 960 ? 960 / longEdge : 1;
  return {
    sx: Math.round((width - sw) / 2),
    sy: Math.round((height - sh) / 2),
    sw,
    sh,
    dw: Math.max(1, Math.round(sw * scale)),
    dh: Math.max(1, Math.round(sh * scale)),
  };
}

function capabilityBag(track: MediaStreamTrack): TorchCaps & FocusCaps & ExposureCaps & PointCaps & ZoomCaps {
  const read = track.getCapabilities?.();
  if (!read || typeof read !== 'object') return {};
  return read as TorchCaps & FocusCaps & ExposureCaps & PointCaps & ZoomCaps;
}

function zoomRange(value: ZoomCaps['zoom']): ZoomRange | null {
  const min = Number(value?.min);
  const max = Number(value?.max);
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= 1) return null;
  return { min, max };
}

export function readCameraCapabilities(track: MediaStreamTrack): CameraCapabilities {
  const caps = capabilityBag(track);
  return {
    torch: caps.torch === true,
    focusModes: Array.isArray(caps.focusMode) ? caps.focusMode.filter((mode) => typeof mode === 'string') : [],
    exposureModes: Array.isArray(caps.exposureMode) ? caps.exposureMode.filter((mode) => typeof mode === 'string') : [],
    pointsOfInterest: caps.pointsOfInterest === true,
    zoom: zoomRange(caps.zoom),
  };
}

export function zoomStops(range: ZoomRange): { wide: number; tight: number } {
  return {
    wide: Math.max(1, range.min),
    tight: Math.min(2, range.max),
  };
}

export function formatZoom(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${text}×`;
}

export function torchSupported(track: MediaStreamTrack): boolean {
  return readCameraCapabilities(track).torch;
}

export async function applyZoom(track: MediaStreamTrack, value: number): Promise<boolean> {
  try {
    await track.applyConstraints({ advanced: [{ zoom: value } as MediaTrackConstraintSet] });
    return true;
  } catch {
    return false;
  }
}

export async function applyTorch(track: MediaStreamTrack, on: boolean): Promise<boolean> {
  try {
    await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
    return true;
  } catch {
    return false;
  }
}

export async function prepareCameraTrack(track: MediaStreamTrack): Promise<void> {
  const caps = readCameraCapabilities(track);
  const constraint: Record<string, string> = {};
  if (caps.focusModes.includes('continuous')) constraint.focusMode = 'continuous';
  if (caps.exposureModes.includes('continuous')) constraint.exposureMode = 'continuous';
  if (Object.keys(constraint).length === 0) return;
  try {
    await track.applyConstraints({ advanced: [constraint as MediaTrackConstraintSet] });
  } catch {
    // The browser reported a mode it then refused. Leave the camera as it opened.
  }
}

export function normalizedVideoPoint(
  video: HTMLVideoElement,
  clientX: number,
  clientY: number,
): { x: number; y: number } | null {
  const rect = video.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const frameWidth = video.videoWidth || rect.width;
  const frameHeight = video.videoHeight || rect.height;
  const elementAspect = rect.width / rect.height;
  const frameAspect = frameWidth / frameHeight;
  let displayWidth = rect.width;
  let displayHeight = rect.height;
  let offsetX = 0;
  let offsetY = 0;
  if (frameAspect > elementAspect) {
    displayWidth = rect.height * frameAspect;
    offsetX = (displayWidth - rect.width) / 2;
  } else if (frameAspect < elementAspect) {
    displayHeight = rect.width / frameAspect;
    offsetY = (displayHeight - rect.height) / 2;
  }
  const x = Math.min(1, Math.max(0, (clientX - rect.left + offsetX) / displayWidth));
  const y = Math.min(1, Math.max(0, (clientY - rect.top + offsetY) / displayHeight));
  return { x, y };
}

export async function focusAt(track: MediaStreamTrack, x: number, y: number): Promise<void> {
  const caps = readCameraCapabilities(track);
  const constraint: Record<string, unknown> = {};
  if (caps.pointsOfInterest) constraint.pointsOfInterest = [{ x, y }];
  if (caps.focusModes.includes('single-shot')) constraint.focusMode = 'single-shot';
  if (Object.keys(constraint).length === 0) return;
  try {
    await track.applyConstraints({ advanced: [constraint as MediaTrackConstraintSet] });
  } catch {
    // The phone refused the focus lock. Leave the current focus mode.
  }
}
