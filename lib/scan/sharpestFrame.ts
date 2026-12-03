/**
 * Pick the sharpest JPEG from a short burst of the live camera.
 * Scoring uses the center of the frame so a busy background does not win.
 */

const SCORE_WIDTH = 280;
export const LABEL_PHOTO_LONG_EDGE = 1600;
export const LABEL_PHOTO_QUALITY = 0.82;

export function labelPhotoSize(width: number, height: number, longEdge = LABEL_PHOTO_LONG_EDGE): { width: number; height: number } {
  const edge = Math.max(width, height);
  if (!edge) return { width: 1, height: 1 };
  const scale = edge > longEdge ? longEdge / edge : 1;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function grayAt(data: Uint8ClampedArray, index: number): number {
  const offset = index * 4;
  return data[offset] * 0.299 + data[offset + 1] * 0.587 + data[offset + 2] * 0.114;
}

export function laplacianVariance(data: Uint8ClampedArray, width: number, height: number): number {
  let sum = 0;
  let sumSq = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const index = y * width + x;
      const lap = grayAt(data, index - width) + grayAt(data, index - 1) + grayAt(data, index + 1) + grayAt(data, index + width) - 4 * grayAt(data, index);
      sum += lap;
      sumSq += lap * lap;
      count += 1;
    }
  }
  if (count === 0) return 0;
  const mean = sum / count;
  return sumSq / count - mean * mean;
}

function deliveryJpeg(video: HTMLVideoElement): string {
  const size = labelPhotoSize(video.videoWidth, video.videoHeight);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) return '';
  context.drawImage(video, 0, 0, size.width, size.height);
  return canvas.toDataURL('image/jpeg', LABEL_PHOTO_QUALITY);
}

function frameJpeg(video: HTMLVideoElement, canvas: HTMLCanvasElement): { url: string; score: number } | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return null;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  const url = deliveryJpeg(video);
  if (!url) return null;
  const scale = Math.min(1, 480 / video.videoWidth);
  const width = Math.max(1, Math.round(video.videoWidth * scale));
  const height = Math.max(1, Math.round(video.videoHeight * scale));
  canvas.width = width;
  canvas.height = height;
  context.drawImage(video, 0, 0, width, height);
  const cropWidth = width * 0.56;
  const cropHeight = height * 0.56;
  const scoreWidth = Math.min(SCORE_WIDTH, width);
  const scoreHeight = Math.max(1, Math.round(scoreWidth * (cropHeight / cropWidth)));
  const scoreCanvas = document.createElement('canvas');
  scoreCanvas.width = scoreWidth;
  scoreCanvas.height = scoreHeight;
  const scoreContext = scoreCanvas.getContext('2d', { willReadFrequently: true });
  if (!scoreContext) return { url, score: 0 };
  scoreContext.drawImage(
    canvas,
    (width - cropWidth) / 2,
    (height - cropHeight) / 2,
    cropWidth,
    cropHeight,
    0,
    0,
    scoreWidth,
    scoreHeight,
  );
  const pixels = scoreContext.getImageData(0, 0, scoreWidth, scoreHeight);
  return { url, score: laplacianVariance(pixels.data, scoreWidth, scoreHeight) };
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sharpestFrame(video: HTMLVideoElement): Promise<string> {
  const canvas = document.createElement('canvas');
  const first = frameJpeg(video, canvas);
  if (!first) return '';
  let best = first;
  for (let index = 1; index < 6; index += 1) {
    await wait(75);
    const next = frameJpeg(video, canvas);
    if (!next) break;
    if (next.score > best.score) best = next;
  }
  return best.url;
}

/** Shrink a photo that is already captured so an upload stays under the request limit. */
export function compressLabelPhoto(dataUrl: string): Promise<string> {
  if (!dataUrl.startsWith('data:image/') || typeof Image === 'undefined') return Promise.resolve(dataUrl);
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const size = labelPhotoSize(image.naturalWidth, image.naturalHeight);
      const alreadyFit = size.width === image.naturalWidth && size.height === image.naturalHeight && dataUrl.length < 1_200_000;
      if (alreadyFit) {
        resolve(dataUrl);
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = size.width;
      canvas.height = size.height;
      const context = canvas.getContext('2d');
      if (!context) {
        resolve(dataUrl);
        return;
      }
      context.drawImage(image, 0, 0, size.width, size.height);
      resolve(canvas.toDataURL('image/jpeg', LABEL_PHOTO_QUALITY));
    };
    image.onerror = () => resolve(dataUrl);
    image.src = dataUrl;
  });
}
