/**
 * Pick the sharpest JPEG from a short burst of the live camera.
 * Scoring uses the center of the frame so a busy background does not win.
 */

const SCORE_WIDTH = 280;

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

function frameJpeg(video: HTMLVideoElement, canvas: HTMLCanvasElement): { url: string; score: number } | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) return null;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  const scale = Math.min(1, 480 / video.videoWidth);
  const width = Math.max(1, Math.round(video.videoWidth * scale));
  const height = Math.max(1, Math.round(video.videoHeight * scale));
  canvas.width = width;
  canvas.height = height;
  context.drawImage(video, 0, 0, width, height);
  const url = canvas.toDataURL('image/jpeg', 0.6);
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
