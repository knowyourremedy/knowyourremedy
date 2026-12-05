import { instantGradeFromLines } from '../lib/scan/instantGrade';
import { LABEL_PHOTO_LONG_EDGE } from '../lib/scan/sharpestFrame';
import { ocrTargetSize } from '../lib/scan/prepareUpload';

const phone = ocrTargetSize(1170, 2532);
const phoneEdge = Math.max(phone.width, phone.height);
if (phoneEdge !== LABEL_PHOTO_LONG_EDGE) throw new Error(`large screenshot edge ${phoneEdge}`);

const thumb = ocrTargetSize(320, 180);
const thumbEdge = Math.max(thumb.width, thumb.height);
if (thumbEdge !== LABEL_PHOTO_LONG_EDGE) throw new Error(`small screenshot was not upscaled ${thumbEdge}`);

const lines = ['Gelatin', 'Glycerin', 'Purified water'];
const fromCamera = instantGradeFromLines(lines);
const fromScreenshot = instantGradeFromLines(lines);
if (fromCamera.verdict !== fromScreenshot.verdict || fromCamera.verdict !== 'clean') {
  throw new Error(`grade diverged ${fromCamera.verdict} ${fromScreenshot.verdict}`);
}
const retail = instantGradeFromLines([
  'Sucrose',
  'Pectin',
  'Vegetable oil (with carnauba wax)',
]);
if (retail.verdict !== 'avoid' || !retail.graded) throw new Error(`retail panel ${retail.verdict}`);

console.log('screenshot grade checks ok');
