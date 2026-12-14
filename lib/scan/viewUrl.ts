import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import { FORM_BUCKETS, type FormBucket } from '@/lib/scan-preview/searchDisplay';

export const VIEW_TABS = ['home', 'search', 'deals', 'history', 'cabinet'] as const;
export type ViewTab = (typeof VIEW_TABS)[number];

const VERDICTS: readonly Verdict[] = ['clean', 'caution', 'avoid'];

export type ViewUrlState = {
  tab: ViewTab;
  query: string;
  category: string | null;
  verdicts: Verdict[];
  forms: FormBucket[];
  kids: boolean;
  item: string | null;
  deal: string | null;
};

export const EMPTY_VIEW: ViewUrlState = {
  tab: 'home',
  query: '',
  category: null,
  verdicts: [],
  forms: [],
  kids: false,
  item: null,
  deal: null,
};

function isTab(value: string | null): value is ViewTab {
  return VIEW_TABS.includes(value as ViewTab);
}

function isVerdict(value: string): value is Verdict {
  return VERDICTS.includes(value as Verdict);
}

function isForm(value: string): value is FormBucket {
  return (FORM_BUCKETS as readonly string[]).includes(value);
}

function splitList(value: string | null): string[] {
  if (!value) return [];
  return value.split(',').map((part) => part.trim()).filter(Boolean);
}

export function parseViewSearch(search: string): ViewUrlState {
  const raw = search.startsWith('?') ? search.slice(1) : search;
  const params = new URLSearchParams(raw);
  const tab = isTab(params.get('tab')) ? params.get('tab') as ViewTab : 'home';
  const onSearch = tab === 'search';
  return {
    tab,
    query: onSearch ? (params.get('q') ?? '') : '',
    category: onSearch ? (params.get('cat')?.trim() || null) : null,
    verdicts: onSearch ? splitList(params.get('verdict')).filter(isVerdict) : [],
    forms: onSearch ? splitList(params.get('form')).filter(isForm) : [],
    kids: onSearch && params.get('kids') === '1',
    item: params.get('item')?.trim() || null,
    deal: params.get('deal')?.trim() || null,
  };
}

/** Drop a category that is not in the loaded list. An empty list means the catalog is not ready. */
export function sanitizeCategory(category: string | null, categories?: readonly string[]): string | null {
  if (!category) return null;
  if (!categories || categories.length === 0) return category;
  return categories.includes(category) ? category : null;
}

/** Write tab and search fields onto an existing query, leaving unrelated params in place. */
export function applyViewToSearch(current: string, view: ViewUrlState): string {
  const raw = current.startsWith('?') ? current.slice(1) : current;
  const params = new URLSearchParams(raw);
  params.set('tab', view.tab);
  if (view.tab === 'search') {
    if (view.category) params.set('cat', view.category);
    else params.delete('cat');
    if (view.query) params.set('q', view.query);
    else params.delete('q');
    if (view.verdicts.length > 0) params.set('verdict', view.verdicts.join(','));
    else params.delete('verdict');
    if (view.forms.length > 0) params.set('form', view.forms.join(','));
    else params.delete('form');
    if (view.kids) params.set('kids', '1');
    else params.delete('kids');
  } else {
    params.delete('cat');
    params.delete('q');
    params.delete('verdict');
    params.delete('form');
    params.delete('kids');
  }
  if (view.item) params.set('item', view.item);
  else params.delete('item');
  if (view.deal) params.set('deal', view.deal);
  else params.delete('deal');
  const query = params.toString();
  return query ? `?${query}` : '';
}

function writeViewUrl(view: ViewUrlState, mode: 'replace' | 'push') {
  if (typeof window === 'undefined') return;
  const next = applyViewToSearch(window.location.search, view);
  if (next === window.location.search) return;
  const url = `${window.location.pathname}${next}${window.location.hash}`;
  if (mode === 'push') window.history.pushState({ kyrView: true }, '', url);
  else window.history.replaceState(window.history.state, '', url);
}

export function replaceViewUrl(view: ViewUrlState) {
  writeViewUrl(view, 'replace');
}

export function pushViewUrl(view: ViewUrlState) {
  writeViewUrl(view, 'push');
}
