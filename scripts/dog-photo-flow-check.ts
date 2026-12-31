import { readFileSync } from 'node:fs';
import {
  DOG_FACTS_PANEL_LABEL,
  DOG_HUMAN_PRODUCT_BODY,
  DOG_HUMAN_PRODUCT_TITLE,
  DOG_SCREENSHOT_FACTS_HINT,
  DOG_SCREENSHOT_FACTS_LABEL,
  DOG_SCREENSHOT_SUBTITLE,
  HUMAN_FACTS_PANEL_LABEL,
  HUMAN_SCREENSHOT_SUBTITLE,
  factsCaptureHeading,
  factsPanelLabel,
  screenshotFactsPhoto,
  screenshotUploadReady,
} from '../lib/scan/instantGradePhotoCopy';
import { instantGradePhotosReady } from '../lib/scan/instantGradePhotos';

function assert(condition: unknown, message: string) {
  if (!condition) throw new Error(message);
}

assert(screenshotUploadReady(true, 'front', 'ingredients', ''), 'dog screenshots should be ready with front and ingredients');
assert(screenshotUploadReady(true, 'front', 'ingredients', 'facts'), 'dog screenshots should stay ready with a third shot');
assert(!screenshotUploadReady(true, 'front', '', ''), 'dog screenshots still need ingredients');
assert(!screenshotUploadReady(true, '', 'ingredients', ''), 'dog screenshots still need the front');
assert(!screenshotUploadReady(false, 'front', 'ingredients', ''), 'human screenshots still need all 3');
assert(screenshotUploadReady(false, 'front', 'ingredients', 'facts'), 'human screenshots should be ready with all 3');
assert(screenshotFactsPhoto(true, '') === null, 'dog onReady should pass missing facts as null');
assert(screenshotFactsPhoto(true, 'facts') === 'facts', 'dog onReady should keep a provided facts shot');
assert(screenshotFactsPhoto(false, 'facts') === 'facts', 'human onReady should keep the facts shot');

assert(factsCaptureHeading(true, false) === '3. Guaranteed Analysis & feeding directions', 'dog camera step 3 heading');
assert(factsCaptureHeading(true, true) === 'Guaranteed Analysis & feeding directions', 'dog retake heading');
assert(factsCaptureHeading(false, false) === '3. Supplement or Drug Facts panel', 'human camera step 3 heading changed');
assert(factsCaptureHeading(false, true) === 'Supplement or Drug Facts panel', 'human retake heading changed');
assert(factsPanelLabel(true) === DOG_FACTS_PANEL_LABEL, 'dog review and result facts label');
assert(factsPanelLabel(false) === HUMAN_FACTS_PANEL_LABEL, 'human review and result facts label changed');
assert(DOG_SCREENSHOT_SUBTITLE === 'Add the front and ingredients. The 3rd is optional.', 'dog screenshot subtitle');
assert(HUMAN_SCREENSHOT_SUBTITLE === 'Add all 3 screenshots.', 'human screenshot subtitle changed');
assert(DOG_SCREENSHOT_FACTS_LABEL === 'Guaranteed Analysis & feeding directions (optional)', 'dog screenshot facts label');
assert(DOG_SCREENSHOT_FACTS_HINT === 'If the package shows them', 'dog screenshot facts hint');
assert(DOG_HUMAN_PRODUCT_TITLE === 'This is a human product', 'dog human-product title');
assert(DOG_HUMAN_PRODUCT_BODY === 'This is a human product. Dog profiles grade dog treats, medicines and supplements.', 'dog human-product body');

const photo = new File([Uint8Array.from([1, 2, 3])], 'shot.jpg', { type: 'image/jpeg' });
assert(instantGradePhotosReady(photo, photo, photo), 'human inbox still requires all 3 photos');
assert(!instantGradePhotosReady(photo, photo, null), 'human inbox accepted a missing facts photo');

const flow = readFileSync('components/scan/InstantGradeFlow.tsx', 'utf8');
const preview = readFileSync('components/scan/ScanPreviewApp.tsx', 'utf8');
const readLabel = readFileSync('app/api/read-label/route.ts', 'utf8');
const dogInbox = readFileSync('app/api/dog/instant-grade/route.ts', 'utf8');

assert(flow.includes("const DOG_FACTS_DIRECTION = 'Amounts & feeding directions (if shown).';"), 'dog facts direction changed');
assert(flow.includes("allowSkip={(dogMode && step === 'facts') || (!dogMode && step === 'ingredients')}"), 'dog step 3 Skip was removed');
assert(flow.includes('Already in the Drug Facts photo? Skip'), 'human Drug Facts skip copy is missing');
assert(flow.includes('factsCaptureHeading(dogMode, false)'), 'camera headings are not using the dog/human helper');
assert(flow.includes('factsPanelLabel(dogMode)'), 'review or result facts labels are not using the helper');
assert(flow.includes('HUMAN_SCREENSHOT_SUBTITLE'), 'human screenshot subtitle is missing from the flow');
assert(flow.includes("slot.label"), 'human screenshot slot labels were removed');
assert(flow.includes("'Supplement or Drug Facts panel'"), 'human facts slot label was removed');
assert(flow.includes("'The facts box'"), 'human facts slot hint was removed');
assert(flow.includes('humanProduct'), 'dog photo flow does not show the human-product card');
assert(flow.includes('DOG_HUMAN_PRODUCT_BODY'), 'dog photo flow does not use the updated human-product body');
assert(!flow.includes('Dog profiles grade dog medicines and supplements.'), 'old dog human-product copy is still in InstantGradeFlow');
assert(!preview.includes('Dog profiles grade dog medicines and supplements.'), 'old dog human-product copy is still in ScanPreviewApp');
assert((preview.match(/Dog profiles grade dog treats, medicines and supplements\./g) ?? []).length === 3, 'ScanPreviewApp human-product copy was not updated in all 3 places');
assert(flow.includes("if (photos.facts) body.set('supplement'"), 'readLabel no longer treats facts as optional');
assert(flow.includes("if (photos.facts) body.set('facts'"), 'savePrivateInbox no longer treats facts as optional');
assert(readLabel.includes('supplementFile ? await dataUrl(supplementFile) : \'\''), 'read-label no longer accepts a missing facts photo');
assert(dogInbox.includes("photoFile(form.get('facts'))"), 'dog inbox no longer reads an optional facts photo');
assert(dogInbox.includes('if (!file || !bytes) continue;'), 'dog inbox no longer skips a missing facts photo');

console.log('dog photo flow checks ok');
