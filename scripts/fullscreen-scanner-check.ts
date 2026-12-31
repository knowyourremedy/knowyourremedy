import { barcodeCenterCrop, visibleBarcodeTarget } from '../lib/scan/cameraControls';

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

const crop = barcodeCenterCrop(1920, 1080);
assert(crop.sw === 864 && crop.sh === 864, 'decode square stays 80% of the short side');
assert(crop.sx === 528 && crop.sy === 108, 'decode square stays centered');
assert(crop.dw === 864 && crop.dh === 864, 'decode square stays under the 960px cap at 1080');

const wide = barcodeCenterCrop(1280, 720);
assert(wide.dw <= 960 && wide.dh <= 960, 'decode output stays capped at 960');

const portraitView = visibleBarcodeTarget(1920, 1080, 390, 844);
assert(portraitView != null, 'portrait preview still maps the decode square');
assert(portraitView!.left >= 0 && portraitView!.top >= 0, 'target stays inside the preview');
assert(portraitView!.left + portraitView!.width <= 390.5, 'target width stays inside the preview');
assert(portraitView!.top + portraitView!.height <= 844.5, 'target height stays inside the preview');

const same = visibleBarcodeTarget(1080, 1920, 390, 844);
assert(same != null && same.width > 200 && same.height > 200, 'portrait camera frame maps a usable target');

console.log('fullscreen-scanner-check: ok');
