const PENDING = 'kyr_guide_pending';
const SEEN_PREFIX = 'kyr_guide_seen:';
const HINT_PREFIX = 'kyr_hint_off:';

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode can block storage. The guide still opens for this visit.
  }
}

function remove(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore a blocked store.
  }
}

export function queueGuide(scope: string) {
  write(PENDING, scope);
}

export function queuedGuide(): string | null {
  return read(PENDING);
}

export function guideSeen(scope: string): boolean {
  return read(`${SEEN_PREFIX}${scope}`) === '1';
}

export function markGuideSeen(scope: string) {
  write(`${SEEN_PREFIX}${scope}`, '1');
  if (read(PENDING) === scope) remove(PENDING);
}

export function hintOff(id: string): boolean {
  return read(`${HINT_PREFIX}${id}`) === '1';
}

export function setHintOff(id: string) {
  write(`${HINT_PREFIX}${id}`, '1');
}

export function clearTips(userId: string) {
  try {
    const keys = Object.keys(window.localStorage);
    for (const key of keys) {
      if (key.startsWith(HINT_PREFIX) || key === PENDING) remove(key);
      if (key.startsWith(SEEN_PREFIX) && key.includes(userId)) remove(key);
    }
  } catch {
    remove(PENDING);
  }
  queueGuide(`user:${userId}`);
}
