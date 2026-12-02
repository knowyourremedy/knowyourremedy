'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createClient } from '@supabase/supabase-js';
import type { RatingRecord } from '@/lib/ratingRecord';
import { barcodeCandidates } from '@/lib/scan/barcodeCandidates';
import { fetchRatingByBarcode, fetchRatingById } from '@/lib/ratings/supabaseRatings';
import { presentRatingRecord } from '@/lib/ratings/useRatingCatalog';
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
} from '@/lib/scan-preview/previewClient';
import { useSearchIndex } from '@/lib/search/useSearchIndex';
import { startAccountSync } from '@/lib/account/syncCabinetHistory';
import { supabase } from '@/lib/supabase';
import CabinetScreen from './CabinetScreen';
import HistoryScreen from './HistoryScreen';
import PostScanProductScreen from './PostScanProductScreen';
import ScanCamera from './ScanCamera';
import BrandLoadingScreen from '@/components/BrandLoadingScreen';
import ScannerStage from './ScannerStage';
import SearchScreen, { EMPTY_SEARCH_STATE, type SearchViewState } from './SearchScreen';
import { ScanMissScreen } from './ScanMissScreen';
import PhotoSubmitScreen from './PhotoSubmitScreen';
import InstantGradeFlow from './InstantGradeFlow';

const BRAND_GREEN = '#2d4a3e';
const CANVAS = '#faf7f2';
const CAMERA_ERROR = 'The camera could not be opened. Allow camera access in your browser settings and try again.';

type ChromeTab = 'home' | 'history' | 'search' | 'cabinet';

type Props = {
  initialBarcode?: string;
  initialMaster?: boolean;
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

function TabIcon({ tab }: { tab: ChromeTab }) {
  const stroke = 'currentColor';
  if (tab === 'home') {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M8 5H6.2A1.2 1.2 0 0 0 5 6.2V8" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M16 5h1.8A1.2 1.2 0 0 1 19 6.2V8" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M19 16v1.8a1.2 1.2 0 0 1-1.2 1.2H16" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M8 19H6.2A1.2 1.2 0 0 1 5 17.8V16" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M5.5 12h13" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (tab === 'history') {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="7.2" stroke={stroke} strokeWidth="1.6" />
        <path d="M12 8.2V12l2.6 1.8" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (tab === 'search') {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="11" cy="11" r="6.2" stroke={stroke} strokeWidth="1.6" />
        <path d="M15.8 15.8L20 20" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="4.2" y="4.8" width="15.6" height="15.2" rx="1.4" stroke={stroke} strokeWidth="1.6" />
      <path d="M12 4.8v15.2" stroke={stroke} strokeWidth="1.6" />
      <path d="M4.2 8.6h15.6" stroke={stroke} strokeWidth="1.6" />
      <circle cx="9.8" cy="14.2" r="0.75" fill={stroke} />
      <circle cx="14.2" cy="14.2" r="0.75" fill={stroke} />
    </svg>
  );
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

async function readMasterFlag(): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return false;
  try {
    const client = createClient(url, key);
    const { data } = await client.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return false;
    const response = await fetch('/api/master', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) return false;
    const body = await response.json() as { master?: unknown };
    return body.master === true;
  } catch (err) {
    console.error('master check failed', err instanceof Error ? err.message : 'unknown');
    return false;
  }
}

export default function ScanPreviewApp({
  initialBarcode,
  initialMaster = false,
}: Props) {
  const catalog = useSearchIndex();
  const [selectedId, setSelectedId] = useState('');
  const [tab, setTab] = useState<ChromeTab>('home');
  const [productOpen, setProductOpen] = useState(Boolean(initialBarcode));
  const [toast, setToast] = useState<string | null>(null);
  const [searchState, setSearchState] = useState<SearchViewState>(EMPTY_SEARCH_STATE);
  const [cabinetLandKey, setCabinetLandKey] = useState(0);
  const [extra, setExtra] = useState<ReadonlyMap<string, RatingRecord>>(() => new Map());
  const [isMasterUser, setIsMasterUser] = useState(initialMaster);
  const [missCode, setMissCode] = useState<string | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [instantOpen, setInstantOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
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
    const shown = presentRatingRecord(record);
    setExtra((current) => {
      const next = new Map(current);
      next.set(shown.id, shown);
      if (shown.formulaId && !next.has(shown.formulaId)) next.set(shown.formulaId, shown);
      return next;
    });
  }

  function findListed(id: string): RatingRecord | undefined {
    return extra.get(id) ?? catalog.byId.get(id);
  }

  function findRecord(id: string): RatingRecord | undefined {
    return findListed(id);
  }

  const fullRecord = selectedId ? extra.get(selectedId) : undefined;
  const cabinetRecords = useMemo(
    () => recordsForIds(cabinetIds, (id) => extra.get(id) ?? catalog.byId.get(id)),
    [cabinetIds, catalog.byId, extra],
  );
  useEffect(() => {
    stripPreviewId();
  }, []);

  useEffect(() => {
    const code = initialBarcode?.trim();
    if (!code) return;
    let cancelled = false;
    fetchRatingByBarcode(code).then((result) => {
      if (cancelled) return;
      if (!result.ok) return;
      if (!result.record) {
        noteMiss(code);
        return;
      }
      remember(result.record);
      setSelectedId(result.record.id);
      setProductOpen(true);
    });
    return () => {
      cancelled = true;
    };
  }, [initialBarcode]);

  useEffect(() => {
    let cancelled = false;
    readMasterFlag().then((master) => {
      if (!cancelled) setIsMasterUser(master);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function noteMiss(code: string) {
    console.info('scan miss', { upc: code, at: new Date().toISOString() });
    stripPreviewId();
    setMissCode(code);
    setProductOpen(false);
    setCameraOpen(false);
    setInstantOpen(false);
    setLookupBusy(false);
    setTab('home');
  }

  function lookupBarcode(code: string) {
    const candidates = barcodeCandidates(code);
    if (candidates.length === 0) return;
    setLookupBusy(true);
    const tryNext = (index: number) => {
      const candidate = candidates[index];
      if (!candidate) {
        noteMiss(candidates[0]);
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
        remember(result.record);
        selectProduct(result.record.id);
      });
    };
    tryNext(0);
  }

  function openCamera() {
    stripPreviewId();
    setCameraError(null);
    setToast(null);
    setPhotoOpen(false);
    setInstantOpen(false);
    setProductOpen(false);
    setMissCode(null);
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

  function openInstantGrade() {
    stripPreviewId();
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
    setSearchState((current) => ({ ...current, ...patch }));
  }

  function selectProduct(id: string) {
    setSelectedId(id);
    setProductOpen(true);
    setProductMissing(false);
    setCameraOpen(false);
    if (extra.has(id)) return;
    fetchRatingById(id).then((result) => {
      if (!result.ok || !result.record) {
        setProductMissing(true);
        return;
      }
      remember(result.record);
    });
  }

  function goTab(next: ChromeTab) {
    stripPreviewId();
    setTab(next);
    setProductOpen(false);
    setCameraOpen(false);
    setToast(null);
    if (next === 'home') {
      setMissCode(null);
      setPhotoOpen(false);
      setInstantOpen(false);
    }
    if (next === 'cabinet') setCabinetLandKey((value) => value + 1);
  }

  function handleToggleSaved(id: string) {
    return togglePreviewCabinetId(id).saved;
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
    let stop = () => {};
    let cancelled = false;
    const begin = (token: string | undefined) => {
      stop();
      stop = token ? startAccountSync(token) : () => {};
    };
    void supabase.auth.getSession().then(({ data }) => {
      if (!cancelled) begin(data.session?.access_token);
    });
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!cancelled) begin(session?.access_token);
    });
    return () => {
      cancelled = true;
      stop();
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 1800);
    return () => window.clearTimeout(timer);
  }, [toast]);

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
          {!cameraOpen ? (
            <a
              href="/help"
              style={{
                position: 'absolute',
                top: 8,
                right: 10,
                zIndex: 7,
                color: BRAND_GREEN,
                fontSize: '0.78rem',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              ? Help
            </a>
          ) : null}
          <div style={{
            flex: 1,
            overflow: cameraOpen || productOpen || tab === 'search' ? 'hidden' : 'auto',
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
                    onError={(message) => {
                      setCameraOpen(false);
                      setCameraError(message || CAMERA_ERROR);
                      setTab('home');
                    }}
                  />
                )}
              />
            )}
            {productOpen && fullRecord && !cameraOpen && (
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
                onToast={setToast}
                onScanAnother={() => {
                  setTab('home');
                  openCamera();
                }}
              />
            )}
            {lookupBusy && !cameraOpen && !productOpen && (
              <BrandLoadingScreen fill />
            )}
            {productOpen && !fullRecord && !cameraOpen && (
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
                display: productOpen || cameraOpen || lookupBusy ? 'none' : 'flex',
                flex: 1,
                minHeight: 0,
                height: '100%',
                flexDirection: 'column',
              }}
            >
            {tab === 'home' ? (
              photoOpen && missCode ? (
                <PhotoSubmitScreen
                  upc={missCode}
                  isMaster={isMasterUser}
                  onClose={() => setPhotoOpen(false)}
                />
              ) : instantOpen && missCode ? (
                <InstantGradeFlow
                  upc={missCode}
                  catalog={catalog.records}
                  isMaster={isMasterUser}
                  onClose={() => setInstantOpen(false)}
                  onOpenProduct={(id) => {
                    selectProduct(id);
                  }}
                  onCatalogMatch={openCatalogMatch}
                />
              ) : missCode ? (
                <ScanMissScreen
                  isMaster={isMasterUser}
                  onSearchByName={() => {
                    setPhotoOpen(false);
                    setInstantOpen(false);
                    setTab('search');
                  }}
                  onInstantGrade={openInstantGrade}
                />
              ) : (
                <ScannerStage
                  mode="rest"
                  onScan={openCamera}
                  onClose={() => setCameraOpen(false)}
                  cameraError={cameraError}
                />
              )
            ) : tab === 'history' ? (
              <HistoryScreen
                viewed={viewedEntries}
                findRecord={(id) => extra.get(id) ?? catalog.byId.get(id)}
                scanned={scanned}
                catalog={catalog.records}
                savedScanIds={savedScanIds}
                cabinetIds={cabinetIds}
                onToggleCabinet={handleToggleSaved}
                onOpenProduct={selectProduct}
              />
            ) : tab === 'search' ? (
              <div style={{ flex: 1, minHeight: 0, height: '100%', width: '100%', maxWidth: '100%', minWidth: 0, overflowX: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <SearchScreen
                  records={catalog.records}
                  categories={catalog.categories}
                  status={catalog.status}
                  error={catalog.error}
                  state={searchState}
                  onStateChange={patchSearch}
                  onOpenProduct={selectProduct}
                  missCode={missCode}
                  isMaster={isMasterUser}
                  onAddPhotos={openPhotos}
                  cabinetIds={cabinetIds}
                  onToggleCabinet={handleToggleSaved}
                />
              </div>
            ) : (
              <CabinetScreen
                key={cabinetLandKey}
                saved={cabinetRecords}
                savedScans={savedScans}
                catalog={catalog.records}
                onOpenProduct={selectProduct}
                onUnsave={(id) => {
                  if (cabinetIds.includes(id)) handleToggleSaved(id);
                  setToast('Removed.');
                }}
              />
            )}
            </div>
          </div>

          {(tab === 'history' || tab === 'cabinet') && !productOpen && !cameraOpen && !photoOpen && !instantOpen && (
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
                background: BRAND_GREEN,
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
                background: BRAND_GREEN,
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

          {!cameraOpen ? <nav
            aria-label="Preview app"
            style={{
              display: 'flex',
              borderTop: '1px solid #e8e0d0',
              background: '#fff',
              flexShrink: 0,
              position: 'relative',
              zIndex: 2,
              paddingBottom: 'env(safe-area-inset-bottom)',
            }}
          >
            {([
              ['home', 'Scan'],
              ['history', 'History'],
              ['search', 'Search'],
              ['cabinet', 'Cabinet'],
            ] as const).map(([key, label]) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => goTab(key)}
                  aria-current={active ? 'page' : undefined}
                  style={{
                    flex: 1,
                    background: 'none',
                    border: 'none',
                    padding: '0.65rem 0.2rem 0.75rem',
                    minHeight: 56,
                    cursor: 'pointer',
                    color: active ? BRAND_GREEN : '#8a938e',
                    fontFamily: 'inherit',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 3,
                  }}
                >
                  <TabIcon tab={key} />
                  <span style={{
                    fontSize: '0.68rem',
                    fontWeight: active ? 700 : 500,
                    letterSpacing: '0.01em',
                  }}>
                    {label}
                  </span>
                </button>
              );
            })}
            {isMasterUser ? (
              <a
                href="/master"
                style={{
                  flex: 1,
                  background: 'none',
                  padding: '0.65rem 0.2rem 0.75rem',
                  minHeight: 56,
                  color: '#8a938e',
                  fontFamily: 'inherit',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 3,
                  textDecoration: 'none',
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="7.2" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M12 8.5v3.8l2.2 1.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
                <span style={{ fontSize: '0.68rem', fontWeight: 500 }}>Master</span>
              </a>
            ) : null}
          </nav> : null}
        </div>
      </div>
    </main>
  );
}
