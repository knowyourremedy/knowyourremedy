/**
 * Search is compact only while the search box is focused and the visible
 * viewport has shrunk for the keyboard. A rotation changes layout height and
 * viewport height together, so a small gap does not count as the keyboard.
 */
export function searchKeyboardOpen(input: {
  focused: boolean;
  layoutHeight: number;
  viewportHeight?: number | null;
  viewportOffsetTop?: number | null;
}): boolean {
  if (!input.focused) return false;
  if (input.viewportHeight == null || input.layoutHeight <= 0) return true;
  const offset = input.viewportOffsetTop ?? 0;
  const gap = input.layoutHeight - input.viewportHeight - offset;
  return input.viewportHeight < input.layoutHeight * 0.8 || gap > 150;
}

/** Height from the search pane's top down to the top of the keyboard. */
export function searchPaneHeight(top: number, viewportHeight: number): number {
  return Math.max(0, Math.round(viewportHeight - Math.max(0, top)));
}
