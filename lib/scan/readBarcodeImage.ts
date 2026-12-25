import { BrowserMultiFormatReader } from '@zxing/browser';
import { fileToOcrJpeg } from '@/lib/scan/prepareUpload';
import { readWasmBarcode } from '@/lib/scan/wasmBarcode';

async function imageDataFromJpeg(dataUrl: string): Promise<ImageData> {
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not read that image.');
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

/** Read one barcode from a photo or screenshot. More than one code is an error. */
export async function readBarcodeFromImage(file: File): Promise<{ code: string } | { error: string }> {
  let dataUrl = '';
  try {
    dataUrl = await fileToOcrJpeg(file);
  } catch {
    return { error: 'That photo could not be read.' };
  }
  try {
    const pixels = await imageDataFromJpeg(dataUrl);
    const wasm = await readWasmBarcode(pixels);
    if (wasm) return { code: wasm };
  } catch {
    // Fall through to the browser reader.
  }
  try {
    const reader = new BrowserMultiFormatReader();
    const result = await reader.decodeFromImageUrl(dataUrl);
    const text = result.getText();
    if (text) return { code: text };
  } catch {
    return { error: 'No barcode was found in that image. Use one barcode per photo.' };
  }
  return { error: 'No barcode was found in that image. Use one barcode per photo.' };
}
