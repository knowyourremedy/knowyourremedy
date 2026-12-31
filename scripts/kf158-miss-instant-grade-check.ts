import { readFileSync } from 'node:fs';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

const app = readFileSync('components/scan/ScanPreviewApp.tsx', 'utf8');
const flow = readFileSync('components/scan/InstantGradeFlow.tsx', 'utf8');

assert(app.includes('setInstantOpen(!blockScanUntilFamilyLoads())'), 'a barcode miss does not open Instant Grade');
assert(app.includes('upc={storeBarcode ? \'\' : missCode ?? \'\'}'), 'Instant Grade no longer keeps the scanned barcode');
assert(app.includes('missNotice={Boolean(missCode) && !storeBarcode && !scopeOverride}'), 'the miss notice is not limited to a catalog miss');
assert(app.includes("query: ''"), 'Search from the miss line is not cleared');
assert(app.includes('(storeBarcode || knownOutOfScope)'), 'store stickers or out-of-scope screens were dropped');
assert(!app.includes('Looks like that barcode isn\'t registered'), 'ScanPreviewApp still renders the old miss headline');

assert(flow.includes("background: CANVAS"), 'Instant Grade capture is not on the cream page');
assert(flow.includes('borderRadius: 18'), 'the camera box lost its rounded corners');
assert(flow.includes('New barcode to us.'), 'the miss notice title is missing');
assert(flow.includes('Snap 3 photos for an instant grade'), 'the miss notice action line is missing');
assert(flow.includes('Might already be graded?'), 'the quiet search line is missing');
assert(flow.includes('Search by name'), 'Search by name is missing from the miss line');
assert(flow.includes('navigator.vibrate?.(30)'), 'the miss vibration is missing');
assert(flow.includes('prefers-reduced-motion'), 'reduced motion is not honored');
assert(flow.includes('blur(7px) brightness(0.62)'), 'the camera box blur is missing');
assert(flow.includes('Already in the Drug Facts photo? Skip'), 'the human Drug Facts skip is missing');
assert(flow.includes('ingredientsSkipped && read.inactiveLines.length === 0'), 'a skip with no inactive list can still grade');
assert(flow.includes('MISSING_INACTIVE_PROMPT'), 'the missing-ingredients retake prompt is missing');
assert(flow.includes('Snap the ingredients panel'), 'the ingredients retake action is missing');
assert(flow.includes('focusAt(track, point.x, point.y)'), 'tap-to-focus was removed');
assert(flow.includes('sharpestFrame(video)'), 'sharpest-frame capture was removed');
assert(flow.includes("key={`retake-${retake}`}"), 'retake no longer reopens the camera step');
assert(!flow.includes("position: 'fixed',\n  inset: 0,\n  zIndex: 60"), 'Instant Grade photos are still a full-screen camera');

console.log('kf158 miss instant grade check ok');
