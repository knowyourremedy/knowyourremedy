// ─── Rating Record — THE APP'S BRAIN (Section 5) ────────────
// This is the canonical shape for every rated product. It is
// designed to copy-paste into a Supabase table later without
// restructuring. Clean Picks data files (lib/clean-picks/*)
// are a lighter-weight display layer for now — this is the
// full record shape they will eventually be generated from.

import type { Verdict } from './clean-picks/verdictLabels';

// ─── Per-ingredient risk (Methodology v1.3 four-tier scale) ─
export type RiskLevel = 'cleared' | 'limited' | 'moderate' | 'high';

export type IngredientFlag = {
  name: string;
  riskLevel: RiskLevel;
  source?: string;       // citation for this specific flag (omit only if cleared)
  /** 0-pt Caution caps (e.g. silicon dioxide) stored as limited — must not count toward t137u stack */
  stackCountExempt?: boolean;
  /** Founder-supplied ingredient-tab why. When set, the tab shows this string and does not generate one. */
  why?: string;
};

// ─── Active ingredient + strength (supports combo products) ─
export type ActiveIngredient = {
  name: string;
  strength?: string;     // e.g. "500mg", "160mg / 5mL"; omit when the label prints no amount
};

// ─── Active-safety cap (Methodology v1.3 §4) ────────────────
export type ActiveSafetyFlag = {
  description: string;   // e.g. "Argyria risk — cumulative, no safe threshold"
  cappedAt: 'caution' | 'avoid';
  source: string;
};

// ─── Product images (Section 6 — catalog-first, hard requirement) ─
export type ProductImage = {
  url: string;
  source: 'catalog' | 'user' | 'shopper-scan';
  verifiedSku: boolean;  // true only if image is confirmed matched to exact barcode/SKU
  brandMark?: boolean;
};

// ─── Clean alternative reference (Section 6 — ranked swaps) ─
export type CleanAlternative = {
  productId: string;     // id of the swap-to product's RatingRecord
  rankReason: string;    // e.g. "Same active ingredient, same-store availability"
};

// ─── Record lifecycle (PROJECT_NOTES §5 / §11) ───────────────
export type RecordStatus =
  | 'unverified'
  | 'provisional-pending-review'
  | 'verified';

export type Audience = 'adult' | 'kids';

// ─── THE RECORD ──────────────────────────────────────────────
export type RatingRecord = {
  id: string;             // stable unique id (slug-style, e.g. "genexa-acetaminophen-es")
  productName: string;
  brand: string;
  category: string;       // e.g. "Pain & Fever", "Cold & Flu"
  barcode?: string;       // UPC — added later, Phase 2 scanner target

  formulaId?: string;     // shared across pack sizes / store-brand siblings with the same inactives
  audience?: Audience;
  minAge?: number;        // minimum labeled age in years
  minAgeMonths?: number;  // confirmed label minimum in months; absent means minAge * 12
  maxAgeMonths?: number;  // confirmed label maximum in months; absent means no max
  form?: string;          // e.g. tablet / caplet / gelcap / liquid gel / ER caplet / film-coated tablet
  sizeOrCount?: string;   // dog catalog size line, e.g. "90 soft chews"
  recordStatus?: RecordStatus;
  productType?: 'OTC' | 'Vitamin' | 'Supplement' | 'Protein Powder' | 'Drug'; // INTERNAL METADATA ONLY
  productSubtype?: string; // e.g. 'homeopathic' | 'herbal' — INTERNAL METADATA ONLY
  homeopathicSubtype?: string; // omit unless the product is homeopathic; prefer productSubtype

  activeIngredients: ActiveIngredient[];
  inactiveIngredients: IngredientFlag[];
  activeSafetyFlag?: ActiveSafetyFlag;

  verdict: Verdict;       // 'clean' | 'caution' | 'avoid' — from verdictLabels.ts
  honestNote?: string;
  /** Founder-supplied honest note. When set, the app shows this string instead of a generated note. */
  founderHonestNote?: string;

  retailers: string[];
  /** Search list rows have no ingredient panel. The full row is loaded before a grade is shown. */
  searchIndexStub?: true;

  productImage?: ProductImage;
  userPhotos?: ProductImage[];
  cleanAlternatives?: CleanAlternative[];

  sourcesGeneral?: string[]; // any additional citations not tied to a specific ingredient

  // Inactive monetization infrastructure (§10). Null / false / zero at launch. Not launch UI.
  global_partner_url?: string;
  is_sponsored?: boolean;
  sponsor_id?: string;
  click_tracker_count?: number;
};

// Draft rating batches (not wired into Clean Picks UI): lib/rating-drafts/