import { instantGradeFromLines } from '../lib/scan/instantGrade';
import { INSTANT_GRADE_PHOTO_ERROR, instantGradePhotosReady } from '../lib/scan/instantGradePhotos';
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

const photo = new File([Uint8Array.from([1, 2, 3])], 'shot.jpg', { type: 'image/jpeg' });
const empty = new File([], 'empty.jpg', { type: 'image/jpeg' });
if (!instantGradePhotosReady(photo, photo, photo)) throw new Error('three screenshots were refused');
if (instantGradePhotosReady(null, photo, photo)) throw new Error('a missing front was accepted');
if (instantGradePhotosReady(photo, empty, photo)) throw new Error('an empty ingredients file was accepted');
if (instantGradePhotosReady(photo, photo, null)) throw new Error('a missing facts photo was accepted');
if (INSTANT_GRADE_PHOTO_ERROR !== 'Add all 3 photos') throw new Error(INSTANT_GRADE_PHOTO_ERROR);

console.log('screenshot grade checks ok');
