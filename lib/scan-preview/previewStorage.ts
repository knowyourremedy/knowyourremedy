import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import { retargetCabinetItemKey } from '@/lib/account/cabinetLinks';
import { retargetStarredScanIds, withoutSameScan } from '@/lib/scan/historyDedupe';
import { isCatalogFrontUrl } from '@/lib/scan/catalogFrontPhoto';
import { readInstantGradePanel, type InstantGradeLine } from '@/lib/scan/instantGradeRecord';
import type { LabelIdentity } from '@/lib/scan/similarCatalog';

export const PREVIEW_CABINET_KEY = 'kyr-scan-preview-cabinet';

const memoryStore = new Map<string, string>();

function readLocal(key: string): string | null {
  if (typeof window === 'undefined') return memoryStore.get(key) ?? null;
  try {
    const value = window.localStorage.getItem(key);
    if (value != null) {
      memoryStore.set(key, value);
      return value;
    }
    return memoryStore.get(key) ?? null;
  } catch {
    return memoryStore.get(key) ?? null;
  }
}

function writeLocal(key: string, value: string): boolean {
  memoryStore.set(key, value);
  if (typeof window === 'undefined') return true;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function removeLocal(key: string): void {
  memoryStore.delete(key);
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Restricted storage. The in-memory copy is already gone.
  }
}

type CabinetListener = () => void;
const cabinetListeners = new Set<CabinetListener>();

function emitCabinetChange() {
  cabinetListeners.forEach((listener) => listener());
}

export function loadPreviewCabinetIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = readLocal(PREVIEW_CABINET_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function getPreviewCabinetSnapshot(): string {
  return JSON.stringify(loadPreviewCabinetIds());
}

export function getPreviewCabinetServerSnapshot(): string {
  return '[]';
}

export function subscribePreviewCabinet(listener: CabinetListener): () => void {
  cabinetListeners.add(listener);
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', listener);
  }
  return () => {
    cabinetListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', listener);
    }
  };
}

export function togglePreviewCabinetId(id: string): { ids: string[]; saved: boolean } {
  const current = new Set(loadPreviewCabinetIds());
  const saved = !current.has(id);
  if (saved) current.add(id);
  else current.delete(id);
  const ids = [...current];
  if (typeof window !== 'undefined') {
    writeLocal(PREVIEW_CABINET_KEY, JSON.stringify(ids));
  }
  emitCabinetChange();
  return { ids, saved };
}
export const PREVIEW_VIEWED_KEY = 'kyr-scan-preview-viewed';
export const PREVIEW_VIEWED_CAP = 40;

type ViewedListener = () => void;
const viewedListeners = new Set<ViewedListener>();

function emitViewedChange() {
  viewedListeners.forEach((listener) => listener());
}

export type ViewedEntry = { id: string; at?: string; front?: string };

function readViewed(raw: unknown): ViewedEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: ViewedEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item === 'string') {
      if (!item || seen.has(item)) continue;
      seen.add(item);
      out.push({ id: item });
      continue;
    }
    if (!item || typeof item !== 'object' || typeof (item as { id?: unknown }).id !== 'string') continue;
    const id = (item as { id: string }).id;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const at = (item as { at?: unknown }).at;
    const front = (item as { front?: unknown }).front;
    out.push({
      id,
      at: typeof at === 'string' && at ? at : undefined,
      ...(typeof front === 'string' && isCatalogFrontUrl(front) ? { front } : {}),
    });
  }
  return out;
}

function storedViewed(entries: ViewedEntry[]): Array<string | { id: string; at?: string; front?: string }> {
  return entries.map((entry) => {
    const front = isCatalogFrontUrl(entry.front) ? entry.front : undefined;
    if (!entry.at && !front) return entry.id;
    return { id: entry.id, ...(entry.at ? { at: entry.at } : {}), ...(front ? { front } : {}) };
  });
}

export function loadPreviewViewed(): ViewedEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = readLocal(PREVIEW_VIEWED_KEY);
    if (!raw) return [];
    return readViewed(JSON.parse(raw) as unknown);
  } catch {
    return [];
  }
}

export function loadPreviewViewedIds(): string[] {
  return loadPreviewViewed().map((entry) => entry.id);
}

export function getPreviewViewedSnapshot(): string {
  return JSON.stringify(loadPreviewViewed());
}

export function getPreviewViewedServerSnapshot(): string {
  return '[]';
}

export function subscribePreviewViewed(listener: ViewedListener): () => void {
  viewedListeners.add(listener);
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', listener);
  }
  return () => {
    viewedListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', listener);
    }
  };
}

export function rememberPreviewViewedId(id: string, front?: string): ViewedEntry[] {
  const current = loadPreviewViewed();
  const previous = current.find((entry) => entry.id === id);
  const kept = isCatalogFrontUrl(front) ? front : previous?.front;
  const first = current[0];
  if (first?.id === id && (first.front ?? '') === (kept ?? '')) return current;
  const next = [
    { id, at: new Date().toISOString(), ...(kept ? { front: kept } : {}) },
    ...current.filter((entry) => entry.id !== id),
  ].slice(0, PREVIEW_VIEWED_CAP);
  writePreviewViewed(next);
  return next;
}

/** Keep a catalog front on an existing history row without moving it or changing when it was viewed. */
export function rememberPreviewViewedFront(id: string, front: string): ViewedEntry[] {
  if (!isCatalogFrontUrl(front)) return loadPreviewViewed();
  const current = loadPreviewViewed();
  const index = current.findIndex((entry) => entry.id === id);
  if (index < 0 || current[index].front === front) return current;
  const next = current.slice();
  next[index] = { ...next[index], front };
  writePreviewViewed(next);
  return next;
}

function writePreviewViewed(entries: ViewedEntry[]) {
  if (typeof window === 'undefined') return;
  writeLocal(PREVIEW_VIEWED_KEY, JSON.stringify(storedViewed(entries)));
  emitViewedChange();
}

export function removePreviewViewedIds(ids: readonly string[]): ViewedEntry[] {
  const drop = new Set(ids);
  const next = loadPreviewViewed().filter((entry) => !drop.has(entry.id));
  writePreviewViewed(next);
  return next;
}

export function clearPreviewViewed(): void {
  writePreviewViewed([]);
}

/** Instant-grade results. Separate from Previously viewed. Not a catalog id. */
export const PREVIOUSLY_SCANNED_KEY = 'kyr-previously-scanned';
export const PREVIOUSLY_SCANNED_CAP = 12;

export type PreviouslyScannedItem = {
  id: string;
  upc: string;
  at: string;
  verdict: Verdict | null;
  front: string;
  ingredients: string;
  facts: string | null;
  blocked?: string[];
  identity?: LabelIdentity;
  title?: string;
  panel?: InstantGradeLine[];
  honestNote?: string;
  doseNote?: string;
  sizeOrCount?: string;
  dogLines?: string[];
  dogDoseLines?: string[];
  gradeFrozen?: boolean;
  packageShape?: import('@/lib/scan/cabinetShelves').ContainerShape;
};

type ScannedListener = () => void;
const scannedListeners = new Set<ScannedListener>();

function emitScannedChange() {
  scannedListeners.forEach((listener) => listener());
}

function readBlocked(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const lines = value.filter((line): line is string => typeof line === 'string');
  return lines.length > 0 ? lines : undefined;
}

function readIdentity(value: unknown): LabelIdentity | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const item = value as Partial<LabelIdentity>;
  if (typeof item.productName !== 'string' || typeof item.category !== 'string' || !Array.isArray(item.actives)) {
    return undefined;
  }
  if (!item.actives.every((active) => typeof active === 'string')) return undefined;
  const identity: LabelIdentity = { productName: item.productName, category: item.category, actives: item.actives };
  if (typeof item.form === 'string' && item.form.trim()) identity.form = item.form.trim();
  return identity;
}

function readScannedItem(value: unknown): PreviouslyScannedItem | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Partial<PreviouslyScannedItem>;
  if (typeof item.id !== 'string' || typeof item.upc !== 'string' || typeof item.at !== 'string') return null;
  if (item.verdict !== null && item.verdict !== 'clean' && item.verdict !== 'caution' && item.verdict !== 'avoid') {
    return null;
  }
  if (typeof item.front !== 'string' || typeof item.ingredients !== 'string') return null;
  if (item.facts !== null && typeof item.facts !== 'string') return null;
  const next: PreviouslyScannedItem = {
    id: item.id,
    upc: item.upc,
    at: item.at,
    verdict: item.verdict,
    front: item.front,
    ingredients: item.ingredients,
    facts: item.facts,
  };
  const blocked = readBlocked(item.blocked);
  const identity = readIdentity(item.identity);
  const panel = readInstantGradePanel(item.panel);
  if (blocked) next.blocked = blocked;
  if (identity) next.identity = identity;
  if (panel) next.panel = panel;
  if (typeof item.title === 'string' && item.title.trim()) next.title = item.title.trim();
  if (typeof item.honestNote === 'string' && item.honestNote.trim()) next.honestNote = item.honestNote.trim();
  if (typeof item.doseNote === 'string' && item.doseNote.trim()) next.doseNote = item.doseNote.trim();
  if (typeof item.sizeOrCount === 'string' && item.sizeOrCount.trim()) next.sizeOrCount = item.sizeOrCount.trim();
  if (Array.isArray(item.dogLines)) next.dogLines = item.dogLines.filter((line): line is string => typeof line === 'string');
  if (Array.isArray(item.dogDoseLines)) next.dogDoseLines = item.dogDoseLines.filter((line): line is string => typeof line === 'string');
  if (item.gradeFrozen === true) next.gradeFrozen = true;
  if (typeof item.packageShape === 'string' && /^(bottle|box|pouch|blister|jar|tube|spray|dropper)$/.test(item.packageShape)) {
    next.packageShape = item.packageShape as PreviouslyScannedItem['packageShape'];
  }
  return next;
}

export function loadPreviouslyScanned(): PreviouslyScannedItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = readLocal(PREVIOUSLY_SCANNED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      const scanned = readScannedItem(item);
      return scanned ? [scanned] : [];
    });
  } catch {
    return [];
  }
}

export function getPreviouslyScannedSnapshot(): string {
  return JSON.stringify(loadPreviouslyScanned());
}

export function getPreviouslyScannedServerSnapshot(): string {
  return '[]';
}

export function subscribePreviouslyScanned(listener: ScannedListener): () => void {
  scannedListeners.add(listener);
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', listener);
  }
  return () => {
    scannedListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', listener);
    }
  };
}

function writeSavedScanIds(ids: string[]) {
  if (typeof window === 'undefined') return;
  writeLocal(SAVED_SCANS_KEY, JSON.stringify(ids));
  emitSavedScanChange();
}

export function rememberPreviouslyScanned(item: PreviouslyScannedItem): PreviouslyScannedItem[] {
  const { kept, replacedIds } = withoutSameScan(loadPreviouslyScanned(), item);
  const next = [item, ...kept].slice(0, PREVIOUSLY_SCANNED_CAP);
  if (typeof window !== 'undefined') {
    if (replacedIds.length > 0) {
      let ids = loadSavedScanIds();
      for (const oldId of replacedIds) {
        ids = retargetStarredScanIds(ids, oldId, item.id);
        void retargetCabinetItemKey(oldId, item.id);
      }
      writeSavedScanIds(ids);
    }
    replaceStarredScan(replacedIds, item);
  }
  if (typeof window === 'undefined') return next;
  const clearPhotos = (entry: PreviouslyScannedItem): PreviouslyScannedItem => (
    { ...entry, front: '', ingredients: '', facts: null }
  );
  const attempts = [
    next,
    next.map((entry, index) => (index === 0 ? entry : clearPhotos(entry))),
    next.map((entry, index) => (index === 0 ? { ...entry, ingredients: '', facts: null } : clearPhotos(entry))),
    next.map(clearPhotos),
  ];
  for (const attempt of attempts) {
    if (writeLocal(PREVIOUSLY_SCANNED_KEY, JSON.stringify(attempt))) {
      emitScannedChange();
      return attempt;
    }
  }
  emitScannedChange();
  return next;
}

function writePreviouslyScanned(items: PreviouslyScannedItem[]) {
  if (typeof window === 'undefined') return;
  writeLocal(PREVIOUSLY_SCANNED_KEY, JSON.stringify(items));
  emitScannedChange();
}

/** Replace a device-scan thumb with the catalog front once that photo is known. */
export function rememberScanPackageShape(id: string, packageShape: NonNullable<PreviouslyScannedItem['packageShape']>): PreviouslyScannedItem[] {
  const items = loadPreviouslyScanned().map((item) => item.id === id ? { ...item, packageShape } : item);
  if (typeof window !== 'undefined') writeLocal(PREVIOUSLY_SCANNED_KEY, JSON.stringify(items));
  emitScannedChange();
  return items;
}

export function rememberScannedCatalogFront(id: string, front: string): PreviouslyScannedItem[] {
  if (!isCatalogFrontUrl(front)) return loadPreviouslyScanned();
  const current = loadPreviouslyScanned();
  const index = current.findIndex((item) => item.id === id);
  if (index < 0 || current[index].front === front) return current;
  const next = current.slice();
  next[index] = { ...next[index], front };
  writePreviouslyScanned(next);
  return next;
}

export function removePreviouslyScannedIds(ids: readonly string[]): PreviouslyScannedItem[] {
  const drop = new Set(ids);
  const next = loadPreviouslyScanned().filter((item) => !drop.has(item.id));
  writePreviouslyScanned(next);
  return next;
}

export function clearPreviouslyScanned(): void {
  writePreviouslyScanned([]);
}

/** Cabinet stars for Previously scanned items. Not catalog ids. */
export const SAVED_SCANS_KEY = 'kyr-previously-scanned-cabinet';

type SavedScanListener = () => void;
const savedScanListeners = new Set<SavedScanListener>();

function emitSavedScanChange() {
  savedScanListeners.forEach((listener) => listener());
}

export function loadSavedScanIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = readLocal(SAVED_SCANS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function getSavedScansSnapshot(): string {
  return JSON.stringify(loadSavedScanIds());
}

export function getSavedScansServerSnapshot(): string {
  return '[]';
}

export function subscribeSavedScans(listener: SavedScanListener): () => void {
  savedScanListeners.add(listener);
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', listener);
  }
  return () => {
    savedScanListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', listener);
    }
  };
}

export function toggleSavedScanId(id: string): { ids: string[]; saved: boolean } {
  const current = loadSavedScanIds();
  const saved = !current.includes(id);
  const ids = saved
    ? [...current.filter((item) => item !== id), id]
    : current.filter((item) => item !== id);
  if (typeof window !== 'undefined') {
    writeLocal(SAVED_SCANS_KEY, JSON.stringify(ids));
  }
  emitSavedScanChange();
  syncStarredObject(id, saved);
  return { ids, saved };
}

/** Full starred scans. Separate from the 12-item Previously scanned list. */
export const STARRED_SCANS_KEY = 'kyr-cabinet-starred-scans';

type StarredListener = () => void;
const starredListeners = new Set<StarredListener>();

function emitStarredChange() {
  starredListeners.forEach((listener) => listener());
}

function readStarredRaw(): PreviouslyScannedItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = readLocal(STARRED_SCANS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      const scanned = readScannedItem(item);
      return scanned ? [scanned] : [];
    });
  } catch {
    return [];
  }
}

function writeStarred(items: PreviouslyScannedItem[]) {
  if (typeof window === 'undefined') return;
  try {
    writeLocal(STARRED_SCANS_KEY, JSON.stringify(items));
  } catch {
    // Quota. The star id is still stored.
  }
  emitStarredChange();
}

export function hydrateStarredScans(
  stored: readonly PreviouslyScannedItem[],
  ids: readonly string[],
  history: readonly PreviouslyScannedItem[],
): PreviouslyScannedItem[] {
  const byId = new Map<string, PreviouslyScannedItem>();
  for (const item of stored) byId.set(item.id, item);
  for (const item of history) {
    if (!byId.has(item.id)) byId.set(item.id, item);
  }
  const out: PreviouslyScannedItem[] = [];
  for (const id of ids) {
    const item = byId.get(id);
    if (item) out.push(item);
  }
  return out;
}

export function loadStarredScans(): PreviouslyScannedItem[] {
  return hydrateStarredScans(readStarredRaw(), loadSavedScanIds(), loadPreviouslyScanned());
}

/** Replace only the signed-in cabinet mirror. History stays. */
export function replaceCabinetMirror(state: {
  cabinetIds: string[];
  savedScanIds: string[];
  starred: PreviouslyScannedItem[];
}): void {
  if (typeof window === 'undefined') return;
  writeLocal(PREVIEW_CABINET_KEY, JSON.stringify(state.cabinetIds));
  writeLocal(SAVED_SCANS_KEY, JSON.stringify(state.savedScanIds));
  writeLocal(STARRED_SCANS_KEY, JSON.stringify(state.starred));
  emitCabinetChange();
  emitSavedScanChange();
  emitStarredChange();
}

/** Replace the local cabinet and history mirror after a signed-in merge. */
export function replaceAccountMirror(state: {
  cabinetIds: string[];
  viewed: ViewedEntry[];
  scanned: PreviouslyScannedItem[];
  savedScanIds: string[];
  starred: PreviouslyScannedItem[];
}): void {
  if (typeof window === 'undefined') return;
  writeLocal(PREVIEW_CABINET_KEY, JSON.stringify(state.cabinetIds));
  writeLocal(PREVIEW_VIEWED_KEY, JSON.stringify(storedViewed(state.viewed)));
  writeLocal(PREVIOUSLY_SCANNED_KEY, JSON.stringify(state.scanned));
  writeLocal(SAVED_SCANS_KEY, JSON.stringify(state.savedScanIds));
  writeLocal(STARRED_SCANS_KEY, JSON.stringify(state.starred));
  emitCabinetChange();
  emitViewedChange();
  emitScannedChange();
  emitSavedScanChange();
  emitStarredChange();
}

/** Drops this browser's cabinet and history after the account itself is deleted. */
export function clearLocalAccountData(): void {
  if (typeof window === 'undefined') return;
  removeLocal(PREVIEW_CABINET_KEY);
  removeLocal(PREVIEW_VIEWED_KEY);
  removeLocal(PREVIOUSLY_SCANNED_KEY);
  removeLocal(SAVED_SCANS_KEY);
  removeLocal(STARRED_SCANS_KEY);
  emitCabinetChange();
  emitViewedChange();
  emitScannedChange();
  emitSavedScanChange();
  emitStarredChange();
}

export function ensureStarredScansStored(): void {
  if (typeof window === 'undefined') return;
  const raw = readStarredRaw();
  const next = hydrateStarredScans(raw, loadSavedScanIds(), loadPreviouslyScanned());
  if (JSON.stringify(raw) !== JSON.stringify(next)) writeStarred(next);
}

export function getStarredScansSnapshot(): string {
  return JSON.stringify(loadStarredScans());
}

export function getStarredScansServerSnapshot(): string {
  return '[]';
}

export function subscribeStarredScans(listener: StarredListener): () => void {
  starredListeners.add(listener);
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', listener);
  }
  return () => {
    starredListeners.delete(listener);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', listener);
    }
  };
}

function syncStarredObject(id: string, saved: boolean) {
  const raw = readStarredRaw();
  if (!saved) {
    writeStarred(raw.filter((item) => item.id !== id));
    return;
  }
  const fromHistory = loadPreviouslyScanned().find((item) => item.id === id);
  const existing = raw.find((item) => item.id === id);
  const item = fromHistory ?? existing;
  if (!item) return;
  writeStarred([...raw.filter((entry) => entry.id !== id), item]);
}

function replaceStarredScan(replacedIds: string[], item: PreviouslyScannedItem) {
  if (!loadSavedScanIds().includes(item.id)) return;
  const raw = readStarredRaw();
  const index = raw.findIndex((entry) => replacedIds.includes(entry.id) || entry.id === item.id);
  const without = raw.filter((entry) => entry.id !== item.id && !replacedIds.includes(entry.id));
  if (index < 0) {
    writeStarred([...without, item]);
    return;
  }
  const removedBefore = raw.slice(0, index).filter((entry) => (
    entry.id === item.id || replacedIds.includes(entry.id)
  )).length;
  const insertAt = Math.max(0, index - removedBefore);
  writeStarred([...without.slice(0, insertAt), item, ...without.slice(insertAt)]);
}
