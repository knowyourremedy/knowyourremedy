'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ChangeEvent, type CSSProperties, type MouseEvent } from 'react';
import BrandLoadingScreen from '@/components/BrandLoadingScreen';
import { ChildAgeUnknownNote, useChildAgeGuard } from '@/components/account/ChildAgeNotice';
import { labelAgeUnknown } from '@/lib/account/childAge';
import {
  VERDICT_COLORS,
  VERDICT_LABELS,
  VERDICT_SUBLINES,
  VERDICT_TYPE_COLORS,
  type Verdict,
} from '@/lib/clean-picks/verdictLabels';
import type { RatingRecord } from '@/lib/ratingRecord';
import { catalogMatchByBarcode, confidentCatalogMatch } from '@/lib/scan/catalogMatch';
import { presentRatingRecord } from '@/lib/ratings/useRatingCatalog';
import { dogProductRecord } from '@/lib/scan/dog/dogRecord';
import { dogGradeToVerdict } from '@/lib/scan/dog/dogRecord';
import { gradeDogProduct } from '@/lib/scan/dog/dogGrade';
import {
  REAR_CAMERA_VIDEO,
  applyTorch,
  applyZoom,
  focusAt,
  formatZoom,
  normalizedVideoPoint,
  prepareCameraTrack,
  readCameraCapabilities,
  zoomStops,
  type ZoomRange,
} from '@/lib/scan/cameraControls';
import { compressLabelPhoto, sharpestFrame } from '@/lib/scan/sharpestFrame';
import { fileToOcrJpeg } from '@/lib/scan/prepareUpload';
import { compressFrontThumbnail } from '@/lib/scan/frontThumbnail';
import { touchLastActive } from '@/lib/account/lastActive';
import { gradeWithConfirmedCandidate, instantGradeFromLines, normalizeIngredient, type ConfirmCandidate } from '@/lib/scan/gradeRules';
import { applyInstantDoseCheck, doseNoteForInstant, gradeDogLabelLines, parseDogDoseFromLabel } from '@/lib/scan/dog/dogGrade';
import { loadDogCatalog, dogCatalogMatch, dogProductByBarcode } from '@/lib/scan/dog/dogCatalog';
import { dogCardsForFlags, dogFlagsFromLabelLines } from '@/lib/scan/dog/dogRecord';
import { readFailureSentence, SAVED_PHOTOS_LINE, unknownSentence, unsettledSentence } from '@/lib/scan/instantGrade';
import type { InstantGradeMasterCapture } from './InstantGradeMasterPublish';
import { instantGradePanel, instantGradePhotoNote, instantGradeRecord, type InstantGradeLine } from '@/lib/scan/instantGradeRecord';
import { stripLeadingBrand } from '@/lib/scan/displayName';
import { canonicalGradeTitle } from '@/lib/scan/brandNames';
import { instantGradeTitle, type LabelTitleInput } from '@/lib/scan/labelTitle';
import { normalizeBarcode, outOfScopeReason, SCOPE_SENTENCE } from '@/lib/scan/outOfScope';
import { similarCleanOrUsable, type LabelIdentity } from '@/lib/scan/similarCatalog';
import {
  getSavedScansServerSnapshot,
  getSavedScansSnapshot,
  instantGradeResultImage,
  rememberPreviouslyScanned,
  subscribeSavedScans,
  toggleSavedScanId,
} from '@/lib/scan-preview/previewClient';
import { supabase } from '@/lib/supabase';
import PostScanProductScreen from './PostScanProductScreen';
import {
  DOG_HUMAN_PRODUCT_BODY,
  DOG_HUMAN_PRODUCT_TITLE,
  DOG_SCREENSHOT_FACTS_HINT,
  DOG_SCREENSHOT_FACTS_LABEL,
  DOG_SCREENSHOT_SUBTITLE,
  HUMAN_SCREENSHOT_SUBTITLE,
  factsCaptureHeading,
  factsPanelLabel,
  screenshotFactsPhoto,
  screenshotUploadReady,
} from '@/lib/scan/instantGradePhotoCopy';

const GREEN = '#2d4a3e';
const DOG_BLUE = '#46627a';
const CANVAS = '#f1ece2';
const INK = '#1a2e27';
const MUTED = '#5c665f';
const MISS_NOTICE_MS = 1500;
const DRUG_FACTS_SKIP = 'Already in the Drug Facts photo? Skip';
const MISSING_INACTIVE_PROMPT = 'We couldn\'t find the inactive ingredients in that photo. Snap the ingredients panel.';

const FRONT_DIRECTION = 'Take a clear photo of the front of the package so we can see the product name and brand.';
const INGREDIENTS_DIRECTION = 'Take a clear photo of the Other / Inactive ingredients panel — the full ingredient list.';
const FACTS_DIRECTION = 'Take a clear photo of the Supplement or Drug Facts panel — the facts box.';
const DOG_INGREDIENTS_DIRECTION = 'Take a clear photo of the Ingredients list.';
const DOG_FACTS_DIRECTION = 'Amounts & feeding directions (if shown).';
const REVIEW_LINE = 'Instant grade is for this scan only. It will not be added to the public catalog.';
const FOUND_LINE = 'You can find this in Previously scanned. It will not be added to the public catalog.';
const CAMERA_ERROR = 'The camera could not be opened. Allow camera access in your browser settings and try again.';
const PHOTO_PROMPT = 'Tap to take the picture.';

type Step = 'upload' | 'front' | 'ingredients' | 'facts' | 'review' | 'result';

type Photos = {
  front: string;
  ingredients: string;
  facts: string | null;
};

async function authHeader(): Promise<HeadersInit | null> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return null;
  return { Authorization: `Bearer ${token}` };
}

function dataUrlToFile(dataUrl: string, name: string): File {
  const [meta, body] = dataUrl.split(',');
  const type = /data:(.*?);/.exec(meta)?.[1] || 'image/jpeg';
  const binary = atob(body ?? '');
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new File([bytes], name, { type });
}

type ReadOutcome =
  | { status: 'ok'; linkRef: string; read: LabelIdentity & LabelTitleInput & {
    inactiveLines: string[];
    unclear: string[];
    outOfScope: boolean;
    outOfScopeCategory: string;
    species: '' | 'dog' | 'human';
    directions: string;
  } }
  | { status: 'upload' | 'network' | 'empty' | 'limit' };

function photosForRead(photos: Photos): Photos {
  if (photos.ingredients) return photos;
  if (photos.facts) return { ...photos, ingredients: photos.facts };
  return photos;
}

async function preparedPhotos(photos: Photos): Promise<Photos> {
  const ready = photosForRead(photos);
  const [front, ingredients, facts] = await Promise.all([
    compressLabelPhoto(ready.front),
    compressLabelPhoto(ready.ingredients),
    ready.facts ? compressLabelPhoto(ready.facts) : Promise.resolve(null),
  ]);
  return { front, ingredients, facts };
}

async function readLabel(photos: Photos, headers: HeadersInit, upc: string, dogMode = false): Promise<ReadOutcome> {
  const body = new FormData();
  const frontShot = photos.front || photos.ingredients;
  body.set('barcode', upc);
  if (dogMode) body.set('dog', '1');
  body.set('front', dataUrlToFile(frontShot, 'front.jpg'));
  body.set('facts', dataUrlToFile(photos.ingredients, 'ingredients.jpg'));
  if (photos.facts) body.set('supplement', dataUrlToFile(photos.facts, 'facts.jpg'));
  let response: Response;
  try {
    response = await fetch('/api/read-label', { method: 'POST', headers, body });
  } catch {
    return { status: 'network' };
  }
  if (response.status === 413 || response.status === 408 || response.status === 504) return { status: 'upload' };
  if (response.status === 429) return { status: 'limit' };
  if (!response.ok) return { status: 'network' };
  const payload = await response.json() as {
    ok?: boolean;
    linkRef?: string;
    read?: {
      inactiveLines?: string[];
      unclear?: string[];
      productName?: string;
      category?: string;
      actives?: string[];
      brand?: string;
      form?: string;
      count?: string;
      outOfScope?: boolean;
      outOfScopeCategory?: string;
      species?: string;
      directions?: string;
    } | null;
  };
  if (!payload.ok || !payload.read) return { status: 'empty' };
  const read = payload.read;
  const parsed = {
    brand: typeof read.brand === 'string' ? read.brand : '',
    productName: typeof read.productName === 'string' ? read.productName : '',
    form: typeof read.form === 'string' ? read.form : '',
    category: typeof read.category === 'string' ? read.category : '',
    actives: Array.isArray(read.actives) ? read.actives.filter((line) => typeof line === 'string') : [],
    count: typeof read.count === 'string' ? read.count : '',
    inactiveLines: Array.isArray(read.inactiveLines) ? read.inactiveLines.filter((line) => typeof line === 'string') : [],
    unclear: Array.isArray(read.unclear) ? read.unclear.filter((line) => typeof line === 'string') : [],
    outOfScope: read.outOfScope === true,
    outOfScopeCategory: typeof read.outOfScopeCategory === 'string' ? read.outOfScopeCategory : '',
    species: (read.species === 'dog' || read.species === 'human' ? read.species : '') as '' | 'dog' | 'human',
    directions: typeof read.directions === 'string' ? read.directions : '',
  };
  const readable = Boolean(parsed.productName || parsed.inactiveLines.length > 0 || parsed.actives.length > 0 || parsed.outOfScope);
  if (!readable) return { status: 'empty' };
  return { status: 'ok', read: parsed, linkRef: typeof payload.linkRef === 'string' ? payload.linkRef : '' };
}

async function considerBarcodeLink(headers: HeadersInit, linkRef: string, masterScan = false) {
  if (!linkRef) return;
  let autoAdd = true;
  if (masterScan) {
    try {
      autoAdd = window.localStorage.getItem('kyr_master_auto_add_barcode') !== '0';
    } catch {
      autoAdd = true;
    }
  }
  try {
    await fetch('/api/barcode-link', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(masterScan ? { ref: linkRef, autoAdd } : { ref: linkRef }),
    });
  } catch {
    // The shopper still lands on the product page or the instant grade.
  }
}

async function savePrivateInbox(
  photos: Photos,
  upc: string,
  verdict: Verdict | null,
  lines: string[] | null,
  headers: HeadersInit,
  dogMode: boolean,
  meta: {
    brand: string;
    productName: string;
    unknown: string[];
    blocked: string[];
    form: string;
    packCount: string;
    category: string;
    facts: string[];
    strength: string;
    frontThumb: string;
    source: 'camera' | 'screenshot';
  },
) {
  const body = new FormData();
  body.set('upc', upc);
  body.set('verdict', verdict ?? '');
  body.set('inactiveLines', (lines ?? []).join('\n'));
  body.set('brand', meta.brand);
  body.set('productName', meta.productName);
  body.set('unknownTokens', meta.unknown.join('\n'));
  body.set('blockedTokens', meta.blocked.join('\n'));
  body.set('form', meta.form);
  body.set('packCount', meta.packCount);
  body.set('category', meta.category);
  body.set('factsLines', meta.facts.join('\n'));
  body.set('strength', meta.strength);
  body.set('frontThumb', meta.frontThumb);
  body.set('source', meta.source);
  if (photos.front) body.set('front', dataUrlToFile(photos.front, 'front.jpg'));
  body.set('ingredients', dataUrlToFile(photos.ingredients, 'ingredients.jpg'));
  if (photos.facts) body.set('facts', dataUrlToFile(photos.facts, 'facts.jpg'));
  if (dogMode) {
    body.set('profileId', window.localStorage.getItem('kyr_dog_profile_id') || window.sessionStorage.getItem('kyr_dog_profile_id') || '');
    await fetch('/api/dog/instant-grade', { method: 'POST', headers, body });
    return;
  }
  const response = await fetch('/api/instant-grade', { method: 'POST', headers, body });
  if (!response.ok) {
    console.error('instant grade inbox was not written', response.status);
  }
}

type LabelFields = {
  brand: string;
  productName: string;
  form: string;
  count: string;
  category: string;
  actives: string[];
  inactiveLines: string[];
};

export default function InstantGradeFlow({
  upc,
  catalog,
  isMaster = false,
  onClose,
  onOpenProduct,
  onCatalogMatch,
  scopeOverride = false,
  onScanAnother,
  onSearchCatalog,
  showDeals = false,
  onSeeDeal,
  entry = 'camera',
  missNotice = false,
  onSearchByName,
  onToggleSaved,
  dogMode: dogModeProp = false,
  dogWeightLbs: dogWeightProp = null,
  onDogProduct,
}: {
  upc: string;
  catalog: RatingRecord[];
  isMaster?: boolean;
  onClose: () => void;
  onOpenProduct: (id: string) => void;
  onCatalogMatch: (id: string) => void;
  scopeOverride?: boolean;
  onScanAnother?: () => void;
  onSearchCatalog?: () => void;
  showDeals?: boolean;
  onSeeDeal?: (productId: string) => void;
  entry?: 'camera' | 'screenshots';
  missNotice?: boolean;
  onSearchByName?: () => void;
  onToggleSaved?: (id: string) => boolean | 'picker';
  dogMode?: boolean;
  dogWeightLbs?: number | null;
  childGuard?: import('@/lib/account/childAge').ChildAgeGuard | null;
  onDogProduct?: (productName: string, brandName?: string) => void;
}) {
  const frozenDog = useRef({ dogMode: dogModeProp }).current;
  const dogMode = frozenDog.dogMode;
  const dogWeightLbs = dogWeightProp;
  const [step, setStep] = useState<Step>(entry === 'screenshots' ? 'upload' : 'front');
  const [doseNote, setDoseNote] = useState('');
  const [photos, setPhotos] = useState<Photos | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [readFailures, setReadFailures] = useState<string[]>([]);
  const [unknown, setUnknown] = useState<string[]>([]);
  const [unsettled, setUnsettled] = useState<string[]>([]);
  const [confirmCandidate, setConfirmCandidate] = useState<ConfirmCandidate | null>(null);
  const [sourceLines, setSourceLines] = useState<string[]>([]);
  const [sourceUnclear, setSourceUnclear] = useState<string[]>([]);
  const [scannedAt, setScannedAt] = useState('');
  const [labelTitle, setLabelTitle] = useState('');
  const [frontThumb, setFrontThumb] = useState('');
  const [panel, setPanel] = useState<InstantGradeLine[]>([]);
  const [identity, setIdentity] = useState<LabelIdentity | null>(null);
  const [gradeNote, setGradeNote] = useState('');
  const [labelFields, setLabelFields] = useState<LabelFields | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [outOfScopeCard, setOutOfScopeCard] = useState<{ category: string; productName: string } | null>(null);
  const [readMiss, setReadMiss] = useState<null | 'upload' | 'network' | 'empty' | 'limit'>(null);
  const [missingInactive, setMissingInactive] = useState(false);
  const [ingredientsSkipped, setIngredientsSkipped] = useState(false);
  const [humanProduct, setHumanProduct] = useState(false);
  const [retake, setRetake] = useState<null | 'front' | 'ingredients' | 'facts'>(null);
  const [torchOn, setTorchOn] = useState(false);
  const savedJson = useSyncExternalStore(subscribeSavedScans, getSavedScansSnapshot, getSavedScansServerSnapshot);
  const saved = savedId != null && (JSON.parse(savedJson) as string[]).includes(savedId);

  async function submit(next: Photos) {
    setBusy(true);
    setReadMiss(null);
    setMissingInactive(false);
    setHumanProduct(false);
    const photosForRead = await preparedPhotos(next).catch(() => next);
    let graded: Verdict | null = null;
    let nextPanel: InstantGradeLine[] = [];
    let blockedLines: string[] = [];
    let lines: string[] | null = null;
    let readIdentity: LabelIdentity | null = null;
    let readFields: LabelFields | null = null;
    let title = '';
    let linkRef = '';
    let gradeNoteText = '';
    let doseNoteText = '';
    let unknownTokens: string[] = [];
    let blockedTokens: string[] = [];
    const headers = await authHeader().catch(() => null);
    const thumbSource = next.front || next.ingredients;
    const thumb = await compressFrontThumbnail(thumbSource).catch(() => thumbSource);
    try {
      if (headers) {
        if (dogMode) await loadDogCatalog();
        const outcome = await readLabel(photosForRead, headers, upc, dogMode);
        if (outcome.status !== 'ok') {
          if (entry === 'screenshots') {
            try {
              await savePrivateInbox(photosForRead, upc, null, null, headers, dogMode, {
                brand: '',
                productName: '',
                unknown: [],
                blocked: [],
                form: '',
                packCount: '',
                category: '',
                facts: [],
                strength: '',
                frontThumb: thumb,
                source: 'screenshot',
              });
            } catch (err) {
              console.error('screenshot tally was not written', err instanceof Error ? err.message : 'unknown');
            }
          }
          setReadMiss(outcome.status);
          setPhotos(photosForRead);
          setBusy(false);
          setStep('result');
          return;
        }
        const read = outcome.read;
        linkRef = outcome.linkRef;
        if (read) {
          const digits = normalizeBarcode(upc);
          if (read.outOfScope && !(dogMode && (read.outOfScopeCategory === 'pet' || read.inactiveLines.length > 0 || read.actives.length > 0))) {
            if (!dogMode && read.outOfScopeCategory === 'pet' && onDogProduct) {
              onDogProduct(read.productName || 'This product', read.brand);
              setBusy(false);
              return;
            }
            setOutOfScopeCard({
              category: read.outOfScopeCategory,
              productName: read.productName,
            });
            setBusy(false);
            if (digits.length >= 8) {
              void fetch('/api/out-of-scope', {
                method: 'POST',
                headers: { ...headers, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  barcode: digits,
                  category: read.outOfScopeCategory || 'other',
                  productName: read.productName,
                  brandName: read.brand,
                }),
              }).catch(() => undefined);
            }
            return;
          }
          const readable = Boolean(read.productName || read.inactiveLines.length > 0 || read.actives.length > 0);
          if (!dogMode && ingredientsSkipped && read.inactiveLines.length === 0) {
            setMissingInactive(true);
            setPhotos(next);
            setBusy(false);
            setStep('result');
            return;
          }
          if (scopeOverride && readable && digits.length >= 8) {
            void fetch('/api/out-of-scope', {
              method: 'DELETE',
              headers: { ...headers, 'Content-Type': 'application/json' },
              body: JSON.stringify({ barcode: digits }),
            }).catch(() => undefined);
          }
          if (dogMode && (read.species === 'human' || (read.outOfScope && read.species !== 'dog' && read.outOfScopeCategory !== 'pet'))) {
            setReadMiss(null);
            setBusy(false);
            setStep('result');
            setPhotos(photosForRead);
            setHumanProduct(true);
            setUnknown([DOG_HUMAN_PRODUCT_BODY]);
            setLabelTitle(DOG_HUMAN_PRODUCT_TITLE);
            return;
          }
          const dogHit = dogMode
            ? (dogProductByBarcode(upc) ?? dogCatalogMatch({
              barcode: upc,
              brand: read.brand ?? '',
              productName: read.productName ?? '',
              form: read.form ?? '',
              count: read.count ?? '',
            }))
            : null;
          if (dogHit) {
            const record = dogProductRecord(dogHit, dogWeightLbs);
            const grade = gradeDogProduct(dogHit, dogWeightLbs);
            title = instantGradeTitle(read);
            rememberPreviouslyScanned({
              id: `dog:${dogHit.id}`,
              upc,
              at: new Date().toISOString(),
              verdict: grade === 'Not rated yet' ? null : dogGradeToVerdict(grade),
              front: thumb,
              ingredients: photosForRead.ingredients,
              facts: photosForRead.facts,
              title: record.productName,
              honestNote: grade === 'Not rated yet' ? 'Not rated yet' : record.honestNote,
            });
            setBusy(false);
            onCatalogMatch(`dog:${dogHit.id}`);
            return;
          }
          const match = dogMode ? null : (
            catalogMatchByBarcode(catalog, upc) ?? confidentCatalogMatch(catalog, {
              brand: read.brand ?? '',
              productName: read.productName ?? '',
              form: read.form ?? '',
              actives: read.actives ?? [],
              barcode: upc,
            })
          );
          if (match) {
            const shown = presentRatingRecord(match);
            title = instantGradeTitle(read);
            await considerBarcodeLink(headers, outcome.linkRef, isMaster);
            rememberPreviouslyScanned({
              id: `${upc}-${Date.now()}`,
              upc,
              at: new Date().toISOString(),
              verdict: shown.verdict,
              front: thumb,
              ingredients: photosForRead.ingredients,
              facts: photosForRead.facts,
              ...(title ? { title } : {}),
            });
            setBusy(false);
            onCatalogMatch(shown.id);
            return;
          }
          lines = read.inactiveLines;
          title = instantGradeTitle(read);
          readIdentity = {
            productName: read.productName,
            category: read.category,
            actives: read.actives,
            form: read.form,
          };
          readFields = {
            brand: read.brand ?? '',
            productName: read.productName,
            form: read.form ?? '',
            count: read.count ?? '',
            category: read.category,
            actives: read.actives,
            inactiveLines: read.inactiveLines,
          };
          const result = dogMode
            ? (() => {
              const dog = gradeDogLabelLines([...read.actives, ...read.inactiveLines]);
              const doseLines = [...read.actives, ...read.inactiveLines, read.count ?? '', read.form ?? '', read.directions ?? ''];
              const dose = parseDogDoseFromLabel(doseLines, dogWeightLbs);
              let grade = applyInstantDoseCheck(dog.grade, dogWeightLbs, dose);
              if (!photosForRead.facts && !dose && /\b(vitamin\s*[ad]|calcium|phosphorus|iodine|selenium|zinc|iron|manganese)\b/i.test(doseLines.join(' '))) {
                grade = 'Not rated yet';
              }
              return {
                graded: !dog.blocked && grade !== 'Not rated yet',
                verdict: grade === 'Clean' ? 'clean' as const : grade === 'Usable' ? 'caution' as const : grade === 'Not clean' ? 'avoid' as const : null,
                unknown: dog.unknown,
                readFailures: [] as string[],
                unsettled: [] as string[],
                confirmCandidate: null,
                flags: dogFlagsFromLabelLines([...read.actives, ...read.inactiveLines]),
                honestNote: dog.blocked ? 'Not rated yet' : grade,
                doseNote: dog.blocked ? null : doseNoteForInstant(dog.grade, dogWeightLbs, dose),
              };
            })()
            : instantGradeFromLines(read.inactiveLines, read.unclear, read.form, {
            productName: read.productName,
          });
          unknownTokens = result.unknown;
          blockedTokens = [...result.readFailures, ...result.unknown, ...result.unsettled];
          if (result.graded && result.verdict) {
            graded = result.verdict;
            nextPanel = instantGradePanel(result.flags);
            gradeNoteText = result.honestNote;
            if (dogMode && 'doseNote' in result && result.doseNote) {
              doseNoteText = result.doseNote;
              setDoseNote(result.doseNote);
            }
          } else {
            blockedLines = dogMode ? [...read.actives, ...read.inactiveLines] : read.inactiveLines;
            if (dogMode) gradeNoteText = 'Not rated yet';
          }
          setReadFailures(result.readFailures);
          setUnknown(result.unknown);
          setUnsettled(result.unsettled);
          setConfirmCandidate(result.confirmCandidate);
          setSourceLines(read.inactiveLines);
          setSourceUnclear(read.unclear);
        } else {
          setConfirmCandidate(null);
          setSourceLines([]);
          setSourceUnclear([]);
        }
      } else {
        setReadMiss('network');
        setPhotos(photosForRead);
        setBusy(false);
        setStep('result');
        return;
      }
    } catch (err) {
      console.error('instant grade read failed', err instanceof Error ? err.message : 'unknown');
      setReadMiss('network');
      setPhotos(photosForRead);
      setBusy(false);
      setStep('result');
      return;
    }
    const id = `${dogMode ? 'dog:' : ''}${upc}-${Date.now()}`;
    const at = new Date().toISOString();
    void touchLastActive();
    setScannedAt(at);
    rememberPreviouslyScanned({
      id,
      upc,
      at,
      verdict: graded,
      front: thumb,
      ingredients: photosForRead.ingredients,
      facts: photosForRead.facts,
      ...(title ? { title } : {}),
      ...(readIdentity ? { identity: readIdentity } : {}),
      ...(nextPanel.length > 0 ? { panel: nextPanel } : {}),
      ...(gradeNoteText ? { honestNote: gradeNoteText } : {}),
      ...(graded ? {} : { blocked: blockedLines }),
      ...(dogMode && readFields?.count ? { sizeOrCount: readFields.count } : {}),
      ...(doseNoteText ? { doseNote: doseNoteText } : {}),
      ...(dogMode ? { dogLines: [...(readFields?.actives ?? []), ...(readFields?.inactiveLines ?? [])], dogDoseLines: [...(readFields?.actives ?? []), ...(readFields?.inactiveLines ?? []), readFields?.count ?? '', readFields?.form ?? ''] } : {}),
    });
    if (headers && linkRef && !dogMode) await considerBarcodeLink(headers, linkRef, isMaster);
    if (headers) {
      try {
        await savePrivateInbox(photosForRead, upc, graded, lines, headers, dogMode, {
          brand: readFields?.brand ?? '',
          productName: readFields?.productName || title,
          unknown: unknownTokens,
          blocked: blockedTokens,
          form: readFields?.form ?? '',
          packCount: readFields?.count ?? '',
          category: readFields?.category ?? '',
          facts: readFields?.actives ?? [],
          strength: readFields?.actives?.[0] ?? '',
          frontThumb: thumb,
          source: entry === 'screenshots' ? 'screenshot' : 'camera',
        });
      } catch (err) {
        console.error('instant grade inbox failed', err instanceof Error ? err.message : 'unknown');
      }
    }
    setSavedId(id);
    setLabelTitle(title);
    setFrontThumb(thumb);
    setIdentity(readIdentity);
    setLabelFields(readFields);
    setPanel(nextPanel);
    setGradeNote(gradeNoteText);
    setBlocked(graded ? [] : blockedLines);
    setVerdict(graded);
    setBusy(false);
    setStep('result');
  }

  function acceptConfirm() {
    if (!confirmCandidate) return;
    const result = gradeWithConfirmedCandidate(sourceLines, sourceUnclear, confirmCandidate, labelFields?.form);
    const confirmedKey = normalizeIngredient(confirmCandidate.raw);
    setLabelFields((current) => current ? {
      ...current,
      inactiveLines: current.inactiveLines.map((line) => (
        normalizeIngredient(line) === confirmedKey ? confirmCandidate.candidate : line
      )),
    } : current);
    setConfirmCandidate(result.confirmCandidate);
    setReadFailures(result.readFailures);
    setUnknown(result.unknown);
    setUnsettled(result.unsettled);
    if (result.graded && result.verdict) {
      const nextPanel = instantGradePanel(result.flags);
      setVerdict(result.verdict);
      setPanel(nextPanel);
      setGradeNote(result.honestNote);
      setBlocked([]);
      if (savedId && photos) {
        rememberPreviouslyScanned({
          id: savedId,
          upc,
          at: scannedAt || new Date().toISOString(),
          verdict: result.verdict,
          front: frontThumb || photos.front,
          ingredients: photos.ingredients,
          facts: photos.facts,
          ...(labelTitle ? { title: labelTitle } : {}),
          ...(identity ? { identity } : {}),
          ...(nextPanel.length > 0 ? { panel: nextPanel } : {}),
          ...(result.honestNote ? { honestNote: result.honestNote } : {}),
        });
      }
      return;
    }
    setVerdict(null);
    setBlocked(sourceLines);
  }

  function declineConfirm() {
    setConfirmCandidate(null);
  }

  const gradedScan = {
    id: savedId ?? upc,
    upc,
    verdict,
    front: frontThumb || photos?.front || '',
    ...(labelTitle ? { title: labelTitle } : {}),
    ...(identity ? { identity } : {}),
    ...(panel.length > 0 ? { panel } : {}),
    ...(gradeNote ? { honestNote: gradeNote } : {}),
  };
  const gradedRecord = useMemo(
    () => (verdict && !confirmCandidate ? instantGradeRecord(gradedScan) : null),
    // A new scan object is built every render. Keep the record until the id or verdict changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [savedId, upc, verdict, confirmCandidate],
  );
  const masterCapture: InstantGradeMasterCapture | undefined = isMaster && photos && gradedRecord ? {
    upc,
    front: photos.front,
    facts: photos.facts || photos.ingredients,
    brand: labelFields?.brand ?? '',
    productName: labelFields?.productName ?? identity?.productName ?? '',
    form: labelFields?.form ?? '',
    count: labelFields?.count ?? '',
    category: labelFields?.category ?? identity?.category ?? '',
    actives: (labelFields?.actives ?? identity?.actives ?? []).join('\n'),
    inactiveLines: (labelFields?.inactiveLines ?? []).join('\n'),
  } : undefined;

  if (!busy && outOfScopeCard) {
    return (
      <div style={{ ...shell, padding: '1.35rem 1.15rem 1.5rem', background: '#f1ece2' }}>
        <h1 style={{ margin: '0 0 0.55rem', fontSize: '1.35rem', fontWeight: 750, color: '#1a1a1a', lineHeight: 1.25 }}>
          This item isn&apos;t in our scope.
        </h1>
        <p style={{ margin: '0 0 0.75rem', fontSize: '1rem', fontWeight: 650, color: '#2d4a3e', lineHeight: 1.4 }}>
          {outOfScopeReason(outOfScopeCard.category, outOfScopeCard.productName)}
        </p>
        <p style={{ margin: '0 0 1.1rem', fontSize: '0.92rem', color: '#3a433e', lineHeight: 1.45 }}>{SCOPE_SENTENCE}</p>
        <button type="button" onClick={onScanAnother ?? onClose} style={primary}>Scan another item</button>
        {onSearchCatalog ? (
          <button type="button" onClick={onSearchCatalog} style={{ ...secondary, marginTop: '0.7rem' }}>Search catalog</button>
        ) : null}
      </div>
    );
  }

  return (
    <div style={shell}>
      {busy ? <BrandLoadingScreen fill /> : null}
      {!busy && retake ? (
        <CaptureStep
          key={`retake-${retake}`}
          photoStep={retake}
          dogMode={dogMode}
          retake
          direction={retake === 'front' ? FRONT_DIRECTION : retake === 'ingredients' ? (dogMode ? DOG_INGREDIENTS_DIRECTION : INGREDIENTS_DIRECTION) : (dogMode ? DOG_FACTS_DIRECTION : FACTS_DIRECTION)}
          allowSkip={false}
          skipLabel="Skip"
          ingredientsCaptured={false}
          torchOn={torchOn}
          onTorchChange={setTorchOn}
          onBack={() => setRetake(null)}
          onShot={(shot) => {
            setPhotos((current) => {
              if (!current) return current;
              if (retake === 'ingredients') setIngredientsSkipped(false);
              if (retake === 'facts' && current.ingredients === current.facts) {
                return { ...current, facts: shot, ingredients: shot };
              }
              return { ...current, [retake]: shot };
            });
            setRetake(null);
          }}
          onSkip={() => setRetake(null)}
        />
      ) : null}
      {!busy && !retake && step === 'upload' ? (
        <ScreenshotUpload
          dogMode={dogMode}
          onClose={onClose}
          onReady={(shot) => { void submit(shot); }}
        />
      ) : null}
      {!busy && !retake && (step === 'front' || step === 'ingredients' || step === 'facts') ? (
        <CaptureStep
          key={step}
          photoStep={step}
          dogMode={dogMode}
          missNotice={missNotice && step === 'front'}
          onSearchByName={onSearchByName}
          direction={step === 'front' ? FRONT_DIRECTION : step === 'ingredients' ? (dogMode ? DOG_INGREDIENTS_DIRECTION : INGREDIENTS_DIRECTION) : (dogMode ? DOG_FACTS_DIRECTION : FACTS_DIRECTION)}
          allowSkip={(dogMode && step === 'facts') || (!dogMode && step === 'ingredients')}
          skipLabel={!dogMode && step === 'ingredients' ? DRUG_FACTS_SKIP : 'Skip'}
          ingredientsCaptured={Boolean(photos?.ingredients)}
          torchOn={torchOn}
          onTorchChange={setTorchOn}
          onBack={onClose}
          onShot={(shot) => {
            if (step === 'front') {
              setPhotos({ front: shot, ingredients: '', facts: null });
              setStep('ingredients');
              return;
            }
            if (step === 'ingredients') {
              setIngredientsSkipped(false);
              setPhotos((current) => ({ front: current?.front ?? '', ingredients: shot, facts: current?.facts ?? null }));
              setStep(photos?.facts ? 'review' : 'facts');
              return;
            }
            setPhotos((current) => ({
              front: current?.front ?? '',
              ingredients: current?.ingredients || shot,
              facts: shot,
            }));
            setStep('review');
          }}
          onSkip={() => {
            if (dogMode && step === 'facts') {
              setPhotos((current) => ({ front: current?.front ?? '', ingredients: current?.ingredients ?? '', facts: null }));
              setStep('review');
              return;
            }
            if (!dogMode && step === 'ingredients') {
              setIngredientsSkipped(true);
              setPhotos((current) => ({ front: current?.front ?? '', ingredients: '', facts: current?.facts ?? null }));
              setStep(photos?.facts ? 'review' : 'facts');
            }
          }}
        />
      ) : null}
      {!busy && !retake && step === 'review' && photos ? (
        <div style={scroll}>
          <button type="button" onClick={onClose} style={textButton}>Back</button>
          <ReviewPhoto src={photos.front} label="Front of package" onRetake={() => setRetake('front')} />
          {photos.ingredients && photos.ingredients !== photos.facts ? (
            <ReviewPhoto src={photos.ingredients} label={dogMode ? 'Ingredients list' : 'Other / Inactive ingredients'} onRetake={() => setRetake('ingredients')} />
          ) : !dogMode ? (
            <button type="button" onClick={() => setRetake('ingredients')} style={{ ...textButton, color: GREEN, marginTop: '0.85rem', minHeight: 44 }}>
              Add the Other / Inactive ingredients photo
            </button>
          ) : photos.ingredients ? (
            <ReviewPhoto src={photos.ingredients} label="Ingredients list" onRetake={() => setRetake('ingredients')} />
          ) : null}
          {photos.facts ? (
            <ReviewPhoto
              src={photos.facts}
              label={factsPanelLabel(dogMode)}
              onRetake={() => setRetake('facts')}
            />
          ) : null}
          <p style={reviewLine}>{REVIEW_LINE}</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => { void submit(photos); }}
            style={primary}
          >
            Submit for instant grade
          </button>
        </div>
      ) : null}
      {!busy && step === 'result' && missingInactive ? (
        <div style={scroll}>
          <button type="button" onClick={onClose} style={textButton}>Back</button>
          <div style={resultCard}>
            {userFrontSrc(photos?.front) ? <img src={userFrontSrc(photos?.front)} alt="" style={frontPhoto} /> : null}
            <h2 style={productTitle}>Other / Inactive ingredients</h2>
            <p style={cant}>{MISSING_INACTIVE_PROMPT}</p>
            <button
              type="button"
              onClick={() => {
                setMissingInactive(false);
                setStep('ingredients');
              }}
              style={primary}
            >
              Snap the ingredients panel
            </button>
          </div>
        </div>
      ) : null}
      {!busy && step === 'result' && readMiss ? (
        <div style={scroll}>
          <button type="button" onClick={onClose} style={textButton}>Back</button>
          <div style={resultCard}>
            {userFrontSrc(photos?.front) ? <img src={userFrontSrc(photos?.front)} alt="" style={frontPhoto} /> : null}
            <h2 style={productTitle}>{readMiss === 'limit' ? 'Too many tries.' : 'We couldn\'t read this label.'}</h2>
            <p style={cant}>
              {readMiss === 'limit'
                ? 'Too many tries. Please wait a bit and try again.'
                : readMiss === 'empty'
                ? 'The photo may be blurry, or the ingredients panel may be out of the frame.'
                : 'The photo did not upload. Check your connection, then try again.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setReadMiss(null);
                setPhotos(null);
                setStep(entry === 'screenshots' ? 'upload' : 'front');
              }}
              style={primary}
            >
              Retake photos
            </button>
            <button
              type="button"
              onClick={() => {
                if (photos) void submit(photos);
              }}
              style={secondary}
            >
              Try again
            </button>
          </div>
        </div>
      ) : null}
      {!busy && step === 'result' && !readMiss && gradedRecord ? (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <PostScanProductScreen
          key={gradedRecord.id}
          record={dogMode && labelFields?.count ? { ...gradedRecord, sizeOrCount: labelFields.count } : gradedRecord}
          catalog={catalog}
          findRecord={(id) => catalog.find((row) => row.id === id)}
          onOpenProduct={onOpenProduct}
          onBack={onClose}
          saved={saved}
          onToggleSaved={savedId ? () => (onToggleSaved ? onToggleSaved(savedId) : toggleSavedScanId(savedId).saved) : undefined}
          photoNote={instantGradePhotoNote(gradedScan)}
          onSearchCatalog={onSearchCatalog}
          onScanAnother={onClose}
          masterCapture={dogMode ? undefined : masterCapture}
          dogMode={dogMode}
          dogDoseNote={dogMode ? doseNote || null : null}
          omitAlternatives={false}
          dogCards={dogMode ? dogCardsForFlags(gradedRecord.inactiveIngredients ?? []) : undefined}
          showDeals={dogMode ? false : showDeals}
          onSeeDeal={onSeeDeal}
        />
        </div>
      ) : null}
      {!busy && step === 'result' && !readMiss && !gradedRecord && dogMode && humanProduct ? (
        <InstantGradeResult
          upc={upc}
          verdict={null}
          blocked={[]}
          unknown={unknown}
          title={labelTitle || DOG_HUMAN_PRODUCT_TITLE}
          identity={null}
          photos={photos}
          catalog={[]}
          saved={false}
          onBack={onClose}
          onOpenProduct={onOpenProduct}
          dogMode
          humanProduct
        />
      ) : null}
      {!busy && step === 'result' && !readMiss && !gradedRecord && dogMode && !humanProduct ? (
        <PostScanProductScreen
          record={{
            id: savedId ?? `dog:${upc || 'scan'}-${scannedAt || 'pending'}`,
            productName: labelTitle || 'Dog product',
            brand: labelFields?.brand ?? '',
            category: 'Dog',
            activeIngredients: [],
            inactiveIngredients: dogFlagsFromLabelLines([...(labelFields?.actives ?? []), ...(labelFields?.inactiveLines ?? blocked)]),
            verdict: 'clean',
            honestNote: 'Not rated yet',
            sizeOrCount: labelFields?.count || undefined,
            retailers: [],
            cleanAlternatives: [],
          }}
          catalog={[]}
          findRecord={() => undefined}
          onBack={onClose}
          onScanAnother={onClose}
          saved={saved}
          onToggleSaved={savedId ? () => (onToggleSaved ? onToggleSaved(savedId) : toggleSavedScanId(savedId).saved) : undefined}
          dogMode
          dogNotRated
          dogCards={dogCardsForFlags(dogFlagsFromLabelLines([...(labelFields?.actives ?? []), ...(labelFields?.inactiveLines ?? blocked)]))}
          showDeals={false}
        />
      ) : null}
      {!busy && step === 'result' && !readMiss && !gradedRecord && !dogMode ? (
        <InstantGradeResult
          upc={upc}
          verdict={verdict}
          blocked={blocked}
          readFailures={readFailures}
          unknown={unknown}
          unsettled={unsettled}
          confirmCandidate={confirmCandidate}
          onConfirm={acceptConfirm}
          onDeclineConfirm={declineConfirm}
          title={labelTitle}
          identity={identity}
          photos={photos}
          catalog={catalog}
          saved={saved}
          onToggleSaved={savedId ? () => { if (onToggleSaved) onToggleSaved(savedId); else toggleSavedScanId(savedId); } : undefined}
          onBack={onClose}
          onRetake={() => setStep(entry === 'screenshots' ? 'upload' : 'ingredients')}
          onOpenProduct={onOpenProduct}
        />
      ) : null}
    </div>
  );
}

function userFrontSrc(url: string | null | undefined): string {
  if (!url) return '';
  return instantGradeResultImage({
    id: 'instant-photo',
    brand: '',
    productImage: { url, source: 'user', verifiedSku: false },
  })?.url ?? '';
}

export function ungradedCardText(blocked: string[] | undefined): string {
  if (!blocked || blocked.length === 0) return SAVED_PHOTOS_LINE;
  const result = instantGradeFromLines(blocked);
  if (result.readFailures.length > 0) return result.readFailures.map(readFailureSentence).join(' ');
  const settled = result.unsettled.map(unsettledSentence).join(' ');
  const missing = result.unknown.length > 0
    ? `${result.unknown.map(unknownSentence).join(' ')} ${SAVED_PHOTOS_LINE}`
    : '';
  const text = [settled, missing].filter(Boolean).join(' ');
  return text || SAVED_PHOTOS_LINE;
}

function UngradedCopy({
  blocked,
  readFailures,
  unknown,
  unsettled,
  onRetake,
}: {
  blocked: string[];
  readFailures?: string[];
  unknown?: string[];
  unsettled?: string[];
  onRetake?: () => void;
}) {
  const computed = readFailures && unknown && unsettled
    ? null
    : instantGradeFromLines(blocked);
  const failures = readFailures ?? computed?.readFailures ?? [];
  const unknowns = unknown ?? computed?.unknown ?? [];
  const open = unsettled ?? computed?.unsettled ?? [];
  const retake = failures.length > 0;
  if (!retake && unknowns.length === 0 && open.length === 0) {
    return <p style={cant}>{SAVED_PHOTOS_LINE}</p>;
  }
  return (
    <>
      {retake ? failures.map((token) => (
        <p key={token} style={cant}>
          {onRetake
            ? `We couldn’t make out ${token} — it looks blurry or incomplete.`
            : readFailureSentence(token)}
        </p>
      )) : (
        <>
          {open.map((token) => (
            <p key={token} style={cant}>{unsettledSentence(token)}</p>
          ))}
          {unknowns.map((token) => (
            <p key={token} style={cant}>{unknownSentence(token)}</p>
          ))}
        </>
      )}
      {onRetake && retake ? (
        <button type="button" className="kyr-grade-primary" onClick={onRetake} style={primary}>
          Retake photo
        </button>
      ) : null}
      {retake || unknowns.length === 0 ? null : <p style={cant}>{SAVED_PHOTOS_LINE}</p>}
    </>
  );
}

export function InstantGradeResult({
  upc,
  verdict,
  blocked,
  readFailures,
  unknown,
  unsettled,
  confirmCandidate = null,
  onConfirm,
  onDeclineConfirm,
  title = '',
  identity,
  photos,
  catalog,
  saved,
  onToggleSaved,
  onBack,
  onRetake,
  onOpenProduct,
  showPhotos = false,
  dogMode = false,
  humanProduct = false,
}: {
  childGuard?: import('@/lib/account/childAge').ChildAgeGuard | null;
  upc: string;
  verdict: Verdict | null;
  blocked: string[];
  readFailures?: string[];
  unknown?: string[];
  unsettled?: string[];
  confirmCandidate?: ConfirmCandidate | null;
  onConfirm?: () => void;
  onDeclineConfirm?: () => void;
  title?: string;
  identity: LabelIdentity | null;
  photos: Photos | null;
  catalog: RatingRecord[];
  saved: boolean;
  onToggleSaved?: () => void;
  onBack: () => void;
  onRetake?: () => void;
  onOpenProduct: (id: string) => void;
  showPhotos?: boolean;
  dogMode?: boolean;
  humanProduct?: boolean;
}) {
  const similar = !verdict && !confirmCandidate && identity ? similarCleanOrUsable(catalog, identity) : [];
  const activeChildGuard = useChildAgeGuard();
  return (
    <div style={scroll}>
      <style>{GRADE_BUTTON_CSS}</style>
      <button type="button" onClick={onBack} style={textButton}>Back</button>
      <div style={resultCard}>
        {!dogMode && !humanProduct && !confirmCandidate && labelAgeUnknown(activeChildGuard, null) && activeChildGuard ? <ChildAgeUnknownNote name={activeChildGuard.name} /> : null}
        {userFrontSrc(photos?.front) ? <img src={userFrontSrc(photos?.front)} alt="" style={frontPhoto} /> : null}
        {title ? <h2 style={productTitle}>{canonicalGradeTitle(title)}</h2> : null}
        <p style={upcLine}>{upc}</p>
        {humanProduct ? (
          <p style={cant}>{unknown?.[0] || DOG_HUMAN_PRODUCT_BODY}</p>
        ) : confirmCandidate ? (
          <div style={confirmBlock}>
            <p style={confirmQuestion}>It looked a little blurry — is {confirmCandidate.candidate} on the label?</p>
            <div style={confirmRow}>
              <button type="button" className="kyr-grade-primary" onClick={onConfirm} style={confirmYes}>Yes</button>
              <button type="button" className="kyr-grade-secondary" onClick={onDeclineConfirm} style={confirmNo}>No</button>
            </div>
          </div>
        ) : verdict ? <GradeBadge verdict={verdict} /> : (
          <UngradedCopy
            blocked={blocked}
            readFailures={readFailures}
            unknown={unknown}
            unsettled={unsettled}
            onRetake={onRetake}
          />
        )}
        {confirmCandidate || humanProduct ? null : <p style={reviewLine}>{FOUND_LINE}</p>}
        {!confirmCandidate && onToggleSaved ? (
          <button
            type="button"
            aria-label={saved ? 'Remove from cabinet' : 'Save to cabinet'}
            onClick={onToggleSaved}
            style={starButton}
          >
            <StarIcon filled={saved} />
          </button>
        ) : null}
        {!confirmCandidate && showPhotos && photos?.ingredients ? <PhotoFrame src={photos.ingredients} label={dogMode ? 'Ingredients' : 'Other ingredients'} /> : null}
        {!confirmCandidate && showPhotos && photos?.facts ? <PhotoFrame src={photos.facts} label={factsPanelLabel(dogMode)} /> : null}
        {!confirmCandidate && !humanProduct && similar.length > 0 ? (
          <div>
            <p style={comparableHeader}>Here are some comparable options in our database.</p>
            {similar.map((record) => (
              <button
                key={record.id}
                type="button"
                onClick={() => onOpenProduct(record.id)}
                style={similarButton}
              >
                <div style={{ fontWeight: 700, color: '#1a2e27' }}>{stripLeadingBrand(record.productName, record.brand)}</div>
                <div style={{ fontSize: '0.8rem', color: '#5a635e', marginTop: 2 }}>{record.brand}</div>
                <div style={{
                  display: 'inline-block',
                  marginTop: 6,
                  color: VERDICT_TYPE_COLORS[record.verdict],
                  background: VERDICT_COLORS[record.verdict],
                  borderRadius: 999,
                  padding: '0.15rem 0.55rem',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                }}>
                  {VERDICT_LABELS[record.verdict]}
                </div>
              </button>
            ))}
            <p style={searchHint}>Or feel free to check the search page for more comparable options.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

const SCREENSHOT_SLOTS = [
  { key: 'front', label: 'Front of package', hint: 'Product name and brand' },
  { key: 'ingredients', label: 'Other / Inactive ingredients', hint: 'The full ingredient list' },
  { key: 'facts', label: 'Supplement or Drug Facts panel', hint: 'The facts box' },
] as const;

function ScreenshotUpload({
  dogMode = false,
  onClose,
  onReady,
}: {
  dogMode?: boolean;
  onClose: () => void;
  onReady: (photos: Photos) => void;
}) {
  const [front, setFront] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [facts, setFacts] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const ready = screenshotUploadReady(dogMode, front, ingredients, facts);

  async function pick(file: File | undefined, set: (value: string) => void) {
    if (!file) return;
    setBusy(true);
    setNote('');
    try {
      set(await fileToOcrJpeg(file));
    } catch (err) {
      console.error('screenshot prepare failed', err instanceof Error ? err.message : 'unknown');
      setNote('That photo could not be prepared. Try a JPEG or PNG.');
    } finally {
      setBusy(false);
    }
  }

  const values = { front, ingredients, facts };
  const setters = { front: setFront, ingredients: setIngredients, facts: setFacts };

  return (
    <div style={{
      flex: 1,
      minHeight: 0,
      overflow: 'auto',
      WebkitOverflowScrolling: 'touch',
      background: CANVAS,
      padding: '16px 16px calc(14px + env(safe-area-inset-bottom))',
      boxSizing: 'border-box',
    }}>
      <button type="button" onClick={onClose} style={screenshotBack}>
        <ScreenshotChevron />
        Back
      </button>
      <h1 style={{ margin: '10px 0 0', fontSize: '1.25rem', fontWeight: 700, color: '#1a2e27', letterSpacing: '-0.02em', lineHeight: 1.2 }}>
        Grade from screenshots
      </h1>
      <p style={{ margin: '4px 0 0', color: '#5c665f', fontSize: '0.88rem', fontWeight: 500, lineHeight: 1.35 }}>
        {dogMode ? DOG_SCREENSHOT_SUBTITLE : HUMAN_SCREENSHOT_SUBTITLE}
      </p>
      <div style={zoomTip}>
        <span style={zoomMark} aria-hidden="true"><ScreenshotMagnifier /></span>
        <span>Zoom in on the ingredients before you screenshot.</span>
      </div>
      <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 18 }}>
        {SCREENSHOT_SLOTS.map((slot) => (
          <ScreenshotSlot
            key={slot.key}
            label={dogMode && slot.key === 'ingredients' ? 'Ingredients' : dogMode && slot.key === 'facts' ? DOG_SCREENSHOT_FACTS_LABEL : slot.label}
            hint={dogMode && slot.key === 'facts' ? DOG_SCREENSHOT_FACTS_HINT : slot.hint}
            required={!(dogMode && slot.key === 'facts')}
            wrap={dogMode && slot.key === 'facts'}
            value={values[slot.key]}
            busy={busy}
            onFile={(file) => { void pick(file, setters[slot.key]); }}
            onClear={() => setters[slot.key]('')}
          />
        ))}
      </div>
      {note ? <p style={{ color: '#8a3b32', fontSize: '0.85rem', margin: '10px 0 0' }}>{note}</p> : null}
      <button
        type="button"
        disabled={busy || !ready}
        onClick={() => {
          if (!screenshotUploadReady(dogMode, front, ingredients, facts)) return;
          onReady({ front, ingredients, facts: screenshotFactsPhoto(dogMode, facts) });
        }}
        style={{
          width: '100%',
          minHeight: 48,
          marginTop: 14,
          background: ready && !busy ? GREEN : '#9aaf9c',
          color: '#fff',
          border: 'none',
          borderRadius: 999,
          fontWeight: 700,
          fontSize: 16,
          fontFamily: 'inherit',
          cursor: ready && !busy ? 'pointer' : 'default',
        }}
      >
        {busy ? 'Preparing…' : 'Grade these screenshots'}
      </button>
    </div>
  );
}

function ScreenshotSlot({
  label,
  hint,
  value,
  busy,
  required = true,
  wrap = false,
  onFile,
  onClear,
}: {
  label: string;
  hint: string;
  value: string;
  busy: boolean;
  required?: boolean;
  wrap?: boolean;
  onFile: (file: File | undefined) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const lastGesture = useRef(0);

  function claimGesture(): boolean {
    const now = Date.now();
    if (now - lastGesture.current < 700) return false;
    lastGesture.current = now;
    return true;
  }

  function openPicker(event?: MouseEvent<HTMLButtonElement>) {
    event?.preventDefault();
    event?.stopPropagation();
    if (busy || !claimGesture()) return;
    const input = inputRef.current;
    if (!input) return;
    input.value = '';
    input.click();
  }

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) onFile(file);
  }

  return (
    <div>
      <div style={{ margin: '0 0 6px 2px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 18 }}>
          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: GREEN, whiteSpace: wrap ? 'normal' : 'nowrap' }}>{label}</span>
          {required ? <span style={requiredChip}>Required</span> : null}
        </div>
        <div style={{ marginTop: 3, fontSize: '0.78rem', fontWeight: 500, color: '#5c665f', lineHeight: 1.25, whiteSpace: 'nowrap' }}>{hint}</div>
      </div>
      {value ? (
        <div style={filledTile}>
          <img src={value} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', background: '#fff' }} />
          <span aria-hidden="true" style={checkBadge}><ScreenshotCheck /></span>
          <button
            type="button"
            aria-label="Remove photo"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              if (!claimGesture()) return;
              onClear();
            }}
            style={removeHit}
          >
            <span style={removeMark} aria-hidden="true"><ScreenshotX /></span>
          </button>
          <button type="button" aria-label="Redo photo" onClick={openPicker} style={redoHit}>
            <span style={redoPill}>Redo</span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*,.heic,.heif"
            onChange={onChange}
            tabIndex={-1}
            style={hiddenFile}
          />
        </div>
      ) : (
        <label style={emptyTile}>
          <span style={addMark} aria-hidden="true"><ScreenshotImagePlus /></span>
          <span style={{ fontSize: '0.88rem', fontWeight: 700, color: GREEN }}>Add screenshot</span>
          <input
            ref={inputRef}
            type="file"
            accept="image/*,.heic,.heif"
            onChange={onChange}
            style={coverFile}
          />
        </label>
      )}
    </div>
  );
}

const screenshotBack: CSSProperties = {
  minHeight: 44,
  padding: '0 14px 0 8px',
  background: '#fff',
  border: '1px solid #dad2c3',
  borderRadius: 999,
  color: GREEN,
  fontSize: '0.95rem',
  fontWeight: 700,
  fontFamily: 'inherit',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 2,
  cursor: 'pointer',
};

const zoomTip: CSSProperties = {
  marginTop: 12,
  padding: '10px 12px',
  borderRadius: 14,
  background: '#eff6ff',
  border: '1px solid #bfdbfe',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  color: '#1e3a8a',
  fontSize: '0.86rem',
  fontWeight: 650,
  lineHeight: 1.35,
};

const zoomMark: CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: '50%',
  background: '#dbeafe',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const requiredChip: CSSProperties = {
  height: 18,
  padding: '0 7px',
  borderRadius: 999,
  background: GREEN,
  color: '#fff',
  fontSize: '0.62rem',
  fontWeight: 700,
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
};

const emptyTile: CSSProperties = {
  position: 'relative',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
  width: '100%',
  minHeight: 110,
  boxSizing: 'border-box',
  borderRadius: 16,
  background: '#faf7f2',
  border: '2px dashed #7a9e7e',
  cursor: 'pointer',
};

const addMark: CSSProperties = {
  width: 36,
  height: 36,
  borderRadius: 12,
  background: '#e7efe9',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const filledTile: CSSProperties = {
  position: 'relative',
  width: '100%',
  height: 110,
  minHeight: 110,
  boxSizing: 'border-box',
  borderRadius: 16,
  border: '2px solid #15803d',
  overflow: 'hidden',
  background: '#fff',
};

const checkBadge: CSSProperties = {
  position: 'absolute',
  top: 6,
  left: 6,
  width: 24,
  height: 24,
  borderRadius: '50%',
  background: '#15803d',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxShadow: '0 1px 3px rgba(0,0,0,0.25)',
};

const removeHit: CSSProperties = {
  position: 'absolute',
  top: 0,
  right: 0,
  width: 44,
  height: 44,
  padding: 0,
  border: 'none',
  background: 'transparent',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const removeMark: CSSProperties = {
  width: 26,
  height: 26,
  borderRadius: '50%',
  background: 'rgba(17,17,17,0.62)',
  border: '1.5px solid rgba(255,255,255,0.85)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxSizing: 'border-box',
};

const redoHit: CSSProperties = {
  position: 'absolute',
  right: 0,
  bottom: 0,
  width: 96,
  height: 44,
  padding: 0,
  border: 'none',
  background: 'transparent',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  fontFamily: 'inherit',
};

const redoPill: CSSProperties = {
  height: 32,
  minWidth: 72,
  padding: '0 14px',
  boxSizing: 'border-box',
  borderRadius: 999,
  border: '1.5px solid #2d4a3e',
  background: 'rgba(255,255,255,0.96)',
  color: '#2d4a3e',
  fontSize: '0.84rem',
  fontWeight: 700,
  boxShadow: '0 1px 3px rgba(26,46,39,0.18)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const hiddenFile: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  opacity: 0,
  pointerEvents: 'none',
};

const coverFile: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  opacity: 0,
  cursor: 'pointer',
  fontSize: 16,
};

function ScreenshotChevron() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M14.5 6L8.5 12l6 6" stroke={GREEN} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ScreenshotMagnifier() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="6.2" stroke="#1D4ED8" strokeWidth="2.2" />
      <path d="M16 16.5L20 20.5" stroke="#1D4ED8" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function ScreenshotImagePlus() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="5" width="14" height="14" rx="2" stroke={GREEN} strokeWidth="1.8" />
      <circle cx="8" cy="10" r="1.3" fill={GREEN} />
      <path d="M4 16.2l3.4-2.6 2.2 1.8 2.4-2.6L17 16.2" stroke={GREEN} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M19 3.5v5M16.5 6h5" stroke={GREEN} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function ScreenshotCheck() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5l4.2 4.2L19 7.5" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ScreenshotX() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function MissNoticeCard({ dogMode, slide }: { dogMode: boolean; slide: boolean }) {
  const ink = dogMode ? DOG_BLUE : GREEN;
  const sage = dogMode ? '#e6edf2' : '#e7efe9';
  return (
    <div style={{ ...missCard, animation: slide ? 'kyr-miss-slide 420ms cubic-bezier(0.2, 0.9, 0.3, 1.15)' : 'none' }}>
      <div style={missRow}>
        <span aria-hidden="true" style={missAmberCircle}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M4 7V5h2.4M16.2 5H19v2" stroke="#c4842a" strokeWidth="1.7" strokeLinecap="round" />
            <path d="M6.2 8.2v7.2M8.1 8.2v7.2M10.2 8.2v7.2M12.2 8.2v4.2" stroke="#c4842a" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="17.2" cy="16.4" r="4.1" fill="#fbecd0" stroke="#c4842a" strokeWidth="1.4" />
            <path d="M17.2 14.7v2.1" stroke="#c4842a" strokeWidth="1.5" strokeLinecap="round" />
            <circle cx="17.2" cy="18.3" r="0.7" fill="#c4842a" />
          </svg>
        </span>
        <p style={missTitle}>New barcode to us.</p>
      </div>
      <div style={missDivider} />
      <div style={missRow}>
        <span aria-hidden="true" style={{ ...missSageCircle, background: sage, color: ink }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path d="M4.5 8.2h3.1l1.3-2h6.2l1.3 2H19.5A1.5 1.5 0 0 1 21 9.7v8.1a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.8V9.7a1.5 1.5 0 0 1 1.5-1.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
            <circle cx="12" cy="13.6" r="3.1" stroke="currentColor" strokeWidth="1.7" />
          </svg>
        </span>
        <p style={{ ...missFix, color: ink }}>Snap 3 photos for an instant grade</p>
      </div>
    </div>
  );
}

function MissSearchLine({ onSearchByName }: { onSearchByName?: () => void }) {
  return (
    <button type="button" onClick={onSearchByName} style={missSearch}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="11" cy="11" r="6.2" stroke="#5c665f" strokeWidth="2.2" />
        <path d="M16 16.5L20 20.5" stroke="#5c665f" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span>
        Might already be graded?{' '}
        <span style={missSearchName}>Search by name</span>
      </span>
    </button>
  );
}

function CaptureStep({
  photoStep,
  dogMode = false,
  retake = false,
  missNotice = false,
  onSearchByName,
  direction,
  allowSkip,
  skipLabel,
  ingredientsCaptured = false,
  torchOn,
  onTorchChange,
  onBack,
  onShot,
  onSkip,
}: {
  photoStep: 'front' | 'ingredients' | 'facts';
  dogMode?: boolean;
  retake?: boolean;
  missNotice?: boolean;
  onSearchByName?: () => void;
  direction: string;
  allowSkip: boolean;
  skipLabel: string;
  ingredientsCaptured?: boolean;
  torchOn: boolean;
  onTorchChange: (on: boolean) => void;
  onBack: () => void;
  onShot: (dataUrl: string) => void;
  onSkip: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const [ready, setReady] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [zoomRange, setZoomRange] = useState<ZoomRange | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [focusRing, setFocusRing] = useState<{ x: number; y: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noticing, setNoticing] = useState(() => missNotice && !prefersReducedMotion());
  const ink = dogMode ? DOG_BLUE : GREEN;

  useEffect(() => {
    if (!missNotice) return;
    if (!prefersReducedMotion()) {
      try {
        navigator.vibrate?.(30);
      } catch {
        // Vibration is optional.
      }
    }
    const timer = window.setTimeout(() => setNoticing(false), MISS_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [missNotice]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    const timers: number[] = [];
    navigator.mediaDevices.getUserMedia({
      video: REAR_CAMERA_VIDEO,
      audio: false,
    }).then((next) => {
      if (cancelled) {
        next.getTracks().forEach((track) => {
          void applyTorch(track, false);
          track.stop();
        });
        return;
      }
      stream = next;
      video.srcObject = next;
      const track = next.getVideoTracks()[0] ?? null;
      trackRef.current = track;
      const readCaps = () => {
        const live = trackRef.current;
        if (!live || cancelled) return;
        const raw = live.getCapabilities?.();
        if (!raw || Object.keys(raw).length === 0) return;
        const caps = readCameraCapabilities(live);
        setTorchAvailable(caps.torch);
        setZoomRange(caps.zoom);
        if (!caps.torch) onTorchChange(false);
      };
      readCaps();
      for (const delay of [250, 600]) timers.push(window.setTimeout(readCaps, delay));
      const supported = track ? readCameraCapabilities(track).torch : false;
      if (track) void prepareCameraTrack(track);
      if (supported && torchOn && track) {
        void applyTorch(track, true).then((ok) => {
          if (cancelled || ok) return;
          setTorchAvailable(false);
          onTorchChange(false);
        });
      }
      void video.play().catch(() => undefined);
    }).catch((err) => {
      if (cancelled) return;
      console.error('instant grade camera failed', err instanceof Error ? err.message : 'unknown');
      setError(CAMERA_ERROR);
    });
    return () => {
      cancelled = true;
      for (const timer of timers) window.clearTimeout(timer);
      const track = trackRef.current;
      trackRef.current = null;
      if (track) {
        const range = readCameraCapabilities(track).zoom;
        if (range) void applyZoom(track, zoomStops(range).wide);
        void applyTorch(track, false);
      }
      stream?.getTracks().forEach((item) => item.stop());
    };
    // The stream is opened once per photo step. torchOn is the session choice at open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggleTorch() {
    const track = trackRef.current;
    if (!track) return;
    const next = !torchOn;
    void applyTorch(track, next).then((ok) => {
      if (!ok) {
        setTorchAvailable(false);
        onTorchChange(false);
        return;
      }
      onTorchChange(next);
    });
  }

  function toggleZoom() {
    const track = trackRef.current;
    if (!track || !zoomRange) return;
    const stops = zoomStops(zoomRange);
    const current = zoom ?? stops.wide;
    const next = Math.abs(current - stops.wide) < 0.05 ? stops.tight : stops.wide;
    void applyZoom(track, next).then((ok) => {
      if (ok) setZoom(next);
    });
  }

  function focusVideo(event: MouseEvent<HTMLVideoElement>) {
    const video = videoRef.current;
    const track = trackRef.current;
    if (!video || !track) return;
    const point = normalizedVideoPoint(video, event.clientX, event.clientY);
    if (!point) return;
    const rect = video.getBoundingClientRect();
    setFocusRing({ x: event.clientX - rect.left, y: event.clientY - rect.top });
    window.setTimeout(() => setFocusRing(null), 700);
    void focusAt(track, point.x, point.y);
  }

  async function takePhoto() {
    const video = videoRef.current;
    if (!video || capturing || video.videoWidth === 0) return;
    setCapturing(true);
    try {
      const shot = await sharpestFrame(video);
      if (shot) onShot(shot);
    } finally {
      setCapturing(false);
    }
  }

  const heading = retake
    ? (photoStep === 'front' ? 'Front of package' : photoStep === 'ingredients' ? (dogMode ? 'Ingredients' : 'Other / Inactive ingredients') : factsCaptureHeading(dogMode, true))
    : photoStep === 'front'
      ? '1. Front of package'
      : photoStep === 'ingredients'
        ? (dogMode ? '2. Ingredients' : '2. Other / Inactive ingredients')
        : factsCaptureHeading(dogMode, false);
  const indicator = retake
    ? 'Retake'
    : photoStep === 'front' ? 'Step 1 of 3' : photoStep === 'ingredients' ? 'Step 2 of 3' : 'Step 3 of 3';
  const captured = retake
    ? null
    : photoStep === 'ingredients'
      ? '✓ Front photo captured'
      : photoStep === 'facts'
        ? (ingredientsCaptured ? '✓ Ingredients photo captured' : '✓ Front photo captured')
        : null;
  const reduceMotion = prefersReducedMotion();
  return (
    <div style={capture}>
      <style>{MISS_NOTICE_CSS}</style>
      {missNotice ? (
        <>
          <MissNoticeCard dogMode={dogMode} slide={!reduceMotion} />
          <MissSearchLine onSearchByName={onSearchByName} />
        </>
      ) : null}
      <p style={stepStyle}>{indicator}</p>
      {captured ? <p style={capturedPill}>{captured}</p> : null}
      <h2 style={stepHeading}>{heading}</h2>
      <p style={directionStyle}>{direction}</p>
      <div style={cameraBox}>
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          onLoadedData={() => setReady(true)}
          onClick={focusVideo}
          style={{
            ...videoStyle,
            filter: noticing ? 'blur(7px) brightness(0.62)' : 'none',
            clipPath: 'inset(0 round 18px)',
          }}
        />
        {ready ? null : (
          <div style={cameraLoading}>
            <BrandLoadingScreen fill />
          </div>
        )}
        {zoomRange ? (
          <button type="button" onClick={toggleZoom} style={{ ...flashButton, left: 12, right: 'auto' }}>
            {formatZoom(zoom ?? zoomStops(zoomRange).wide)}
          </button>
        ) : null}
        {torchAvailable ? (
          <button
            type="button"
            aria-pressed={torchOn}
            onClick={toggleTorch}
            style={{ ...flashButton, ...(torchOn ? { ...flashButtonOn, color: ink } : null) }}
          >
            Flashlight
          </button>
        ) : null}
        {focusRing ? <span style={{ ...focusRingStyle, left: focusRing.x, top: focusRing.y }} /> : null}
      </div>
      <button type="button" disabled={!ready || capturing} onClick={() => { void takePhoto(); }} style={{ ...shutter, background: ink }}>
        {PHOTO_PROMPT}
      </button>
      {allowSkip ? (
        <button type="button" onClick={onSkip} style={{ ...skip, color: ink }}>
          {skipLabel}
        </button>
      ) : null}
      <button type="button" onClick={onBack} style={{ ...backButton, color: ink }}>Back</button>
      {error ? <p style={captureError}>{error}</p> : null}
    </div>
  );
}

function ReviewPhoto({
  src,
  label,
  onRetake,
  onClear,
}: {
  src: string;
  label: string;
  onRetake: () => void;
  onClear?: () => void;
}) {
  return (
    <figure style={{ margin: '0.85rem 0 0' }}>
      <div style={{ position: 'relative' }}>
        <img src={src} alt={label} style={photo} />
        <span style={photoTag}>{label}</span>
        <button type="button" onClick={onRetake} style={retakePill}>× Retake</button>
      </div>
      {onClear ? (
        <button type="button" onClick={onClear} style={clearPhoto}>Remove this photo</button>
      ) : null}
    </figure>
  );
}

function PhotoFrame({ src, label }: { src: string; label: string }) {
  return (
    <figure style={{ margin: '0.7rem 0 0' }}>
      <img src={src} alt={label} style={photo} />
    </figure>
  );
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3.6l2.35 4.76 5.25.76-3.8 3.7.9 5.23L12 15.58 7.3 18.05l.9-5.23-3.8-3.7 5.25-.76L12 3.6z"
        fill={filled ? GREEN : 'none'}
        stroke={GREEN}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GradeBadge({ verdict }: { verdict: Verdict }) {
  const subline = VERDICT_SUBLINES[verdict];
  return (
    <div style={{ marginTop: '0.8rem' }}>
      <div style={{
        display: 'inline-block',
        background: VERDICT_COLORS[verdict],
        color: VERDICT_TYPE_COLORS[verdict],
        borderRadius: 999,
        padding: '0.35rem 0.8rem',
        fontWeight: 700,
        fontSize: '0.95rem',
      }}>
        {VERDICT_LABELS[verdict]}
      </div>
      {subline ? <p style={upcLine}>{subline}</p> : null}
    </div>
  );
}

const shell: CSSProperties = {
  flex: 1,
  minHeight: 0,
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  background: CANVAS,
  fontFamily: 'var(--font-inter), sans-serif',
};

const MISS_NOTICE_CSS = `
@keyframes kyr-miss-slide {
  from { transform: translateY(-18px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  @keyframes kyr-miss-slide {
    from { transform: none; opacity: 1; }
    to { transform: none; opacity: 1; }
  }
}
`;

const capture: CSSProperties = {
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  background: CANVAS,
  overflow: 'hidden',
  padding: '0.45rem 0.9rem calc(0.35rem + env(safe-area-inset-bottom))',
  boxSizing: 'border-box',
};

const missCard: CSSProperties = {
  background: '#fff',
  border: '1px solid #e4ddd2',
  borderRadius: 16,
  boxShadow: '0 8px 20px rgba(26,46,39,0.10)',
  overflow: 'hidden',
  flexShrink: 0,
};

const missRow: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '10px 12px',
};

const missAmberCircle: CSSProperties = {
  flex: '0 0 34px',
  width: 34,
  height: 34,
  borderRadius: '50%',
  background: '#fbecd0',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const missSageCircle: CSSProperties = {
  flex: '0 0 34px',
  width: 34,
  height: 34,
  borderRadius: '50%',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const missTitle: CSSProperties = {
  margin: 0,
  color: INK,
  fontSize: 17,
  fontWeight: 700,
  lineHeight: 1.25,
};

const missFix: CSSProperties = {
  margin: 0,
  flex: 1,
  fontSize: 16,
  fontWeight: 700,
  lineHeight: 1.25,
};

const missDivider: CSSProperties = {
  height: 1,
  background: '#e4ddd2',
  margin: '0 12px',
};

const missSearch: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 7,
  minHeight: 44,
  margin: 0,
  padding: 0,
  background: 'transparent',
  border: 'none',
  color: MUTED,
  fontSize: 14,
  fontWeight: 600,
  fontFamily: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  flexShrink: 0,
};

const missSearchName: CSSProperties = {
  textDecoration: 'underline',
  textDecorationThickness: 1,
  textUnderlineOffset: 3,
};

const scroll: CSSProperties = {
  flex: 1,
  minHeight: 0,
  overflow: 'auto',
  WebkitOverflowScrolling: 'touch',
  padding: '0.85rem 0.9rem calc(1rem + env(safe-area-inset-bottom))',
};

const resultCard: CSSProperties = {
  marginTop: '0.8rem',
  background: '#fff',
  border: '1px solid #dad2c3',
  borderRadius: 16,
  padding: '1.1rem 1rem 1.2rem',
  boxShadow: '0 2px 8px rgba(26,46,39,0.065)',
};

const comparableHeader: CSSProperties = {
  margin: '1rem 0 0',
  color: '#1a2e27',
  fontSize: '0.95rem',
  fontWeight: 700,
  lineHeight: 1.4,
};

const searchHint: CSSProperties = {
  margin: '0.9rem 0 0',
  color: '#1a2e27',
  fontSize: '0.92rem',
  lineHeight: 1.45,
};

const similarButton: CSSProperties = {
  display: 'block',
  width: '100%',
  marginTop: 10,
  padding: '0.75rem 0.1rem 0.15rem',
  border: 'none',
  borderTop: '1px solid #eee8dc',
  background: 'transparent',
  textAlign: 'left',
  fontFamily: 'inherit',
  cursor: 'pointer',
};

const stepStyle: CSSProperties = {
  margin: '0.15rem 0 0',
  color: INK,
  fontSize: '0.82rem',
  fontWeight: 700,
  letterSpacing: '0.04em',
};

const stepHeading: CSSProperties = {
  margin: '0.2rem 0 0',
  color: INK,
  fontSize: '1.28rem',
  fontWeight: 700,
  lineHeight: 1.15,
};

const capturedPill: CSSProperties = {
  alignSelf: 'flex-start',
  margin: '0.7rem 0 0',
  background: '#e5f2ea',
  color: '#1f6b45',
  borderRadius: 999,
  padding: '0.38rem 0.8rem',
  fontWeight: 700,
  fontSize: '0.92rem',
};

const cameraLoading: CSSProperties = {
  position: 'absolute',
  inset: 0,
  zIndex: 3,
  display: 'flex',
  background: '#faf7f2',
};

const photoTag: CSSProperties = {
  position: 'absolute',
  left: 10,
  bottom: 10,
  background: 'rgba(255,255,255,0.94)',
  color: '#1a2e27',
  borderRadius: 999,
  padding: '0.28rem 0.65rem',
  fontSize: '0.78rem',
  fontWeight: 700,
};

const retakePill: CSSProperties = {
  position: 'absolute',
  top: 10,
  right: 10,
  background: 'rgba(26, 46, 39, 0.9)',
  color: '#fff',
  border: 'none',
  borderRadius: 999,
  padding: '0.62rem 0.95rem',
  fontWeight: 700,
  fontSize: '1rem',
  fontFamily: 'inherit',
  cursor: 'pointer',
  boxShadow: '0 2px 8px rgba(0,0,0,0.28)',
};

const clearPhoto: CSSProperties = {
  marginTop: 8,
  background: 'none',
  border: 'none',
  color: GREEN,
  fontWeight: 700,
  fontFamily: 'inherit',
  cursor: 'pointer',
  padding: 0,
};

const directionStyle: CSSProperties = {
  margin: '0.3rem 0 0.5rem',
  color: MUTED,
  fontSize: '0.92rem',
  lineHeight: 1.35,
  fontWeight: 600,
};

const cameraBox: CSSProperties = {
  position: 'relative',
  flex: 1,
  minHeight: 160,
  borderRadius: 18,
  overflow: 'hidden',
  background: '#d9d6d0',
  border: '1.5px solid #d5cdc0',
};

const videoStyle: CSSProperties = {
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  display: 'block',
  background: '#d9d6d0',
};

const flashButton: CSSProperties = {
  position: 'absolute',
  top: 12,
  right: 12,
  zIndex: 2,
  minHeight: 44,
  background: 'rgba(0,0,0,0.45)',
  color: '#fff',
  border: '1px solid #fff',
  borderRadius: 999,
  padding: '0.35rem 0.75rem',
  fontWeight: 700,
  fontFamily: 'inherit',
  cursor: 'pointer',
};

const flashButtonOn: CSSProperties = {
  background: '#fff',
  color: GREEN,
};

const focusRingStyle: CSSProperties = {
  position: 'absolute',
  width: 64,
  height: 64,
  marginLeft: -32,
  marginTop: -32,
  border: '2px solid #fff',
  borderRadius: '50%',
  boxShadow: '0 0 0 1px rgba(0,0,0,0.35)',
  pointerEvents: 'none',
  zIndex: 2,
};

const shutter: CSSProperties = {
  alignSelf: 'center',
  marginTop: 10,
  minHeight: 48,
  background: GREEN,
  color: '#fff',
  border: 'none',
  borderRadius: 999,
  padding: '0.7rem 1.15rem',
  fontWeight: 700,
  fontFamily: 'inherit',
  cursor: 'pointer',
  flexShrink: 0,
};

const skip: CSSProperties = {
  alignSelf: 'center',
  marginTop: 4,
  minHeight: 44,
  background: 'none',
  border: 'none',
  color: GREEN,
  fontWeight: 700,
  fontFamily: 'inherit',
  fontSize: '0.95rem',
  cursor: 'pointer',
  flexShrink: 0,
};

const starButton: CSSProperties = {
  marginTop: 12,
  width: 40,
  height: 40,
  background: 'none',
  border: 'none',
  padding: 0,
  cursor: 'pointer',
};

const backButton: CSSProperties = {
  alignSelf: 'center',
  marginTop: 0,
  minHeight: 44,
  background: 'none',
  border: 'none',
  color: GREEN,
  fontWeight: 700,
  padding: '0 12px',
  fontFamily: 'inherit',
  cursor: 'pointer',
  flexShrink: 0,
};

const textButton: CSSProperties = {
  background: 'none',
  border: 'none',
  color: GREEN,
  fontWeight: 700,
  padding: 0,
  fontFamily: 'inherit',
  cursor: 'pointer',
  alignSelf: 'flex-start',
};

const reviewLine: CSSProperties = {
  margin: '0.85rem 0 0',
  color: '#1a2e27',
  fontSize: '0.92rem',
  lineHeight: 1.45,
};

const primary: CSSProperties = {
  width: '100%',
  marginTop: '0.85rem',
  background: GREEN,
  color: '#fff',
  border: 'none',
  borderRadius: 999,
  padding: '0.75rem 0.9rem',
  fontWeight: 700,
  fontFamily: 'inherit',
  cursor: 'pointer',
};

const secondary: CSSProperties = {
  width: '100%',
  marginTop: '0.55rem',
  background: '#fff',
  color: GREEN,
  border: `2px solid ${GREEN}`,
  borderRadius: 999,
  padding: '0.7rem 0.9rem',
  fontWeight: 700,
  fontFamily: 'inherit',
  cursor: 'pointer',
};

const confirmBlock: CSSProperties = {
  marginTop: '1.6rem',
  marginBottom: '0.4rem',
};

const confirmQuestion: CSSProperties = {
  margin: 0,
  color: '#1a2e27',
  fontSize: '1.08rem',
  lineHeight: 1.45,
  textAlign: 'center',
};

const confirmRow: CSSProperties = {
  display: 'flex',
  gap: '0.85rem',
  marginTop: '1.45rem',
};

const confirmYes: CSSProperties = {
  ...primary,
  flex: 1,
  width: 'auto',
  marginTop: 0,
  minHeight: '3.5rem',
  fontSize: '1.08rem',
};

const confirmNo: CSSProperties = {
  ...secondary,
  flex: 1,
  width: 'auto',
  marginTop: 0,
  minHeight: '3.5rem',
  fontSize: '1.08rem',
};

const GRADE_BUTTON_CSS = `
.kyr-grade-primary:hover { background: #243f35 !important; }
.kyr-grade-primary:active { background: #1b332b !important; }
.kyr-grade-secondary:hover { background: #e7efe9 !important; }
.kyr-grade-secondary:active { background: #d5e4da !important; }
`;

const cant: CSSProperties = {
  margin: '0.8rem 0 0',
  color: '#1a2e27',
  fontSize: '0.95rem',
  lineHeight: 1.45,
};

const captureError: CSSProperties = {
  margin: '0.35rem 0 0',
  color: INK,
  fontSize: '0.92rem',
  lineHeight: 1.4,
  textAlign: 'center',
};

const blockedList: CSSProperties = {
  margin: '0.65rem 0 0',
  paddingLeft: '1.15rem',
  color: '#1a2e27',
  fontSize: '0.92rem',
  lineHeight: 1.45,
};

const frontPhoto: CSSProperties = {
  display: 'block',
  width: '100%',
  maxHeight: 220,
  objectFit: 'contain',
  borderRadius: 12,
  background: '#f4f0e8',
};

const productTitle: CSSProperties = {
  margin: '0.75rem 0 0',
  color: '#1a2e27',
  fontSize: '1.15rem',
  fontWeight: 700,
  lineHeight: 1.3,
};

const upcLine: CSSProperties = {
  margin: '0.35rem 0 0',
  color: '#5a635e',
  fontSize: '0.84rem',
};

const photo: CSSProperties = {
  width: '100%',
  maxHeight: 180,
  objectFit: 'cover',
  borderRadius: 10,
  background: '#111',
};
