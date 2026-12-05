import { LABEL_PHOTO_LONG_EDGE, LABEL_PHOTO_QUALITY } from '@/lib/scan/sharpestFrame';

/** Long edge for OCR. Large shots shrink to it. Small screenshots grow to it. */
export function ocrTargetSize(width: number, height: number): { width: number; height: number } {
  const edge = Math.max(width, height);
  if (!edge) return { width: 1, height: 1 };
  const scale = LABEL_PHOTO_LONG_EDGE / edge;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function isHeic(file: File): boolean {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return type.includes('heic') || type.includes('heif') || name.endsWith('.heic') || name.endsWith('.heif');
}

async function heicToJpegBlob(file: File): Promise<Blob> {
  const heic2any = (await import('heic2any')).default;
  const converted = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
  return Array.isArray(converted) ? converted[0] : converted;
}

async function decodeBitmap(blob: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    return await createImageBitmap(blob);
  }
}

function bitmapToJpeg(bitmap: ImageBitmap): string {
  const target = ocrTargetSize(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = target.width;
  canvas.height = target.height;
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close?.();
    throw new Error('Could not prepare that photo.');
  }
  context.drawImage(bitmap, 0, 0, target.width, target.height);
  bitmap.close?.();
  return canvas.toDataURL('image/jpeg', LABEL_PHOTO_QUALITY);
}

/** Turn a library photo into the JPEG the shared label reader already accepts. */
export async function fileToOcrJpeg(file: File): Promise<string> {
  if (isHeic(file)) {
    try {
      return bitmapToJpeg(await decodeBitmap(file));
    } catch {
      return bitmapToJpeg(await decodeBitmap(await heicToJpegBlob(file)));
    }
  }
  return bitmapToJpeg(await decodeBitmap(file));
}
