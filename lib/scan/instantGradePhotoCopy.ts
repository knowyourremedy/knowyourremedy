export const HUMAN_FACTS_PANEL_LABEL = 'Supplement or Drug Facts panel';
export const DOG_FACTS_PANEL_LABEL = 'Guaranteed Analysis & feeding directions';
export const HUMAN_SCREENSHOT_SUBTITLE = 'Add all 3 screenshots.';
export const DOG_SCREENSHOT_SUBTITLE = 'Add the front and ingredients. The 3rd is optional.';
export const DOG_SCREENSHOT_FACTS_LABEL = 'Guaranteed Analysis & feeding directions (optional)';
export const DOG_SCREENSHOT_FACTS_HINT = 'If the package shows them';
export const HUMAN_SCREENSHOT_FACTS_HINT = 'The facts box';
export const DOG_HUMAN_PRODUCT_TITLE = 'This is a human product';
export const DOG_HUMAN_PRODUCT_BODY = 'This is a human product. Dog profiles grade dog treats, medicines and supplements.';

export function factsPanelLabel(dogMode: boolean): string {
  return dogMode ? DOG_FACTS_PANEL_LABEL : HUMAN_FACTS_PANEL_LABEL;
}

export function factsCaptureHeading(dogMode: boolean, retake: boolean): string {
  if (retake) return factsPanelLabel(dogMode);
  return dogMode ? `3. ${DOG_FACTS_PANEL_LABEL}` : `3. ${HUMAN_FACTS_PANEL_LABEL}`;
}

export function screenshotUploadReady(dogMode: boolean, front: string, ingredients: string, facts: string): boolean {
  if (!front || !ingredients) return false;
  return dogMode || Boolean(facts);
}

export function screenshotFactsPhoto(dogMode: boolean, facts: string): string | null {
  if (facts) return facts;
  return dogMode ? null : facts;
}
