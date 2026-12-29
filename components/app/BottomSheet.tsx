'use client';

import { useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export const SHEET_Z_INDEX = 200;

type SheetFrame = {
  top: number;
  height: number;
  tabClearance: number;
};

const SERVER_FRAME: SheetFrame = { top: 0, height: 0, tabClearance: 0 };
let cachedFrame: SheetFrame = SERVER_FRAME;

function readSheetFrame(): SheetFrame {
  const viewport = window.visualViewport;
  const top = viewport?.offsetTop ?? 0;
  const height = viewport?.height ?? window.innerHeight;
  const visibleBottom = top + height;
  const nav = document.querySelector('nav[aria-label="App"]');
  let tabClearance = 0;
  if (nav) {
    const rect = nav.getBoundingClientRect();
    if (rect.height > 0 && rect.top < visibleBottom && rect.bottom > top) {
      tabClearance = Math.max(0, visibleBottom - Math.max(rect.top, top));
    }
  }
  if (cachedFrame.top === top && cachedFrame.height === height && cachedFrame.tabClearance === tabClearance) {
    return cachedFrame;
  }
  cachedFrame = { top, height, tabClearance };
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

export function sheetFooterPad(tabClearance: number): string {
  return `calc(0.75rem + env(safe-area-inset-bottom) + ${tabClearance}px)`;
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
  const frame = useSheetFrame();
  const ready = useSyncExternalStore(subscribeReady, () => true, () => false);
  if (!ready || frame.height <= 0 || typeof document === 'undefined') return null;
  return createPortal(
    <div
      role="presentation"
      data-kyr-sheet=""
      onClick={onBackdropClick}
      style={{
        position: 'fixed',
        top: frame.top,
        left: 0,
        right: 0,
        height: frame.height,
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
