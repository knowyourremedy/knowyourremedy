'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import type { RatingRecord } from '@/lib/ratingRecord';
import { touchLastActive } from '@/lib/account/lastActive';
import { normalizeAmazonFnsku } from '@/lib/scan/amazonFnsku';
import { barcodeCandidates } from '@/lib/scan/barcodeCandidates';
import { normalizeBarcode } from '@/lib/scan/outOfScope';
import { fetchRatingByBarcode, fetchRatingById } from '@/lib/ratings/supabaseRatings';
import { storedBarcodeMatches } from '@/lib/scan/liveCatalog';
import { fetchLiveProvisional } from '@/lib/search/liveProvisional';
import { isParkedBrowseRecord } from '@/lib/scan-preview/parkedBrowseIds';
import {
  getPreviewCabinetServerSnapshot,
  getPreviewCabinetSnapshot,
  getPreviewViewedServerSnapshot,
  getPreviewViewedSnapshot,
  getPreviouslyScannedServerSnapshot,
  type ViewedEntry,
  getPreviouslyScannedSnapshot,
  getSavedScansServerSnapshot,
  getSavedScansSnapshot,
  getStarredScansServerSnapshot,
  getStarredScansSnapshot,
  subscribePreviewCabinet,
  subscribePreviewViewed,
  subscribePreviouslyScanned,
  subscribeSavedScans,
  subscribeStarredScans,
  togglePreviewCabinetId,
  type PreviouslyScannedItem,
} from '@/lib/scan-preview/previewStorage';
import { useSearchIndex } from '@/lib/search/useSearchIndex';
import { useFamilyProfiles } from '@/components/account/FamilyProfileControls';
import CabinetSwitcherHost, { CabinetNamePill } from '@/components/account/CabinetSwitcherHost';
import { CABINET_PILL_ROW_PX, openProfileSwitcher } from '@/lib/account/cabinetSwitcher';
import { clearFamilySession, familyScanBlocked, refreshFamily, storedDogProfileId } from '@/lib/account/familyStore';
import { nextProfileId } from '@/lib/account/familyCabinet';
import { chooseFamilyProfile } from '@/lib/account/familyStore';
import { startAccountSync } from '@/lib/account/syncCabinetHistory';
import { assignCabinetLinks, cabinetLinksSnapshot, cabinetsForSavedItem, defaultCabinetId, itemInCabinet, ownerCabinetName, refreshCabinetLinks, removeCabinetLink, subscribeCabinetLinks } from '@/lib/account/cabinetLinks';
import { signOutThisDevice } from '@/lib/account/registerDevice';
import SaveCabinetSheet from '@/components/account/SaveCabinetSheet';
import AddFamilyMemberModal from '@/components/account/AddFamilyMemberModal';
import DeviceLimitModal from '@/components/account/DeviceLimitModal';
import { registerThisDevice } from '@/lib/account/registerDevice';
import { toggleSavedScanId } from '@/lib/scan-preview/previewClient';
import { readSession } from '@/lib/account/readSession';
import { isFoundingPlan, showLiveDeals } from '@/lib/deals/dealsGate';
import { supabase } from '@/lib/supabase';
import BrandLoadingScreen from '@/components/BrandLoadingScreen';
import ScannerStage from './ScannerStage';
import type { SearchViewState } from './SearchScreen';
import { parseViewSearch, pushViewUrl, replaceViewUrl, sanitizeCategory, type ViewTab, type ViewUrlState } from '@/lib/scan/viewUrl';
import { isSearchIndexStub } from '@/lib/search/searchIndex';
import { AppHeader, AppTabBar, type AppTab } from '@/components/app/AppChrome';
import FeedbackSheet from '@/components/app/FeedbackSheet';
import DogStrip from '@/components/dog/DogStrip';
import ChildStrip from '@/components/account/ChildAgeNotice';
import { childAgeGuard, labelAgeMismatch, saveAgeToast } from '@/lib/account/childAge';
import DogInvite from '@/components/dog/DogInvite';
import { dogCatalogMatch, dogCatalogReady, dogProductByBarcode, dogProductById, dogProducts, loadDogCatalog } from '@/lib/scan/dog/dogCatalog';
import { doseNoteForProduct, gradeDogProduct } from '@/lib/scan/dog/dogGrade';
import { dogCardsForFlags, dogGradeToVerdict, dogProductRecord, dogRecordForBarcode, isDogRecordId, dogProductIdFromRecord } from '@/lib/scan/dog/dogRecord';
import { presentDogScan, presentDogScans } from '@/lib/scan/dog/dogScanGrade';
import AddDogModal from '@/components/dog/AddDogModal';
import DogBeforeYouStart from '@/components/dog/DogBeforeYouStart';
import { acknowledgeDogNotice } from '@/lib/account/familyStore';
import { noteTrend } from '@/lib/deals/noteTrend';

const screenLoading = () => <BrandLoadingScreen fill />;

function memoizeScreenLoader<T>(load: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return () => {
    if (!pending) {
      pending = load().catch((err) => {
        pending = null;
        throw err;
      });
    }
    return pending;
  };
}

function warmQuietly(load: () => Promise<unknown>) {
  void load().catch(() => {});
}

const loadSearchScreen = memoizeScreenLoader(() => import('./SearchScreen'));
const loadHistoryScreen = memoizeScreenLoader(() => import('./HistoryScreen'));
const loadCabinetScreen = memoizeScreenLoader(async () => {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await import('./CabinetScreen');
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => window.setTimeout(resolve, 250 * (attempt + 1)));
    }
  }
  throw lastError;
});
const loadPostScanProductScreen = memoizeScreenLoader(() => import('./PostScanProductScreen'));
const loadDealsLiveScreen = memoizeScreenLoader(() => import('./DealsLiveScreen'));
const loadDealsBannerScreen = memoizeScreenLoader(() => import('./DealsBannerScreen'));

const CabinetScreen = dynamic(loadCabinetScreen, { loading: screenLoading });
const HistoryScreen = dynamic(loadHistoryScreen, { loading: screenLoading });
const PostScanProductScreen = dynamic(loadPostScanProductScreen, { loading: screenLoading });
const ScanCamera = dynamic(() => import('./ScanCamera'), { ssr: false, loading: screenLoading });
const SearchScreen = dynamic(loadSearchScreen, { loading: screenLoading });
const DealsBannerScreen = dynamic(loadDealsBannerScreen, { loading: screenLoading });
const DealsLiveScreen = dynamic(loadDealsLiveScreen, { loading: screenLoading });
const ScanMissScreen = dynamic(() => import('./ScanMissScreen').then((mod) => mod.ScanMissScreen), { loading: screenLoading });
const PhotoSubmitScreen = dynamic(() => import('./PhotoSubmitScreen'), { loading: screenLoading });
const InstantGradeFlow = dynamic(() => import('./InstantGradeFlow'), { loading: screenLoading });

const BRAND_GREEN = '#2d4a3e';
const CANVAS = '#f1ece2';
const CAMERA_ERROR = 'The camera could not be opened. Allow camera access in your browser settings and try again.';

type ChromeTab = ViewTab;

type Props = {
  initialBarcode?: string;
  initialMaster?: boolean;
  initialView?: ViewUrlState;
  dealsPreview?: boolean;
};

function recordsForIds(
  ids: string[],
  find: (id: string) => RatingRecord | undefined,
): RatingRecord[] {
  const seen = new Set<string>();
  const records: RatingRecord[] = [];
  for (const id of ids) {
    const record = find(id);
    if (!record || seen.has(record.id) || isParkedBrowseRecord(record)) continue;
    seen.add(record.id);
    records.push(record);
  }
  return records;
}

function stripPreviewId() {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  if (!params.has('id')) return;
  params.delete('id');
  const query = params.toString();
  const url = query ? `${window.location.pathname}?${query}` : window.location.pathname;
  window.history.replaceState(window.history.state, '', url);
}

async function readMasterFlag(token: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch('/api/master', {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
    if (!response.ok) return false;
    const body = await response.json() as { master?: unknown };
    return body.master === true;
  } catch (err) {
    console.error('master check failed', err instanceof Error ? err.message : 'unknown');
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

export default function ScanPreviewApp({
  initialBarcode,
  initialMaster = false,
  initialView,
  dealsPreview = false,
}: Props) {
  const catalog = useSearchIndex();
  const start = initialView;
  const [selectedId, setSelectedId] = useState(start?.item ?? '');
  const [tab, setTab] = useState<ChromeTab>(start?.tab ?? 'home');
  const [dealHighlight, setDealHighlight] = useState<string | null>(start?.deal ?? null);
  const family = useFamilyProfiles();
  const activeDog = family.profiles.find((profile) => profile.id === family.activeId && profile.relationship === 'dog') ?? null;
  const activeChild = family.profiles.find((profile) => profile.id === family.activeId && profile.relationship === 'child') ?? null;
  const childGuard = childAgeGuard(activeChild);
  const activeProfile = family.profiles.find((profile) => profile.id === family.activeId) ?? null;
  useEffect(() => {
    if (!family.ready || family.loadFailed) return;
    try {
      if (activeDog) {
        window.localStorage.setItem('kyr_dog_profile_id', activeDog.id);
        window.sessionStorage.setItem('kyr_dog_profile_id', activeDog.id);
      } else {
        window.localStorage.removeItem('kyr_dog_profile_id');
        window.sessionStorage.removeItem('kyr_dog_profile_id');
      }
    } catch {
      // The dog grade route still checks the profile on the server.
    }
  }, [activeDog, family.ready, family.loadFailed]);
  const dogWeight = activeDog?.weight_lbs ?? null;
  const [dogCatalogLoaded, setDogCatalogLoaded] = useState(false);
  const [cabinetChunkReady, setCabinetChunkReady] = useState(false);
  const [screenProfileId, setScreenProfileId] = useState<string | null>(null);
  const [shownTab, setShownTab] = useState<ChromeTab>(start?.tab ?? 'home');
  const [switchOverlay, setSwitchOverlay] = useState(false);
  const dogSearchRecords = useMemo(
    () => (dogCatalogLoaded ? dogProducts().map((product) => dogProductRecord(product, dogWeight)) : []),
    [dogCatalogLoaded, dogWeight],
  );
  const dogSearchCategories = useMemo(
    () => [...new Set(dogCatalogLoaded ? dogProducts().map((product) => product.category || 'Dog') : [])],
    [dogCatalogLoaded],
  );
  const [dogInvite, setDogInvite] = useState<{ name: string; brand: string; imageUrl: string | null } | null>(null);
  useEffect(() => {
    if (!activeDog && !dogInvite) return;
    let cancelled = false;
    const load = async () => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          await loadDogCatalog();
          if (cancelled) return;
          setDogCatalogLoaded(true);
          setExtra((current) => {
            const next = new Map(current);
            for (const product of dogProducts()) next.set(`dog:${product.id}`, dogProductRecord(product, dogWeight));
            return next;
          });
          return;
        } catch {
          await new Promise((resolve) => window.setTimeout(resolve, 250 * (attempt + 1)));
        }
      }
      if (!cancelled) setDogCatalogLoaded(false);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [activeDog, dogInvite, dogWeight]);

  useEffect(() => {
    let cancelled = false;
    void loadCabinetScreen().then(() => {
      if (!cancelled) setCabinetChunkReady(true);
    }).catch(() => {
      if (!cancelled) setCabinetChunkReady(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!family.ready || !family.activeId) return;
    if (activeDog && !dogCatalogLoaded && screenProfileId) return;
    setScreenProfileId(family.activeId);
  }, [family.ready, family.activeId, activeDog, dogCatalogLoaded, screenProfileId]);

  useEffect(() => {
    if (tab === 'cabinet' && !cabinetChunkReady) return;
    setShownTab(tab);
  }, [tab, cabinetChunkReady]);

  const screenProfile = family.profiles.find((profile) => profile.id === screenProfileId) ?? null;
  const heldDog = screenProfileId ? (screenProfile?.relationship === 'dog' ? screenProfile : null) : activeDog;
  const heldDogWeight = heldDog?.weight_lbs ?? null;
  const switchPending = Boolean(
    (family.activeId && screenProfileId && family.activeId !== screenProfileId)
    || (tab === 'cabinet' && shownTab !== 'cabinet'),
  );

  useEffect(() => {
    if (!switchPending) {
      setSwitchOverlay(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setSwitchOverlay(true), 200);
    return () => window.clearTimeout(timer);
  }, [switchPending]);
  const hasDogProfile = family.profiles.some((profile) => profile.relationship === 'dog');
  const [sessionDogAck, setSessionDogAck] = useState<string | null>(null);
  const pendingDogNotice = activeDog && !activeDog.dog_notice_ack_at && sessionDogAck !== activeDog.id ? activeDog : null;
  const [inviteAddDog, setInviteAddDog] = useState(false);
  const [cabinetSheetOpen, setCabinetSheetOpen] = useState(false);
  const [switcherSheetOpen, setSwitcherSheetOpen] = useState(false);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [masterCheckedToken, setMasterCheckedToken] = useState<string | null>(null);
  const [planCheckedToken, setPlanCheckedToken] = useState<string | null>(null);
  const [productOpen, setProductOpen] = useState(
    Boolean(start?.item) || (Boolean(initialBarcode?.trim()) && !normalizeAmazonFnsku(initialBarcode ?? '')),
  );
  const [toast, setToast] = useState<string | null>(null);
  const [toastWarn, setToastWarn] = useState(false);
  const [searchState, setSearchState] = useState<SearchViewState>({
    query: start?.tab === 'search' ? start.query : '',
    selectedCategory: start?.tab === 'search' ? start.category : null,
    selectedVerdicts: start?.tab === 'search' ? start.verdicts : [],
    selectedForms: start?.tab === 'search' ? start.forms : [],
    kidsOnly: start?.tab === 'search' ? start.kids : false,
    listScrollTop: 0,
  });
  const [cabinetLandKey, setCabinetLandKey] = useState(0);
  const [extra, setExtra] = useState<ReadonlyMap<string, RatingRecord>>(() => new Map());
  const initialStoreBarcode = normalizeAmazonFnsku(initialBarcode ?? '');
  const [isMasterUser, setIsMasterUser] = useState(initialMaster);
  const [isFoundingMember, setIsFoundingMember] = useState(false);
  const [missCode, setMissCode] = useState<string | null>(initialStoreBarcode ? '' : null);
  const [storeBarcode, setStoreBarcode] = useState<string | null>(initialStoreBarcode);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [instantOpen, setInstantOpen] = useState(false);
  const [screenshotOpen, setScreenshotOpen] = useState(false);
  const [knownOutOfScope, setKnownOutOfScope] = useState<{ category: string; productName: string; brandName: string } | null>(null);
  const [scopeOverride, setScopeOverride] = useState(false);
  const missSerial = useRef(0);
  const [cameraOpen, setCameraOpen] = useState(false);
  const pillShows = Boolean(
    !cameraOpen
    && family.profiles.length >= 2
    && activeProfile
    && (tab === 'home' || tab === 'deals'),
  );
  const [lookupBusy, setLookupBusy] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [productMissing, setProductMissing] = useState(false);
  const cabinetJson = useSyncExternalStore(
    subscribePreviewCabinet,
    getPreviewCabinetSnapshot,
    getPreviewCabinetServerSnapshot,
  );
  const viewedJson = useSyncExternalStore(
    subscribePreviewViewed,
    getPreviewViewedSnapshot,
    getPreviewViewedServerSnapshot,
  );
  const cabinetIds = useMemo(() => JSON.parse(cabinetJson) as string[], [cabinetJson]);
  const viewedEntries = useMemo(() => JSON.parse(viewedJson) as ViewedEntry[], [viewedJson]);
  const scannedJson = useSyncExternalStore(
    subscribePreviouslyScanned,
    getPreviouslyScannedSnapshot,
    getPreviouslyScannedServerSnapshot,
  );
  const scanned = useMemo(() => JSON.parse(scannedJson) as PreviouslyScannedItem[], [scannedJson]);
  const savedScanJson = useSyncExternalStore(
    subscribeSavedScans,
    getSavedScansSnapshot,
    getSavedScansServerSnapshot,
  );
  const savedScanIds = useMemo(() => JSON.parse(savedScanJson) as string[], [savedScanJson]);
  const starredJson = useSyncExternalStore(
    subscribeStarredScans,
    getStarredScansSnapshot,
    getStarredScansServerSnapshot,
  );
  const savedScans = useMemo(
    () => JSON.parse(starredJson) as PreviouslyScannedItem[],
    [starredJson],
  );

  function remember(record: RatingRecord) {
    setExtra((current) => {
      const next = new Map(current);
      next.set(record.id, record);
      if (record.formulaId && !next.has(record.formulaId)) next.set(record.formulaId, record);
      return next;
    });
    void import('@/lib/ratings/useRatingCatalog').then(({ presentRatingRecord }) => {
      const shown = presentRatingRecord(record);
      if (shown === record) return;
      setExtra((current) => {
        const existing = current.get(record.id);
        if (existing && existing !== record && existing.id !== record.id) return current;
        const next = new Map(current);
        next.set(shown.id, shown);
        if (shown.formulaId && (!next.has(shown.formulaId) || next.get(shown.formulaId) === record)) {
          next.set(shown.formulaId, shown);
        }
        return next;
      });
    }).catch(() => {});
  }

  function findListed(id: string): RatingRecord | undefined {
    if (isDogRecordId(id) && dogCatalogReady()) {
      const product = dogProductById(dogProductIdFromRecord(id));
      if (product) return dogProductRecord(product, dogWeight);
    }
    const listed = extra.get(id) ?? catalog.byId.get(id);
    if (listed) return listed;
    return undefined;
  }

  function findRecord(id: string): RatingRecord | undefined {
    return findListed(id);
  }

  const storedRecord = selectedId ? findListed(selectedId) : undefined;
  const fullRecord = storedRecord && !isSearchIndexStub(storedRecord) ? storedRecord : undefined;
  const cabinetRecords = useMemo(
    () => recordsForIds(cabinetIds, (id) => findListed(id)),
    [cabinetIds, catalog.byId, extra, dogCatalogLoaded, dogWeight],
  );
  useEffect(() => {
    stripPreviewId();
  }, []);

  const categoryCursor = useRef(searchState.selectedCategory);

  useEffect(() => {
    const query = searchState.query.trim();
    if (tab !== 'search' || query.length < 2) return undefined;
    const timer = window.setTimeout(() => {
      noteTrend({ kind: 'search', category: searchState.selectedCategory ?? '' });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [searchState.query, searchState.selectedCategory, tab]);

  useEffect(() => {
    const onPop = () => {
      const parsed = parseViewSearch(window.location.search);
      categoryCursor.current = parsed.category;
      setTab(parsed.tab);
      setSearchState((current) => ({
        ...current,
        query: parsed.query,
        selectedCategory: parsed.category,
        selectedVerdicts: parsed.verdicts,
        selectedForms: parsed.forms,
        kidsOnly: parsed.kids,
        listScrollTop: 0,
      }));
      if (parsed.item) {
        setSelectedId(parsed.item);
        setProductMissing(false);
        setProductOpen(true);
      } else {
        setProductOpen(false);
      }
      setDealHighlight(parsed.deal);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const view = {
      tab,
      query: searchState.query,
      category: searchState.selectedCategory,
      verdicts: searchState.selectedVerdicts,
      forms: searchState.selectedForms ?? [],
      kids: searchState.kidsOnly === true,
      item: productOpen && selectedId ? selectedId : null,
      deal: tab === 'deals' ? dealHighlight : null,
    };
    const previous = categoryCursor.current;
    const next = searchState.selectedCategory;
    categoryCursor.current = next;
    if (tab === 'search' && !previous && next) {
      pushViewUrl(view);
      return;
    }
    replaceViewUrl(view);
  }, [tab, searchState, productOpen, selectedId, dealHighlight]);

  useEffect(() => {
    if (catalog.status !== 'ready' || catalog.categories.length === 0) return;
    const category = sanitizeCategory(searchState.selectedCategory, catalog.categories);
    if (category === searchState.selectedCategory) return;
    setSearchState((current) => ({ ...current, selectedCategory: category }));
  }, [catalog.status, catalog.categories, searchState.selectedCategory]);

  useEffect(() => {
    if (!productOpen || !selectedId) return;
    const cached = extra.get(selectedId);
    if (cached && !isSearchIndexStub(cached)) return;
    if (catalog.status === 'loading') return;
    let cancelled = false;
    fetchRatingById(selectedId).then((result) => {
      if (cancelled) return;
      if (!result.ok || !result.record) {
        setProductMissing(true);
        return;
      }
      remember(result.record);
    });
    return () => {
      cancelled = true;
    };
  }, [productOpen, selectedId, catalog.status, extra]);

  useEffect(() => {
    const code = initialBarcode?.trim();
    if (!code) return;
    const fnsku = normalizeAmazonFnsku(code);
    if (fnsku) {
      setStoreBarcode(fnsku);
      setMissCode('');
      setProductOpen(false);
      setCameraOpen(false);
      setLookupBusy(false);
      setTab('home');
      return;
    }
    if (!family.ready) return;
    let cancelled = false;
    const openHumanBarcode = () => {
      fetchRatingByBarcode(code).then((result) => {
        if (cancelled) return;
        if (result.ok && result.record) {
          if (activeDog) {
            setProductOpen(false);
            setToast('This is a human product. Dog profiles grade dog treats, medicines and supplements.');
            return;
          }
          remember(result.record);
          setSelectedId(result.record.id);
          setProductOpen(true);
          return;
        }
        fetchLiveProvisional({ barcode: code }).then((rows) => {
          if (cancelled) return;
          const hit = rows.find((row) => storedBarcodeMatches(row.barcode, code));
          if (!hit) {
            if (result.ok) noteMiss(code);
            return;
          }
          if (activeDog) {
            setProductOpen(false);
            setToast('This is a human product. Dog profiles grade dog treats, medicines and supplements.');
            return;
          }
          remember(hit);
          setSelectedId(hit.id);
          setProductOpen(true);
        });
      });
    };
    if (activeDog) {
      void loadDogCatalog().then(() => {
        if (cancelled) return;
        const record = dogRecordForBarcode(code, dogWeight);
        if (!record) {
          openHumanBarcode();
          return;
        }
        remember(record);
        setSelectedId(record.id);
        setProductOpen(true);
      }).catch(() => {
        if (!cancelled) openHumanBarcode();
      });
      return () => {
        cancelled = true;
      };
    }
    openHumanBarcode();
    return () => {
      cancelled = true;
    };
  }, [initialBarcode, family.ready, activeDog, dogWeight]);

  useEffect(() => {
    let cancelled = false;
    if (!sessionReady) return undefined;
    if (!accessToken) {
      void Promise.resolve().then(() => {
        if (cancelled) return;
        setIsMasterUser(false);
        setMasterCheckedToken('');
      });
      return () => {
        cancelled = true;
      };
    }
    readMasterFlag(accessToken).then((master) => {
      if (cancelled) return;
      setIsMasterUser(master);
      setMasterCheckedToken(accessToken);
    });
    return () => {
      cancelled = true;
    };
  }, [accessToken, sessionReady]);

  function noteMiss(code: string) {
    setStoreBarcode(null);
    const serial = missSerial.current + 1;
    missSerial.current = serial;
    console.info('scan miss', { upc: code, at: new Date().toISOString() });
    stripPreviewId();
    setMissCode(code);
    setKnownOutOfScope(null);
    setScopeOverride(false);
    setProductOpen(false);
    setCameraOpen(false);
    setInstantOpen(!blockScanUntilFamilyLoads());
    setLookupBusy(false);
    setTab('home');
    const digits = normalizeBarcode(code);
    if (digits.length < 8) return;
    void (async () => {
      try {
        const { data } = await readSession();
        const access = data.session?.access_token;
        if (!access || missSerial.current !== serial) return;
        const response = await fetch(`/api/out-of-scope?barcode=${encodeURIComponent(digits)}`, {
          headers: { Authorization: `Bearer ${access}` },
        });
        if (!response.ok || missSerial.current !== serial) return;
        const body = await response.json() as {
          outOfScope?: boolean;
          category?: string;
          productName?: string;
          brandName?: string;
        };
        if (!body.outOfScope || missSerial.current !== serial) return;
        setInstantOpen(false);
        setKnownOutOfScope({
          category: body.category ?? '',
          productName: body.productName ?? '',
          brandName: body.brandName ?? '',
        });
        if (!activeDog && body.category === 'pet') {
          setDogInvite({ name: body.productName || 'This product', brand: body.brandName ?? '', imageUrl: null });
          void loadDogCatalog().then(() => {
            const hit = dogCatalogMatch(body.productName ?? '') ?? dogProductByBarcode(digits);
            if (!hit) return;
            setDogInvite({
              name: body.productName || hit.name,
              brand: body.brandName || hit.brand,
              imageUrl: hit.imageUrl,
            });
          }).catch(() => undefined);
        }
      } catch {
        // A failed lookup stays on the normal barcode miss.
      }
    })();
  }

  function showStoreSticker(fnsku: string) {
    missSerial.current += 1;
    setStoreBarcode(fnsku);
    setMissCode('');
    setKnownOutOfScope(null);
    setScopeOverride(false);
    setProductOpen(false);
    setCameraOpen(false);
    setInstantOpen(false);
    setPhotoOpen(false);
    setLookupBusy(false);
    setCameraError(null);
    setTab('home');
  }

  function lookupBarcode(code: string) {
    setStoreBarcode(null);
    void touchLastActive();
    const candidates = barcodeCandidates(code);
    if (candidates.length === 0) return;
    setLookupBusy(true);
    const tryNext = (index: number) => {
      const candidate = candidates[index];
      if (!candidate) {
        fetchLiveProvisional().then((rows) => {
          const hit = rows.find((row) => candidates.some((code) => storedBarcodeMatches(row.barcode, code)));
          if (!hit) {
            noteMiss(candidates[0]);
            return;
          }
          setLookupBusy(false);
          setMissCode(null);
          setCameraError(null);
          remember(hit);
          noteTrend({
            kind: 'scan',
            productId: hit.id,
            brand: hit.brand,
            category: hit.category,
            activeName: hit.activeIngredients[0]?.name ?? '',
          });
          selectProduct(hit.id);
        });
        return;
      }
      fetchRatingByBarcode(candidate).then((result) => {
        if (!result.ok) {
          setLookupBusy(false);
          setCameraError(result.error);
          setCameraOpen(false);
          setTab('home');
          return;
        }
        if (!result.record) {
          tryNext(index + 1);
          return;
        }
        setLookupBusy(false);
        setMissCode(null);
        setCameraError(null);
        if (activeDog) {
          setCameraOpen(false);
          setToast('This is a human product. Dog profiles grade dog treats, medicines and supplements.');
          return;
        }
        remember(result.record);
        noteTrend({
          kind: 'scan',
          productId: result.record.id,
          brand: result.record.brand,
          category: result.record.category,
          activeName: result.record.activeIngredients[0]?.name ?? '',
        });
        selectProduct(result.record.id);
      });
    };
    if (activeDog) {
      void loadDogCatalog().then(() => {
        for (const candidate of candidates) {
          const hit = dogProductByBarcode(candidate);
          if (!hit) continue;
          setLookupBusy(false);
          setMissCode(null);
          remember(dogProductRecord(hit, dogWeight));
          selectProduct(`dog:${hit.id}`);
          return;
        }
        tryNext(0);
      }).catch(() => tryNext(0));
      return;
    }
    tryNext(0);
  }

  function dogProfileStillLoading(): boolean {
    if (!family.ready || familyScanBlocked(family)) return true;
    try {
      const storedDog = storedDogProfileId();
      if (storedDog && !family.profiles.some((profile) => profile.id === storedDog)) return true;
    } catch {
      // A blocked session store should not start a human scan over a dog profile.
    }
    return false;
  }

  function blockScanUntilFamilyLoads(): boolean {
    if (!dogProfileStillLoading()) return false;
    if (family.loadFailed && family.userId) {
      setToast('Could not load profiles. Try again.');
      if (family.retriesExhausted) void refreshFamily(family.userId);
    }
    return true;
  }

  function openCamera() {
    if (blockScanUntilFamilyLoads()) return;
    missSerial.current += 1;
    stripPreviewId();
    setKnownOutOfScope(null);
    setScopeOverride(false);
    setCameraError(null);
    setToast(null);
    setPhotoOpen(false);
    setInstantOpen(false);
    setProductOpen(false);
    setMissCode(null);
    setStoreBarcode(null);
    setCameraOpen(true);
  }

  function openPhotos() {
    stripPreviewId();
    setInstantOpen(false);
    setPhotoOpen(true);
    setProductOpen(false);
    setCameraOpen(false);
    setTab('home');
  }

  function openInstantGrade(override = false) {
    if (blockScanUntilFamilyLoads()) return;
    stripPreviewId();
    setScopeOverride(override);
    setPhotoOpen(false);
    setProductOpen(false);
    setCameraOpen(false);
    setInstantOpen(true);
    setTab('home');
  }

  function openCatalogMatch(id: string) {
    setInstantOpen(false);
    setPhotoOpen(false);
    setMissCode(null);
    setCameraOpen(false);
    selectProduct(id);
  }

  function patchSearch(patch: Partial<SearchViewState>) {
    setSearchState((current) => {
      const keys = Object.keys(patch) as Array<keyof SearchViewState>;
      const unchanged = keys.every((key) => {
        const next = patch[key];
        const prev = current[key];
        if (Array.isArray(next) && Array.isArray(prev)) {
          return next.length === prev.length && next.every((value, index) => value === prev[index]);
        }
        return next === prev;
      });
      return unchanged ? current : { ...current, ...patch };
    });
  }

  function selectProduct(id: string) {
    setSelectedId(id);
    setProductOpen(true);
    setProductMissing(false);
    setCameraOpen(false);
    const listed = findListed(id);
    if (listed && !isSearchIndexStub(listed)) {
      remember(listed);
      return;
    }
    if (isDogRecordId(id)) {
      setProductMissing(true);
      return;
    }
    fetchRatingById(id).then((result) => {
      if (result.ok && result.record) {
        remember(result.record);
        return;
      }
      fetchLiveProvisional({ id }).then((rows) => {
        const row = rows.find((item) => item.id === id);
        if (row) remember(row);
        else setProductMissing(true);
      });
    });
  }

  function goTab(next: ChromeTab) {
    if (next !== 'deals') {
      setDealHighlight(null);
    }
    stripPreviewId();
    setTab(next);
    setProductOpen(false);
    setCameraOpen(false);
    setScreenshotOpen(false);
    setStoreBarcode(null);
    setToast(null);
    if (next === 'home') {
      setMissCode(null);
      setPhotoOpen(false);
      setInstantOpen(false);
    }
    if (next === 'cabinet') setCabinetLandKey((value) => value + 1);
  }

  function seeOnDeal(id: string) {
    setDealHighlight(id);
    goTab('deals');
  }

  function scanSave(id: string): boolean {
    return savedScanIds.includes(id) || scanned.some((item) => item.id === id);
  }

  function setBottleSaved(id: string, saved: boolean) {
    if (scanSave(id)) {
      if (savedScanIds.includes(id) !== saved) toggleSavedScanId(id);
      return;
    }
    if (cabinetIds.includes(id) !== saved) togglePreviewCabinetId(id);
  }

  function handleToggleSaved(id: string): boolean | 'picker' {
    const already = cabinetIds.includes(id) || savedScanIds.includes(id);
    const dogItem = isDogRecordId(id);
    if ((dogItem && !activeDog) || (!dogItem && activeDog)) {
      setToast(dogItem ? 'Dog products save to a dog Cabinet.' : 'Human products save to a human Cabinet.');
      return already;
    }
    const humanCabinets = family.profiles.filter((profile) => profile.relationship !== 'dog');
    const dogCabinets = family.profiles.filter((profile) => profile.relationship === 'dog');
    if (dogItem) {
      if (dogCabinets.length >= 2) {
        setSavePickInitial(already ? cabinetsForSavedItem(id, defaultId, cabinetLinks, dogCabinetIds).filter((cabinetId) => dogCabinets.some((dog) => dog.id === cabinetId)) : (activeDog ? [activeDog.id] : []));
        setSavePickId(id);
        return 'picker';
      }
      const dogId = activeDog?.id ?? dogCabinets[0]?.id;
      if (!dogId) {
        setToast('Dog products save to a dog Cabinet.');
        return already;
      }
      if (already) {
        setBottleSaved(id, false);
        if (family.userId) void assignCabinetLinks(family.userId, id, []);
        return false;
      }
      setBottleSaved(id, true);
      if (family.userId) void assignCabinetLinks(family.userId, id, [dogId]);
      return true;
    }
    if (humanCabinets.length >= 2) {
      setSavePickInitial(already ? cabinetsForSavedItem(id, defaultId, cabinetLinks, dogCabinetIds) : (defaultId ? [defaultId] : humanCabinets[0] ? [humanCabinets[0].id] : []));
      setSavePickId(id);
      return 'picker';
    }
    if (already) {
      setBottleSaved(id, false);
      if (family.userId) void assignCabinetLinks(family.userId, id, []);
      return false;
    }
    setBottleSaved(id, true);
    const humanId = humanCabinets[0]?.id ?? defaultId;
    if (family.userId && humanId) void assignCabinetLinks(family.userId, id, [humanId]);
    const savedProfile = family.profiles.find((profile) => profile.id === humanId);
    const guard = childAgeGuard(savedProfile);
    if (labelAgeMismatch(guard, findRecord(id)) && guard) {
      setToastWarn(true);
      setToast(saveAgeToast(guard.name));
    }
    return true;
  }

  useEffect(() => {
    const nav = document.querySelector('body > nav');
    if (!nav) {
      document.documentElement.style.setProperty('--kyr-nav-h', '0px');
      return;
    }
    const apply = () => {
      const height = Math.ceil(nav.getBoundingClientRect().height);
      document.documentElement.style.setProperty('--kyr-nav-h', `${height}px`);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(nav);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const apply = (token: string | null) => {
      if (!cancelled) setAccessToken(token);
    };
    void readSession().then(({ data }) => {
      apply(data.session?.access_token ?? null);
      if (!cancelled) setSessionReady(true);
    }).catch(() => {
      if (!cancelled) setSessionReady(true);
    });
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      apply(session?.access_token ?? null);
      if (!cancelled) setSessionReady(true);
    });
    return () => {
      cancelled = true;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!accessToken) {
      void Promise.resolve().then(() => {
        if (cancelled) return;
        setIsFoundingMember(false);
        setPlanCheckedToken('');
      });
      return () => {
        cancelled = true;
      };
    }
    void readSession().then(async ({ data }) => {
      const id = data.session?.user?.id;
      if (!id) {
        if (!cancelled) {
          setIsFoundingMember(false);
          setPlanCheckedToken(accessToken);
        }
        return;
      }
      const { data: row, error } = await supabase
        .from('profiles')
        .select('plan_status')
        .eq('id', id)
        .maybeSingle();
      if (cancelled) return;
      setIsFoundingMember(!error && isFoundingPlan(row?.plan_status));
      setPlanCheckedToken(accessToken);
    }).catch(() => {
      if (!cancelled) {
        setIsFoundingMember(false);
        setPlanCheckedToken(accessToken);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const profileKey = family.profiles.map((profile) => `${profile.id}:${profile.created_at}`).join('|');
  const needsProfilePick = false;
  const linkJson = useSyncExternalStore(subscribeCabinetLinks, () => JSON.stringify(cabinetLinksSnapshot(family.userId)), () => '{}');
  const cabinetLinks = useMemo(() => JSON.parse(linkJson) as Record<string, string[]>, [linkJson]);
  const defaultId = defaultCabinetId(family.profiles);
  const dogCabinetIds = family.profiles.filter((profile) => profile.relationship === 'dog').map((profile) => profile.id);
  const activeCabinetId = family.activeId ?? defaultId;
  const screenCabinetId = screenProfileId ?? activeCabinetId;
  const visibleCabinetIds = useMemo(
    () => cabinetIds.filter((id) => itemInCabinet(id, activeCabinetId, defaultId, cabinetLinks, dogCabinetIds)),
    [cabinetIds, activeCabinetId, defaultId, cabinetLinks, dogCabinetIds],
  );
  const screenVisibleCabinetIds = useMemo(
    () => cabinetIds.filter((id) => itemInCabinet(id, screenCabinetId, defaultId, cabinetLinks, dogCabinetIds)),
    [cabinetIds, screenCabinetId, defaultId, cabinetLinks, dogCabinetIds],
  );
  const visibleSavedScans = useMemo(
    () => savedScans.filter((scan) => itemInCabinet(scan.id, activeCabinetId, defaultId, cabinetLinks, dogCabinetIds) && (activeDog ? isDogRecordId(scan.id) : !isDogRecordId(scan.id))),
    [savedScans, activeCabinetId, defaultId, cabinetLinks, activeDog, dogCabinetIds],
  );
  const screenVisibleSavedScans = useMemo(
    () => savedScans.filter((scan) => itemInCabinet(scan.id, screenCabinetId, defaultId, cabinetLinks, dogCabinetIds) && (heldDog ? isDogRecordId(scan.id) : !isDogRecordId(scan.id))),
    [savedScans, screenCabinetId, defaultId, cabinetLinks, heldDog, dogCabinetIds],
  );
  const cabinetSavedCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const profile of family.profiles) {
      counts[profile.id] = cabinetIds.filter((id) => itemInCabinet(id, profile.id, defaultId, cabinetLinks, dogCabinetIds)).length
        + savedScanIds.filter((id) => itemInCabinet(id, profile.id, defaultId, cabinetLinks, dogCabinetIds)).length;
    }
    return counts;
  }, [family.profiles, cabinetIds, savedScanIds, defaultId, cabinetLinks, dogCabinetIds]);
  const [savePickId, setSavePickId] = useState<string | null>(null);
  const [savePickInitial, setSavePickInitial] = useState<string[]>([]);
  const [addFromSave, setAddFromSave] = useState(false);
  const [deviceBlock, setDeviceBlock] = useState<string | null>(null);
  const dealsAccessReady = dealsPreview || (sessionReady && (!accessToken || (masterCheckedToken === accessToken && planCheckedToken === accessToken)));

  useEffect(() => {
    if (!accessToken || !family.ready) return;
    let stop = () => {};
    let cancelled = false;
    void refreshCabinetLinks(family.userId).then(() => {
      if (!cancelled) stop = startAccountSync(accessToken);
    });
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshCabinetLinks(family.userId);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      stop();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [accessToken, family.ready, family.userId, profileKey]);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    const check = () => {
      void registerThisDevice(accessToken).then((result) => {
        if (cancelled) return;
        if (result.signedOut) {
          clearFamilySession();
          void supabase.auth.signOut({ scope: 'local' });
          return;
        }
        if (result.blocked) setDeviceBlock(result.oldestLabel);
      });
    };
    check();
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [accessToken]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => { setToast(null); setToastWarn(false); }, 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const liveDeals = showLiveDeals({
    isMaster: isMasterUser,
    isFounding: isFoundingMember,
    signedIn: Boolean(accessToken),
    dealsPreview,
  });

  function warmTab(next: AppTab) {
    if (next === 'search') warmQuietly(loadSearchScreen);
    else if (next === 'history') warmQuietly(loadHistoryScreen);
    else if (next === 'cabinet') warmQuietly(loadCabinetScreen);
    else if (next === 'deals') {
      if (!dealsAccessReady) {
        warmQuietly(loadDealsLiveScreen);
        warmQuietly(loadDealsBannerScreen);
        return;
      }
      warmQuietly(liveDeals ? loadDealsLiveScreen : loadDealsBannerScreen);
    }
  }

  useEffect(() => {
    let cancelled = false;
    let idleId: number | undefined;
    let timeoutId: number | undefined;
    const warmMainTabs = () => {
      void (async () => {
        await loadSearchScreen().catch(() => {});
        if (cancelled) return;
        await loadHistoryScreen().catch(() => {});
        if (cancelled) return;
        await loadCabinetScreen().catch(() => {});
        if (cancelled) return;
        await loadPostScanProductScreen().catch(() => {});
      })();
    };
    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(() => {
        if (!cancelled) warmMainTabs();
      }, { timeout: 400 });
    } else {
      timeoutId = window.setTimeout(() => {
        if (!cancelled) warmMainTabs();
      }, 300);
    }
    return () => {
      cancelled = true;
      if (idleId !== undefined && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, []);

  useEffect(() => {
    if (!dealsAccessReady) return;
    warmQuietly(liveDeals ? loadDealsLiveScreen : loadDealsBannerScreen);
  }, [dealsAccessReady, liveDeals]);

  const desktopFrame = useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia('(min-width: 431px)');
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    },
    () => window.matchMedia('(min-width: 431px)').matches,
    () => false,
  );

  return (
    <main style={{
      background: CANVAS,
      height: 'calc(100dvh - var(--kyr-nav-h, 5.5rem))',
      maxHeight: 'calc(100dvh - var(--kyr-nav-h, 5.5rem))',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      padding: desktopFrame ? '0.65rem 0.5rem 0' : 0,
      overflow: 'hidden',
      fontFamily: 'var(--font-inter), sans-serif',
    }}>
      <style>{'body { padding-bottom: 0 !important; }'}</style>
      <div style={{
        maxWidth: desktopFrame ? 430 : '100%',
        margin: '0 auto',
        width: '100%',
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
      }}>
        <div style={{
          background: CANVAS,
          border: desktopFrame ? '1px solid #e8e0d0' : 'none',
          borderRadius: desktopFrame ? 16 : 0,
          overflow: 'hidden',
          boxShadow: desktopFrame ? '0 8px 24px rgba(45, 74, 62, 0.06)' : 'none',
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
        }}>
          {!cameraOpen && !instantOpen && pillShows && activeProfile ? (
            <div style={{
              height: CABINET_PILL_ROW_PX,
              display: 'flex',
              alignItems: 'center',
              padding: '0 10px',
              background: CANVAS,
              boxSizing: 'border-box',
              flexShrink: 0,
            }}>
              <CabinetNamePill
                profile={activeProfile}
                naming={tab === 'home' ? 'name' : 'cabinet'}
                onOpen={() => openProfileSwitcher(tab === 'home' ? 'name' : 'cabinet')}
              />
            </div>
          ) : null}
          {!cameraOpen ? <AppHeader isMaster={isMasterUser} active={tab} dog={Boolean(activeDog)} /> : null}
          <FeedbackSheet />
          <CabinetSwitcherHost
            naming={tab === 'home' ? 'name' : 'cabinet'}
            savedCounts={cabinetSavedCounts}
            masterExempt={isMasterUser}
            onBlockingChange={setSwitcherSheetOpen}
          />
          {!cameraOpen && !instantOpen && heldDog && !pillShows ? <DogStrip dogName={heldDog.name} /> : null}
          {!cameraOpen && !instantOpen && !heldDog && childGuard && !pillShows ? <ChildStrip name={childGuard.name} age={childGuard.age} guard={childGuard} /> : null}
          {switchOverlay ? (
            <div
              aria-busy="true"
              aria-label="Loading"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 45,
                background: 'rgba(250,247,242,0.72)',
                display: 'flex',
              }}
            >
              <BrandLoadingScreen fill />
            </div>
          ) : null}
          <div style={{
            flex: 1,
            overflow: cameraOpen || productOpen || instantOpen || screenshotOpen || tab === 'search' ? 'hidden' : 'auto',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            overflowX: 'clip',
            minHeight: 0,
            width: '100%',
            maxWidth: '100%',
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
          }}>
            {cameraOpen && (
              <ScannerStage
                mode="camera"
                onScan={openCamera}
                onClose={() => setCameraOpen(false)}
                cameraError={cameraError}
                camera={(
                  <ScanCamera
                    onCode={(code) => {
                      setCameraOpen(false);
                      lookupBarcode(code);
                    }}
                    onStoreBarcode={showStoreSticker}
                    onError={(message) => {
                      setCameraOpen(false);
                      setCameraError(message || CAMERA_ERROR);
                      setTab('home');
                    }}
                  />
                )}
              />
            )}
            {dogInvite && !cameraOpen ? (
              <DogInvite
                productName={dogInvite.name}
                brandName={dogInvite.brand}
                imageUrl={dogInvite.imageUrl}
                hasDog={hasDogProfile}
                onAddDog={() => { setDogInvite(null); setScreenshotOpen(false); setInviteAddDog(true); goTab('cabinet'); }}
                onSwitchCabinet={() => { setDogInvite(null); setScreenshotOpen(false); goTab('cabinet'); }}
                onScanAnother={() => { setDogInvite(null); setScreenshotOpen(false); openCamera(); }}
              />
            ) : productOpen && fullRecord && !cameraOpen && !needsProfilePick && (
              <PostScanProductScreen
                key={fullRecord.id}
                record={fullRecord}
                catalog={catalog.records}
                findRecord={findRecord}
                onOpenProduct={selectProduct}
                onRemember={remember}
                onBack={() => {
                  stripPreviewId();
                  setProductOpen(false);
                }}
                saved={cabinetIds.includes(fullRecord.id)}
                onToggleSaved={handleToggleSaved}
                onToast={(message) => { setToastWarn(false); setToast(message); }}
                childGuard={childGuard}
                onScanAnother={() => {
                  setTab('home');
                  openCamera();
                }}
                showDeals={liveDeals && !isDogRecordId(fullRecord.id)}
                onSeeDeal={seeOnDeal}
                dogMode={isDogRecordId(fullRecord.id)}
                dogNotRated={fullRecord.honestNote === 'Not rated yet'}
                dogDoseNote={(() => {
                  if (!isDogRecordId(fullRecord.id) || !dogCatalogReady()) return null;
                  const product = dogProductById(dogProductIdFromRecord(fullRecord.id));
                  return product ? doseNoteForProduct(product, dogWeight) : null;
                })()}
                dogMultiNote={isDogRecordId(fullRecord.id) && family.profiles.filter((profile) => profile.relationship === 'dog').length > 1
                  ? "Grades depend on weight. If you have more than one dog, pick the one you're giving it to."
                  : null}
                omitAlternatives={false}
                dogCards={isDogRecordId(fullRecord.id) && dogCatalogReady()
                  ? dogCardsForFlags(fullRecord.inactiveIngredients)
                  : undefined}
              />
            )}
            {lookupBusy && !cameraOpen && !productOpen && !needsProfilePick && (
              <BrandLoadingScreen fill />
            )}
            {productOpen && !fullRecord && !cameraOpen && !needsProfilePick && (
              productMissing ? (
                <div style={{ padding: '1.25rem 1.1rem', fontSize: '0.92rem', color: '#3a433e', lineHeight: 1.5 }}>
                  This product is not in the catalog.
                </div>
              ) : catalog.status === 'error' ? (
                <div style={{ padding: '1.25rem 1.1rem', fontSize: '0.92rem', color: '#3a433e', lineHeight: 1.5 }}>
                  {catalog.error ?? 'Ratings are unavailable.'}
                </div>
              ) : (
                <BrandLoadingScreen fill />
              )
            )}
            <div
              style={{
                display: productOpen || cameraOpen || lookupBusy || needsProfilePick || Boolean(dogInvite) ? 'none' : 'flex',
                flex: 1,
                minHeight: 0,
                height: '100%',
                flexDirection: 'column',
              }}
            >
            {screenshotOpen ? (
              <InstantGradeFlow
                upc=""
                entry="screenshots"
                catalog={catalog.records}
                isMaster={isMasterUser}
                onClose={() => setScreenshotOpen(false)}
                onScanAnother={() => {
                  setScreenshotOpen(false);
                  setTab('home');
                  openCamera();
                }}
                onSearchCatalog={() => {
                  setScreenshotOpen(false);
                  setTab('search');
                }}
                onOpenProduct={(id) => {
                  selectProduct(id);
                }}
                onCatalogMatch={openCatalogMatch}
                onToggleSaved={handleToggleSaved}
                dogMode={Boolean(activeDog)}
                dogWeightLbs={dogWeight}
                childGuard={childGuard}
                onDogProduct={(name, brand) => {
                  setDogInvite({ name, brand: brand ?? '', imageUrl: null });
                }}
              />
            ) : shownTab === 'home' ? (
              photoOpen && (storeBarcode || missCode) ? (
                <PhotoSubmitScreen
                  upc={storeBarcode ? '' : missCode ?? ''}
                  isMaster={isMasterUser}
                  onClose={() => setPhotoOpen(false)}
                />
              ) : instantOpen && (storeBarcode || missCode) ? (
                <InstantGradeFlow
                  upc={storeBarcode ? '' : missCode ?? ''}
                  catalog={catalog.records}
                  isMaster={isMasterUser}
                  scopeOverride={scopeOverride}
                  missNotice={Boolean(missCode) && !storeBarcode && !scopeOverride}
                  onSearchByName={() => {
                    setInstantOpen(false);
                    setSearchState((current) => ({ ...current, query: '', listScrollTop: 0 }));
                    setTab('search');
                  }}
                  onClose={() => setInstantOpen(false)}
                  onScanAnother={() => {
                    setInstantOpen(false);
                    openCamera();
                  }}
                  onSearchCatalog={() => {
                    setInstantOpen(false);
                    setTab('search');
                  }}
                  showDeals={liveDeals}
                  onSeeDeal={seeOnDeal}
                  onOpenProduct={(id) => {
                    selectProduct(id);
                  }}
                  onCatalogMatch={openCatalogMatch}
                  onToggleSaved={handleToggleSaved}
                  dogMode={Boolean(activeDog)}
                  dogWeightLbs={dogWeight}
                  childGuard={childGuard}
                  onDogProduct={(name, brand) => {
                    setDogInvite({ name, brand: brand ?? '', imageUrl: null });
                  }}
                />
              ) : (storeBarcode || knownOutOfScope) && !(knownOutOfScope?.category === 'pet' && !activeDog) ? (
                <ScanMissScreen
                  isMaster={isMasterUser}
                  storeBarcode={storeBarcode}
                  outOfScope={knownOutOfScope}
                  onSearchByName={() => {
                    setStoreBarcode(null);
                    setPhotoOpen(false);
                    setInstantOpen(false);
                    setSearchState((current) => ({ ...current, query: '', listScrollTop: 0 }));
                    setTab('search');
                  }}
                  onInstantGrade={() => openInstantGrade(false)}
                  onScanAnother={openCamera}
                  onScanAgain={openCamera}
                  onCheckAnyway={() => openInstantGrade(true)}
                />
              ) : (
                <ScannerStage
                  mode="rest"
                  onScan={openCamera}
                  onSearch={() => setTab('search')}
                  onClose={() => setCameraOpen(false)}
                  cameraError={cameraError}
                  dog={Boolean(activeDog)}
                />
              )
            ) : shownTab === 'deals' ? (
              !dealsAccessReady ? (
                <BrandLoadingScreen fill />
              ) : liveDeals ? (
                <DealsLiveScreen
                  visible
                  cabinetIds={screenVisibleCabinetIds.filter((id) => heldDog ? isDogRecordId(id) : !isDogRecordId(id))}
                  loadCabinetIds={cabinetIds.filter((id) => heldDog ? isDogRecordId(id) : !isDogRecordId(id))}
                  scanned={(heldDog ? presentDogScans(scanned.filter((item) => isDogRecordId(item.id)), heldDogWeight) : scanned).map((item) => ({ id: item.id, verdict: item.verdict }))}
                  searchQuery={searchState.query}
                  highlightId={dealHighlight}
                  dog={Boolean(heldDog)}
                  dogWeight={heldDogWeight}
                  switchKey={screenProfileId}
                  onOpenProduct={(id) => {
                    setDealHighlight(null);
                    selectProduct(id);
                  }}
                />
              ) : (
                <DealsBannerScreen onOpenSearch={() => goTab('search')} />
              )
            ) : shownTab === 'history' ? (
              <HistoryScreen
                viewed={viewedEntries.filter((entry) => heldDog ? isDogRecordId(entry.id) : !isDogRecordId(entry.id))}
                findRecord={findRecord}
                scanned={heldDog ? presentDogScans(scanned.filter((item) => isDogRecordId(item.id)), heldDogWeight) : scanned.filter((item) => !isDogRecordId(item.id))}
                dogWeightLbs={heldDogWeight}
                catalog={catalog.records}
                savedScanIds={savedScanIds}
                cabinetIds={cabinetIds}
                onToggleCabinet={handleToggleSaved}
                onToggleScan={handleToggleSaved}
                onOpenProduct={selectProduct}
                onSearchCatalog={() => setTab('search')}
                showDeals={liveDeals}
                onSeeDeal={seeOnDeal}
              />
            ) : shownTab === 'search' ? (
              <div style={{ flex: 1, minHeight: 0, height: '100%', width: '100%', maxWidth: '100%', minWidth: 0, overflowX: 'hidden', display: 'flex', flexDirection: 'column' }}>
                {heldDog && dogCatalogLoaded ? <SearchScreen
                  records={dogSearchRecords}
                  categories={dogSearchCategories}
                  status={dogCatalogLoaded ? 'ready' : 'loading'}
                  error={null}
                  state={searchState}
                  onStateChange={patchSearch}
                  onOpenProduct={selectProduct}
                  missCode={storeBarcode ? null : missCode}
                  isMaster={isMasterUser}
                  onAddPhotos={openPhotos}
                  onGradeFromScreenshots={() => { if (!blockScanUntilFamilyLoads()) setScreenshotOpen(true); }}
                  cabinetIds={cabinetIds}
                  onToggleCabinet={handleToggleSaved}
                  dogMode
                  dogWeightLbs={heldDogWeight}
                /> : <SearchScreen
                  records={catalog.records}
                  categories={catalog.categories}
                  status={catalog.status}
                  error={catalog.error}
                  state={searchState}
                  onStateChange={patchSearch}
                  onOpenProduct={selectProduct}
                  missCode={storeBarcode ? null : missCode}
                  isMaster={isMasterUser}
                  onAddPhotos={openPhotos}
                  onGradeFromScreenshots={() => { if (!blockScanUntilFamilyLoads()) setScreenshotOpen(true); }}
                  cabinetIds={cabinetIds}
                  onToggleCabinet={handleToggleSaved}
                />}
              </div>
            ) : (
              <CabinetScreen
                key={cabinetLandKey}
                saved={cabinetRecords.filter((record) => screenVisibleCabinetIds.includes(record.id) && (heldDog ? isDogRecordId(record.id) : !isDogRecordId(record.id)))}
                savedScans={screenVisibleSavedScans}
                savedCounts={cabinetSavedCounts}
                catalog={catalog.records}
                profileName={ownerCabinetName((screenProfile ?? activeProfile)?.name) ?? ((screenProfile ?? activeProfile)?.relationship === 'self' ? null : (screenProfile ?? activeProfile)?.name ?? null)}
                masterExempt={isMasterUser}
                onToggleSaved={handleToggleSaved}
                onMoveToCabinet={(id) => {
                  setSavePickInitial(cabinetsForSavedItem(id, defaultId, cabinetLinks, dogCabinetIds));
                  setSavePickId(id);
                }}
                profileIds={family.profiles.map((profile) => profile.id)}
                activeProfileId={screenProfileId}
                onSwitchProfile={(direction) => {
                  if (!family.activeId) return;
                  chooseFamilyProfile(nextProfileId(family.profiles.map((profile) => profile.id), family.activeId, direction));
                }}
                onOpenProduct={selectProduct}
                onSearchCatalog={() => setTab('search')}
                showDeals={liveDeals}
                onSeeDeal={seeOnDeal}
                onBlockingSheetChange={setCabinetSheetOpen}
                onUnsave={(id) => {
                  if (family.profiles.length >= 2 && family.userId && activeCabinetId) {
                    void removeCabinetLink(family.userId, id, activeCabinetId).then((left) => {
                      const stillLinked = left.length > 0;
                      if (!stillLinked) setBottleSaved(id, false);
                    });
                    setToast('Removed.');
                    return;
                  }
                  if (cabinetIds.includes(id) || savedScanIds.includes(id)) handleToggleSaved(id);
                  setToast('Removed.');
                }}
              />
            )}
            </div>
          </div>

          {(tab === 'history' || tab === 'cabinet') && !needsProfilePick && !productOpen && !cameraOpen && !photoOpen && !instantOpen && !screenshotOpen && !cabinetSheetOpen && !switcherSheetOpen && !inviteAddDog && !addFromSave && !savePickId && (
            <button
              type="button"
              aria-label="Tap to scan"
              onClick={openCamera}
              style={{
                position: 'absolute',
                right: 16,
                bottom: 72,
                zIndex: 4,
                width: 56,
                height: 56,
                borderRadius: '50%',
                border: 'none',
                background: activeDog ? '#46627a' : BRAND_GREEN,
                color: '#fff',
                boxShadow: '0 8px 20px rgba(26, 46, 39, 0.22)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M5 8.5V6.2A1.2 1.2 0 0 1 6.2 5H8.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M15.5 5H17.8A1.2 1.2 0 0 1 19 6.2V8.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M19 15.5v2.3A1.2 1.2 0 0 1 17.8 19H15.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M8.5 19H6.2A1.2 1.2 0 0 1 5 17.8V15.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M4.5 12h15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          )}

          {toast && (
            <div
              role="status"
              style={{
                position: 'absolute',
                left: 16,
                right: 16,
                bottom: 72,
                background: toastWarn ? '#C62828' : BRAND_GREEN,
                color: '#fff',
                textAlign: 'center',
                padding: '0.65rem 0.9rem',
                borderRadius: 10,
                fontSize: '0.82rem',
                fontWeight: 600,
                zIndex: 3,
                boxShadow: '0 8px 20px rgba(26, 46, 39, 0.18)',
              }}
            >
              {toast}
            </div>
          )}

          {!cameraOpen && !instantOpen && !needsProfilePick ? (
            <AppTabBar active={tab} onSelect={goTab} onWarm={warmTab} dog={Boolean(activeDog)} />
          ) : null}
          {inviteAddDog && family.userId ? (
            <AddDogModal
              userId={family.userId}
              onClose={() => setInviteAddDog(false)}
              onSaved={() => {
                setInviteAddDog(false);
              }}
            />
          ) : null}
          {pendingDogNotice ? (
            <DogBeforeYouStart
              dogName={pendingDogNotice.name}
              onUnderstand={() => {
                if (!family.userId) return;
                void acknowledgeDogNotice(family.userId, pendingDogNotice.id).then((saved) => {
                  if (saved) setSessionDogAck(pendingDogNotice.id);
                });
              }}
            />
          ) : null}
          {savePickId ? (
            <SaveCabinetSheet
              cabinets={family.profiles.filter((profile) => savePickId && isDogRecordId(savePickId) ? profile.relationship === 'dog' : profile.relationship !== 'dog').map((profile) => {
                const name = profile.relationship === 'self' ? (ownerCabinetName(profile.name) ?? 'My') : profile.name;
                if (!savePickId || !isDogRecordId(savePickId)) {
                  const guard = childAgeGuard(profile);
                  const limit = savePickId ? findRecord(savePickId) : undefined;
                  return { id: profile.id, name, ageWarn: labelAgeMismatch(guard, limit) ? profile.name : null };
                }
                const scan = savedScans.find((item) => item.id === savePickId) ?? scanned.find((item) => item.id === savePickId) ?? null;
                const product = dogCatalogReady() ? dogProductById(dogProductIdFromRecord(savePickId)) : undefined;
                const shown = product
                  ? null
                  : scan
                    ? presentDogScan(scan, profile.weight_lbs ?? null)
                    : null;
                const grade = product ? gradeDogProduct(product, profile.weight_lbs ?? null) : null;
                const notRated = grade === 'Not rated yet' || shown?.honestNote === 'Not rated yet' || (shown != null && shown.verdict == null);
                const verdict = grade && grade !== 'Not rated yet' ? dogGradeToVerdict(grade) : shown?.verdict ?? null;
                return { id: profile.id, name, weightLbs: profile.weight_lbs ?? null, verdict, notRated };
              })}
              initialIds={savePickInitial}
              dog={Boolean(savePickId && isDogRecordId(savePickId))}
              onCancel={() => setSavePickId(null)}
              onAddMember={() => setAddFromSave(true)}
              onSave={(ids) => {
                const id = savePickId;
                if (ids.length === 0) setBottleSaved(id, false);
                else setBottleSaved(id, true);
                if (family.userId) void assignCabinetLinks(family.userId, id, ids);
                setSavePickId(null);
                const savedRecord = id ? findRecord(id) ?? catalog.records.find((record) => record.id === id) : undefined;
                const mismatch = ids.some((cabinetId) => {
                  const profile = family.profiles.find((row) => row.id === cabinetId);
                  return labelAgeMismatch(childAgeGuard(profile), savedRecord);
                });
                const warned = family.profiles.find((profile) => ids.includes(profile.id) && labelAgeMismatch(childAgeGuard(profile), savedRecord));
                setToastWarn(mismatch);
                setToast(ids.length === 0 ? 'Removed.' : mismatch && warned ? saveAgeToast(warned.name) : ids.length === 1 ? 'Saved to your cabinet.' : `Saved to ${ids.length} Cabinets.`);
              }}
            />
          ) : null}
          {addFromSave && family.userId ? (
            <AddFamilyMemberModal
              userId={family.userId}
              profiles={family.profiles}
              masterExempt={isMasterUser}
              onClose={() => setAddFromSave(false)}
              onSaved={() => setAddFromSave(false)}
            />
          ) : null}
          {deviceBlock ? (
            <DeviceLimitModal
              oldestLabel={deviceBlock}
              onCancel={() => {
                setDeviceBlock(null);
                clearFamilySession(family.userId);
                void signOutThisDevice();
              }}
              onContinue={() => {
                if (!accessToken) return;
                void registerThisDevice(accessToken, true).then((result) => {
                  if (!result.blocked) setDeviceBlock(null);
                });
              }}
            />
          ) : null}
        </div>
      </div>
    </main>
  );
}
