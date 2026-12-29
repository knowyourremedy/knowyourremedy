'use client';

import { useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export const SHEET_Z_INDEX = 200;
export const DOG_NOTICE_Z_INDEX = 220;

type SheetFrame = {
  tabClearance: number;
  keyboardInset: number;
};

const SERVER_FRAME: SheetFrame = { tabClearance: 0, keyboardInset: 0 };
let cachedFrame: SheetFrame = SERVER_FRAME;

function readSheetFrame(): SheetFrame {
  const layoutHeight = window.innerHeight;
  const viewport = window.visualViewport;
  const visibleHeight = viewport?.height ?? layoutHeight;
  const visibleTop = viewport?.offsetTop ?? 0;
  const keyboardInset = Math.max(0, Math.round(layoutHeight - visibleHeight - visibleTop));
  const nav = document.querySelector('nav[aria-label="App"]');
  let tabClearance = 0;
  if (nav) {
    const rect = nav.getBoundingClientRect();
    if (rect.height > 0 && rect.top < layoutHeight) {
      tabClearance = Math.max(0, Math.round(layoutHeight - rect.top));
    }
  }
  if (cachedFrame.tabClearance === tabClearance && cachedFrame.keyboardInset === keyboardInset) {
    return cachedFrame;
  }
  cachedFrame = { tabClearance, keyboardInset };
  return cachedFrame;
}

function subscribeSheetFrame(onStoreChange: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener('resize', onStoreChange);
  viewport?.addEventListener('scroll', onStoreChange);
  window.addEventListener('resize', onStoreChange);
  return () => {
    viewport?.removeEventListener('resize', onStoreChange);
    viewport?.removeEventListener('scroll', onStoreChange);
    window.removeEventListener('resize', onStoreChange);
  };
}

function subscribeReady() {
  return () => undefined;
}

export function useSheetFrame(): SheetFrame {
  return useSyncExternalStore(subscribeSheetFrame, readSheetFrame, () => SERVER_FRAME);
}

export function sheetFooterPad(tabClearance: number, keyboardInset = 0): string {
  const lift = keyboardInset > 0 ? keyboardInset : tabClearance;
  return `calc(0.75rem + env(safe-area-inset-bottom) + ${lift}px)`;
}

export function BottomSheetPortal({
  children,
  zIndex = SHEET_Z_INDEX,
  background = 'rgba(26,46,39,0.35)',
  onBackdropClick,
}: {
  children: ReactNode;
  zIndex?: number;
  background?: string;
  onBackdropClick?: () => void;
}) {
  const ready = useSyncExternalStore(subscribeReady, () => true, () => false);
  if (!ready || typeof document === 'undefined') return null;
  return createPortal(
    <div
      role="presentation"
      data-kyr-sheet=""
      onClick={onBackdropClick}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex,
        background,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
      }}
    >
      <style>{`
        .kyr-bottom-sheet {
          max-height: 92vh;
          max-height: min(92dvh, 100%);
        }
      `}</style>
      {children}
    </div>,
    document.body,
  );
}

export const sheetPanelStyle: CSSProperties = {
  width: '100%',
  maxWidth: 440,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  maxHeight: '92vh',
};

export const sheetBodyStyle: CSSProperties = {
  overflowY: 'auto',
  WebkitOverflowScrolling: 'touch',
  minHeight: 0,
  flex: '1 1 auto',
};

export const sheetFooterStyle: CSSProperties = {
  flexShrink: 0,
};

let addDogSheetOwner: symbol | null = null;

export function claimAddDogSheet(owner: symbol): boolean {
  if (addDogSheetOwner && addDogSheetOwner !== owner) return false;
  addDogSheetOwner = owner;
  return true;
}

export function releaseAddDogSheet(owner: symbol) {
  if (addDogSheetOwner === owner) addDogSheetOwner = null;
}
