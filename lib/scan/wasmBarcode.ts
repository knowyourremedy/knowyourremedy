import { prepareZXingModule, readBarcodes, type ReaderOptions } from 'zxing-wasm/reader';

const WASM_URL = '/wasm/zxing_reader.wasm';

const READER_OPTIONS: ReaderOptions = {
  formats: ['UPC-A', 'UPC-E', 'EAN-13', 'EAN-8', 'Code128', 'ITF'],
  tryRotate: true,
  tryHarder: true,
  tryInvert: true,
  tryDownscale: true,
  maxNumberOfSymbols: 1,
};

let warm: Promise<boolean> | null = null;

function locateWasm(path: string, prefix: string): string {
  if (path.endsWith('.wasm')) return WASM_URL;
  return `${prefix}${path}`;
}

/** Load the reader from this site before the first camera frame. */
export function warmWasmBarcode(): Promise<boolean> {
  if (warm) return warm;
  warm = prepareZXingModule({
    overrides: { locateFile: locateWasm },
    fireImmediately: true,
  }).then(() => true).catch((err: unknown) => {
    warm = null;
    console.error('wasm barcode failed', err instanceof Error ? err.message : 'unknown');
    return false;
  });
  return warm;
}

export async function readWasmBarcode(image: ImageData): Promise<string | null> {
  const ready = await warmWasmBarcode();
  if (!ready) return null;
  const hits = await readBarcodes(image, READER_OPTIONS);
  const hit = hits.find((item) => item.isValid && item.text);
  return hit?.text ?? null;
}
