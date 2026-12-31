import type { ContainerShape } from '@/lib/scan/cabinetShelves';

const SHAPES = new Set<ContainerShape>(['bottle', 'box', 'pouch', 'blister', 'jar', 'tube', 'spray', 'dropper']);

export function readPackageShape(value: unknown): ContainerShape | null {
  return typeof value === 'string' && SHAPES.has(value as ContainerShape) ? value as ContainerShape : null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('photo'));
    image.src = src;
  });
}

/** Guess a cabinet package from an unmatched Instant Grade front photo. */
export async function packageShapeFromPhoto(src: string): Promise<ContainerShape | null> {
  if (!src || typeof document === 'undefined') return null;
  try {
    const image = await loadImage(src);
    const width = 80;
    const height = Math.max(1, Math.round((image.height / Math.max(image.width, 1)) * width));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height).data;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    let count = 0;
    const dark: boolean[] = [];
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        const lum = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
        const solid = pixels[i + 3] > 40 && lum < 235;
        dark.push(solid);
        if (!solid) continue;
        count += 1;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
    if (count < 40 || maxX <= minX || maxY <= minY) return null;
    const boxW = maxX - minX + 1;
    const boxH = maxY - minY + 1;
    const ratio = boxW / boxH;
    let circles = 0;
    for (let y = minY + 2; y < maxY - 2; y += 3) {
      for (let x = minX + 2; x < maxX - 2; x += 3) {
        const i = (y * width + x) * 4;
        const lum = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
        if (lum > 210) circles += 1;
      }
    }
    if (circles > 18 && ratio > 0.35 && ratio < 0.7) return 'blister';
    if (ratio < 0.38) return 'tube';
    if (ratio > 0.92) return 'box';
    const topBand = bandWidth(dark, width, minX, maxX, minY, Math.min(maxY, minY + Math.round(boxH * 0.18)));
    const midBand = bandWidth(dark, width, minX, maxX, minY + Math.round(boxH * 0.42), minY + Math.round(boxH * 0.62));
    if (topBand > 0 && midBand > 0 && topBand < midBand * 0.72) return 'bottle';
    if (ratio > 0.72 && boxH < boxW * 1.15) return 'jar';
    if (ratio >= 0.48 && ratio <= 0.86) return 'pouch';
    return 'bottle';
  } catch {
    return null;
  }
}

function bandWidth(dark: boolean[], width: number, minX: number, maxX: number, y0: number, y1: number): number {
  let widest = 0;
  for (let y = y0; y <= y1; y += 1) {
    let left = -1;
    let right = -1;
    for (let x = minX; x <= maxX; x += 1) {
      if (!dark[y * width + x]) continue;
      if (left < 0) left = x;
      right = x;
    }
    if (left >= 0) widest = Math.max(widest, right - left + 1);
  }
  return widest;
}
