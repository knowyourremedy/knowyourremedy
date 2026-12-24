/**
 * Shared ingredient grading rules. Instant Grade, screenshot grading,
 * and the catalog publish gate all use this file. Change a rule here.
 *
 * Lock lookups read the generated map in instantLockMap.ts. That map
 * stays generated. This file does not rewrite it and does not write a
 * catalog row.
 *
 * The latest lock wins. Lock files and METHODOLOGY §5 outrank an older
 * source that grades the same token differently. A locked High token is
 * Avoid even when other lines fail. A read failure asks for a retake.
 * A token with no settled tier blocks the grade. A token with no lock
 * and no catalog entry is not in the database.
 * "Not clean" is the existing Avoid label (verdict `avoid`).
 */

import type { IngredientFlag, RatingRecord, RiskLevel } from '@/lib/ratingRecord';
import type { Verdict } from '@/lib/clean-picks/verdictLabels';
import { countingLimitedLockMark } from '@/lib/scan-preview/limitedStackEligibility';
import { t654uResolve } from '@/lib/scan-preview/t654uLocks';
import { CARAMEL_LIQUID_WHY } from '@/lib/scan-preview/consumerWhy';
import { computeVerdictFromInactiveIngredients } from '@/lib/scan-preview/verdictFromFlags';
import { INSTANT_LOCKS, INSTANT_PAGE_NONCOUNTING, INSTANT_UNMATCHED } from '@/lib/scan/instantLockMap';
import lockDateTable from '../../scripts/instant-lock-dates.json';

const lockDates = lockDateTable as Record<string, number>;

function lockFileDate(mark: string): number {
  const round = /^t(\d+)[ue]$/.exec(mark)?.[1];
  if (!round) return 0;
  return lockDates[`lib/scan-preview/t${round}uLocks.ts`]
    ?? lockDates[`lib/scan-preview/t${round}eLocks.ts`]
    ?? 0;
}

/**
 * A t160u–t171u counting tag stays unless a later lock grades this exact
 * token Cleared or Caution, or does not count it. The stored fallback inside
 * that resolver is the older list, not a newer lock.
 */
function newerLockDropsCount(name: string, mark: string): boolean {
  const resolved = t654uResolve(name, 'tablet');
  if (!resolved || resolved.mark === 'stored') return false;
  const nonCounting = resolved.lock.grade === 'cleared'
    || resolved.lock.grade === 'moderate'
    || resolved.lock.counts === false;
  if (!nonCounting) return false;
  return lockFileDate(resolved.mark) > lockFileDate(mark);
}

function limitedFlag(name: string, tier: RiskLevel, plainSource: string): { riskLevel: RiskLevel; source: string; stackCountExempt?: boolean } {
  if (tier === 'limited' && INSTANT_PAGE_NONCOUNTING.has(normalizeIngredient(name))) {
    return {
      riskLevel: 'limited',
      source: plainSource,
      stackCountExempt: true,
    };
  }
  if (tier !== 'limited') {
    return { riskLevel: tier, source: plainSource, stackCountExempt: true };
  }
  // t250u is Barlean's batch411 only. It does not drop the t162u count in the scanner.
  if (normalizeIngredient(name) === 'xylitol') {
    return {
      riskLevel: 'limited',
      source: 'Methodology §5 Limited (founder lock t162u) (instant grade lock map)',
    };
  }
  const mark = countingLimitedLockMark(name);
  if (mark && !newerLockDropsCount(name, mark)) {
    return {
      riskLevel: 'limited',
      source: `Methodology §5 Limited (founder lock ${mark}) (instant grade lock map)`,
    };
  }
  return { riskLevel: 'limited', source: 'Methodology §5 Limited (instant grade lock map)' };
}

export type ConfirmCandidate = {
  raw: string;
  candidate: string;
  tier: RiskLevel;
};

export type InstantGradeResult = {
  graded: boolean;
  verdict: Verdict | null;
  blocked: string[];
  readFailures: string[];
  unknown: string[];
  unsettled: string[];
  retake: boolean;
  matched: string[];
  flags: IngredientFlag[];
  confirmCandidate: ConfirmCandidate | null;
  /** Named-inside breakdown. Empty when the line did not need one. */
  honestNote: string;
};

const LOCK_KEYS = Object.keys(INSTANT_LOCKS);

export function normalizeIngredient(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[*†‡•§]+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function withoutFootnote(line: string): string {
  return line
    .replace(/\s*[*†‡]*\s*may contain\b[\s\S]*$/i, '')
    .replace(/^\s*contains one or more of the following\s*:?\s*/i, '')
    .replace(/^[*†‡•§\s]+|[*†‡•§\s]+$/g, '')
    .trim();
}

function isFootnote(line: string): boolean {
  const text = normalizeIngredient(line);
  if (!text) return true;
  if (/^may contain\b/.test(text)) return true;
  if (/^contains one or more of the following$/.test(text)) return true;
  if (/^one or more of these ingredients$/.test(text)) return true;
  return false;
}

function levenshtein(left: string, right: string): number {
  if (Math.abs(left.length - right.length) > 2) return 3;
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const current = row[j];
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + cost);
      previous = current;
    }
  }
  return row[right.length];
}

function nearLocks(key: string): { lock: string; distance: number }[] {
  if (key.length < 5) return [];
  const hits: { lock: string; distance: number }[] = [];
  for (const lock of LOCK_KEYS) {
    if (lock === key) continue;
    if (Math.abs(lock.length - key.length) > 2) continue;
    const distance = levenshtein(key, lock);
    if (distance > 0 && distance <= 2) hits.push({ lock, distance });
  }
  return hits;
}

function closeLocks(key: string): string[] {
  return nearLocks(key).filter((hit) => hit.distance <= 1).map((hit) => hit.lock);
}

function isCutOffPrefix(key: string, lock: string): boolean {
  return lock.startsWith(key) && lock.length > key.length;
}

function displayName(lock: string): string {
  return lock.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function singleCandidate(raw: string): ConfirmCandidate | null {
  const key = normalizeIngredient(raw);
  if (!key || key.length < 5) return null;
  const exact = INSTANT_LOCKS[key];
  if (exact) return { raw: raw.trim(), candidate: displayName(key), tier: exact };
  const hits = nearLocks(key);
  const tiers = new Set(hits.map((hit) => INSTANT_LOCKS[hit.lock]));
  if (hits.length !== 1 || tiers.size !== 1) return null;
  return { raw: raw.trim(), candidate: displayName(hits[0].lock), tier: INSTANT_LOCKS[hits[0].lock] };
}

function confirmFor(
  readFailures: string[],
  unknown: string[],
  unsettled: string[],
  high: boolean,
): ConfirmCandidate | null {
  if (high || unknown.length > 0 || unsettled.length > 0 || readFailures.length !== 1) return null;
  return singleCandidate(readFailures[0]);
}

function fragmentOfLock(key: string): boolean {
  const words = key.split(' ');
  if (words.length === 0 || key.length < 4) return false;
  for (const lock of LOCK_KEYS) {
    if (lock === key) continue;
    const lockWords = lock.split(' ');
    if (lockWords.length <= words.length) continue;
    const joined = ` ${lock} `;
    if (joined.includes(` ${key} `)) return true;
  }
  return false;
}

function looksUnreadable(key: string, raw: string): boolean {
  if (key.length < 4) return true;
  if (/\d/.test(key) && /[a-z]/.test(key) && key.length < 8) return true;
  if (/[*†‡]/.test(raw) && key.split(' ').length < 2) return true;
  if (/^(following|ingredients|these|more|contain|contains|may)$/.test(key)) return true;
  return false;
}

type Classified =
  | { kind: 'locked'; flag: IngredientFlag }
  | { kind: 'read-failure'; text: string }
  | { kind: 'unsettled'; text: string }
  | { kind: 'unknown'; text: string };

/**
 * Unsettled seed and industrial oils. An oil that already has a lock is not here.
 * A blank or unrecognized form does not guess.
 */
const UNSETTLED_SEED_OILS = new Set([
  'sunflower oil',
  'organic sunflower oil',
  'organic sunflower seed oil',
  'soybean oil',
  'palm oil',
  'organic palm oil',
  'corn oil',
  'canola oil',
  'sesame oil',
  'flaxseed oil',
  'organic flaxseed oil',
  'linseed oil',
]);

/** Flaxseed and linseed, including the spaced and cold-pressed prints (t544u). */
const FLAX_OILS = new Set([
  'flaxseed oil',
  'organic flaxseed oil',
  'linseed oil',
  'flax seed oil',
  'organic flax seed oil',
  'cold pressed organic flaxseed oil',
  'cold pressed flaxseed oil',
  'organic cold pressed flaxseed oil',
]);

const SUNFLOWER_OILS = new Set([
  'sunflower oil',
  'organic sunflower oil',
  'organic sunflower seed oil',
]);

type OilFormRole = 'chew' | 'fill' | 'drops' | 'topical' | 'spray' | 'liquid' | 'powder' | 'wafer';

function oilFormRole(form?: string): OilFormRole | null {
  const text = (form ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  if (/\b(gummies|gummy|lozenges|lozenge|soft chews|soft chew|chewable|chews|chew|cough drops|cough drop)\b/.test(text)) return 'chew';
  if (/\bspray\b/.test(text)) return 'spray';
  if (/\b(cream|lotion|ointment|salve)\b/.test(text) || /\broll on\b/.test(text) || /\btopical\b/.test(text)) return 'topical';
  if (/\b(softgels|softgel|soft gels|soft gel|liquid gels|liquid gel|liquigels|liquigel|liqui gels|liqui gel|capsules|capsule|tablets|tablet|caplets|caplet|beads|bead|pearls|pearl|perles|perle)\b/.test(text)) return 'fill';
  if (/\bdrops\b/.test(text)) return 'drops';
  if (/\bliquids\b/.test(text) || /\bliquid\b/.test(text)) return 'liquid';
  if (/\bpowders\b/.test(text) || /\bpowder\b/.test(text)) return 'powder';
  if (/\bwafers\b/.test(text) || /\bwafer\b/.test(text)) return 'wafer';
  return null;
}

/**
 * Standing oil form rule for an unsettled seed or industrial oil, and for
 * flaxseed or linseed oil when the form is recognized (t544u). A blank or
 * unrecognized form does not guess. An oil that already has a lock is not
 * regraded, except those flax and linseed prints.
 */
/** Dec 21, 2026 (t561u). Bare caramel in a swallowed tablet or softgel. */
export const SWALLOWED_CARAMEL_WHY =
  'A swallowed tablet or softgel does not use caramel as a sweetener. Because of that, bare caramel is treated as caramel color with no class named, and that grade is Not clean, until the label or the manufacturer gives clearer specifics on the exact caramel type or class.';

export type InstantGradeContext = {
  productId?: string;
  productName?: string;
  activeSafetyFlag?: RatingRecord['activeSafetyFlag'];
};

function formText(form?: string): string {
  return (form ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function isOralTabletOrCaplet(form?: string): boolean {
  const text = formText(form);
  if (!text || /\b(chewable|chew|gummy|lozenge)\b/.test(text)) return false;
  return /\b(tablets?|caplets?)\b/.test(text);
}

function isSwallowedTabletOrSoftgel(form?: string): boolean {
  const text = formText(form);
  if (!text || /\b(chewable|chew|gummy|gummies|lozenge|capsule)\b/.test(text)) return false;
  return /\b(tablets?|caplets?|softgels?|soft gels?)\b/.test(text);
}

function isTopicalForm(form?: string): boolean {
  return oilFormRole(form) === 'topical';
}

function isOralForm(form?: string): boolean {
  const role = oilFormRole(form);
  return role === 'fill' || role === 'chew' || role === 'drops' || role === 'liquid' || role === 'powder' || role === 'wafer' || role === 'spray';
}

function isNutricost(context?: InstantGradeContext): boolean {
  const id = context?.productId ?? '';
  const name = `${context?.productName ?? ''}`.toLowerCase();
  return id.startsWith('nutricost-') || name.includes('nutricost');
}

/** t558u. Plain vegetable oil only. Named vegetable-oil prints keep their own locks. */
function vegetableOilTier(raw: string, form?: string): RiskLevel | undefined {
  const role = oilFormRole(form);
  if (!role) return 'high';
  const coating = /\bcoating\b/.test(normalizeIngredient(raw));
  if ((coating || /\bvegetable oils? coating\b/.test(normalizeIngredient(raw))) && role === 'chew') return 'limited';
  if (role === 'chew' || role === 'liquid') return 'high';
  if (role === 'fill' || role === 'drops' || role === 'topical') return 'moderate';
  return 'high';
}

const BARE_FRUIT_USABLE = new Set([
  'banana flavor',
  'cranberry as flavor',
  'elderberry flavor',
  'grape flavor',
  'lemon as flavor',
  'orange as flavor',
  'orange flavor',
  'raspberry flavor',
  'spearmint flavor',
]);

function hasProduct(context: InstantGradeContext | undefined, ids: readonly string[]): boolean {
  const id = context?.productId;
  return !!id && ids.includes(id);
}

/**
 * Dec 22, 2026, Batch 2. Product and form grades the lock map cannot express.
 * A token that is Usable on one row and Limited on another stays its global lock
 * except on the approved rows.
 */
function batch2ScanTier(key: string, form: string | undefined, context?: InstantGradeContext): RiskLevel | undefined {
  if (key === 'safflower oil' && /\b(creams?|ointments?)\b/.test(formText(form))) return 'cleared';
  if (key === 'organic mct oil' && oilFormRole(form) === 'liquid') return 'moderate';
  if (key === 'polyvinylpyrrolidone' && /\bdelayed release\b/.test(formText(form))) return 'cleared';
  if (key === 'borage seed oil' && /\b(softgels?|liquid gels?)\b/.test(formText(form))) return 'moderate';
  if (key === 'organic stevia extract rebaudioside a' && oilFormRole(form) === 'powder') return 'cleared';
  if (key === 'cinnamon oil' && oilFormRole(form) === 'liquid') return 'cleared';
  if (key === 'organic evening primrose oil' && oilFormRole(form) === 'liquid') return 'cleared';
  if (key === 'polyglycitol syrup' && /\b(softgels?|liquid gels?)\b/.test(formText(form))) return 'moderate';
  if (key === 'cranberry' && oilFormRole(form) === 'powder') return 'moderate';
  if (key === 'sodium ascorbate' && hasProduct(context, [
    'align-b263-immunity-28',
    'azo-b247-cranberry-caplets-50',
    'lemme-b287-play-gummy-60',
    'miragut-b180-30',
    'phillips-b260-colon-health-30',
    'phillips-b262-colon-health-45',
    'phillips-b262-colon-health-60',
    'springvalley-b272-c-gummy-500-120',
    'springvalley-b275-prenatal-100',
  ])) return 'cleared';
  if (key === 'annatto color' && hasProduct(context, [
    'natures-way-alive-premium-prenatal',
    'naturewise-b115-b12-3000-60',
    'naturewise-b115-b12-5000-60',
    'neocell-b447-biotin-gummies-72',
    'nt-b485-vitamin-d3-2000-iu-gummies-delicious-pineapple-nt16601-70',
    'sundown-b405-q-sorb-co-q-10-150-mg',
    'sundown-b405-q-sorb-co-q-10-30-mg',
  ])) return 'moderate';
  if (key === 'hydroxypropylcellulose' && hasProduct(context, [
    '365-cal-mag-zinc-d3-tio2',
    '365-calcium-d3-tio2',
    'benadryl-b158-chewables-20',
    'kyolic-b437-one-per-day-30-caplets',
    'preservision-b432-areds-2-chewables-70',
  ])) return 'cleared';
  if (key === 'sodium hydroxide' && hasProduct(context, [
    'asutra-melt-pain-away',
    'biofreeze-foot-cream',
    'biofreeze-overnight-relief-cream',
    'biofreeze-pain-relief-cream',
    'topricin-pain-relief-cream',
  ])) return 'moderate';
  if (key === 'potassium sorbate for freshness' && hasProduct(context, [
    'neocell-b448-beauty-drops-2oz',
    'neocell-b448-fruit-liquid-16',
    'neocell-b448-fruit-punch-liquid-16',
    'neocell-b448-vials-6',
    'neocell-b449-biotin-liquid-2oz',
  ])) return 'moderate';
  if (key === 'carmine color' && hasProduct(context, [
    'azo-b250-dual-protection-30',
    'centrum-prenatal-complete',
    'springvalley-b273-iron-prenatal-27-250',
    'springvalley-b277-collagen-gummy-60',
  ])) return 'moderate';
  if (key === 'sunflower seed oil' && context?.productId === 'neocell-b448-biotin-chews-30') return 'high';
  if (key === 'sunflower seed oil' && context?.productId === 'sundown-b405-maximum-strength-d3-5000-iu') return 'high';
  if (key === 'sunflower seed oil' && context?.productId === 'neocell-b449-vitamin-e-oil-2-5oz') return 'moderate';
  if (key === 'sunflower seed oil' && context?.productId === 'sundown-b405-astaxanthin-5-mg') return 'moderate';
  if (key === 'sodium gluconate' && hasProduct(context, [
    'theraflu-b175-flu-day-syrup-83',
    'theraflu-b175-severe-day-chews-20',
    'theraflu-b175-severe-night-chews-20',
    'theraflu-b177-night-honey-elderberry-83',
  ])) return 'cleared';
  if (key === 'invert sugar' && hasProduct(context, [
    'caltrate-b212-soft-chews-chocolate-60',
    'caltrate-b213-gummy-bites-100',
    'caltrate-b213-gummy-bites-50',
  ])) return 'moderate';
  if (key === 'annatto extract color' && hasProduct(context, [
    'natures-way-calmaid',
    'natures-way-vitamin-c-gummies',
    'rainbow-b208-nad-advanced-gummies-60',
  ])) return 'moderate';
  if (key === 'organic oat hull fiber' && hasProduct(context, [
    'rainbow-b205-all-zyme-double-strength-90',
    'rainbow-b205-magnesium-ashwagandha-120',
    'rainbow-b205-mushroom-complex-60',
  ])) return 'moderate';
  if (key === 'sustainable palm oil' && hasProduct(context, [
    'solaray-b129-076280616903',
    'solaray-b129-076280882896',
    'solaray-b129-076280968682',
  ])) return 'high';
  if (key === 'pumpkin seed oil' && hasProduct(context, [
    'c21-b477-28011',
    'irwin-b464-mens-living-green-liquid-gel-multi',
  ])) return 'moderate';
  if (key === 'fulvic acid' && hasProduct(context, [
    'cymbiotika-b504-b12-12',
    'cymbiotika-b504-b12-28',
  ])) return 'cleared';
  if (key === 'silica silicon dioxide' && hasProduct(context, [
    'equate-complete-multi',
    'kirkland-daily-multi-no-tio2',
  ])) return 'moderate';
  if (key === 'cherry flavor' && hasProduct(context, [
    'naturewise-b82-fast-dissolve-vitamin-b12',
    'quantum-b285-therazinc-echinacea-14',
    'quantum-b285-therazinc-echinacea-60',
  ])) return 'moderate';
  if (key === 'strawberry flavor' && hasProduct(context, [
    'naturewise-b82-melatonin',
    'naturewise-b82-melatonin-10-mg-100-count',
  ])) return 'moderate';
  if (key === 'natural vanilla powder' && context?.productId === 'azo-b248-pre-menopause-30') return 'moderate';
  if (key === 'annatto' && context?.productId === 'flora-b441-omega-3-vegan-algae-60-softgels') return 'moderate';
  if (key === 'carrot' && hasProduct(context, [
    'naturewise-b84-liquid-collagen-berry',
    'solaray-b123-076280031508',
  ])) return 'moderate';
  if (key === 'coating' && context?.productId === 'micro-ingredients-glucosamine-7in1-300') return 'moderate';
  if (key === 'rice syrup' && context?.productId === 'natures-way-actifruit') return 'cleared';
  if (key === 'grapeseed oil' && context?.productId === 'neocell-b449-vitamin-e-oil-2-5oz') return 'high';
  if (key === 'brown rice protein' && context?.productId === 'now-liquid-multi-xylitol-tropical-orange-16') return 'cleared';
  if (key === 'organic oat hull' && context?.productId === 'rainbow-b205-berberine-complex-60') return 'moderate';
  if (key === 'annatto seed extract color' && context?.productId === 'natures-way-sambucus-cold-flu-relief-chewables') return 'moderate';
  if (key === 'd limonene oil' && context?.productId === 'solaray-b126-076280824810') return 'moderate';
  if (key === 'silicon dioxide silica' && context?.productId === 'members-mark-melatonin-10mg-tr') return 'moderate';
  if (key === 'menthol' && context?.productId === 'sundown-b406-omega-squeeze-n-go-natural-orange-flavor') return 'cleared';
  if (key === 'alpha lipoic acid' && hasProduct(context, [
    'pf-b402-ubiquinol-100-60',
    'solaray-b126-076280824810',
  ])) return 'cleared';
  return undefined;
}

/**
 * Approved Dec 20–21, 2026 locks that the generated map cannot express alone.
 * A blank vegetable-oil form stays the existing Not clean lock.
 */
function approvedScanTier(key: string, raw: string, form: string | undefined, context?: InstantGradeContext): RiskLevel | undefined {
  const batch2 = batch2ScanTier(key, form, context);
  if (batch2) return batch2;
  if (key === 'enteric coating') return 'moderate';
  if (key === 'mineral oil' && /\bchewable tablets?\b/.test(formText(form))) return 'moderate';
  if (key === 'mineral oil' && isOralTabletOrCaplet(form)) return 'moderate';
  if (key === 'talc' && /\bpatch\b/.test(formText(form))) return 'moderate';
  if (key === 'rice bran oil' && /\bgumm/.test(formText(form))) return 'high';
  if (key === 'caramel' && isSwallowedTabletOrSoftgel(form)) {
    // Catalog drift passes the product id. Only the two approved rows flip.
    // A photo scan with no catalog id still uses the tablet/softgel form rule.
    if (!context?.productId || context.productId === 'goodsense-b109-fiber-laxative-147-981f' || context.productId === 'lifeseasons-b303-pros-t-60') {
      return 'high';
    }
  }
  if (key === 'vegetable oil' || key === 'vegetable oils' || key === 'vegetable oil coating' || key === 'vegetable oils coating') {
    return vegetableOilTier(raw, form);
  }
  if (key === 'corn oil' && context?.productId === 'boogie-bottoms-rash-spray') return 'high';
  if (key === 'sustainable palm oil' && context?.productId === 'rainbow-b205-beet-root-soft-chews-60') return 'moderate';
  if (key === 'sustainable palm oil' && context?.productId === 'solaray-b126-076280193251') return 'high';
  // Dec 21, 2026, t574s2696. Oral Boswellia serrata extract is Cleared.
  // A topical roll-on stays the existing Caution lock. A blank form does not guess.
  if (key === 'boswellia serrata extract' && isOralForm(form) && !isTopicalForm(form)) return 'cleared';
  // Rice powder is Cleared. These seven t299u rows stay Limited. Super Ginseng rice powder is Cleared.
  if (
    key === 'rice powder'
    && (
      context?.productId === 'neocell-b447-biotin-collagen-keratin-60'
      || context?.productId === 'neocell-b447-biotin-keratin-ala-90'
      || context?.productId === 'neocell-b447-collagen-ha-90'
      || context?.productId === 'neocell-b447-ha-complex-120'
      || context?.productId === 'neocell-b447-joint-complex-120'
      || context?.productId === 'neocell-b447-nad-60'
      || context?.productId === 'renew-life-b444-debloat-30'
    )
  ) return 'limited';
  if (
    key === 'sodium benzoate for freshness'
    && (context?.productId?.startsWith('neocell-b448-') || context?.productId?.startsWith('neocell-b449-'))
  ) return 'limited';
  // Nutricost organic bamboo extract is Caution (Sept 22, 2026). Sundown stays Cleared.
  if (key === 'organic bamboo extract' && isNutricost(context)) return 'moderate';
  // Dec 21, 2026, t578u. Product-scoped scan grades that match the approved page.
  if (
    key === 'spirulina for color'
    && (
      context?.productId === 'nutricost-d-aspartic-acid-powder-green-apple-75-servings'
      || context?.productId === 'nutricost-l-glutamine-powder-green-apple-83-servings'
    )
  ) return 'moderate';
  if (
    key === 'organic sunflower oil'
    && (
      context?.productId === 'cymbiotika-b504-red-yeast-rice'
      || context?.productId === 'natures-way-sambucus-immune-lozenges-eucalyptus'
    )
  ) return 'cleared';
  if (key === 'vegetable oil canola coconut' && context?.productId === 'vitalproteins-b409-womens-multi-gummies-raspberry') {
    return 'limited';
  }
  if (
    ['asteraceae thistle extracts', 'organic cold pressed black seed oil', 'organic red yeast rice extract', 'organic maple extract'].includes(key)
    && context?.productId === 'cymbiotika-b504-red-yeast-rice'
  ) return 'cleared';
  return undefined;
}

function colloidalSilverCap(context?: InstantGradeContext): boolean {
  const flag = context?.activeSafetyFlag;
  if (flag?.cappedAt === 'caution' && /colloidal silver/i.test(flag.source ?? '')) return true;
  const name = `${context?.productName ?? ''}`.toLowerCase();
  return /\bsilver sol\b/.test(name) || /\bsovereign silver\b/.test(name);
}

function formLockedTier(key: string, form?: string): RiskLevel | undefined {
  if (key === 'magnesium oxide') return 'moderate';
  const flax = FLAX_OILS.has(key);
  if (!flax && !UNSETTLED_SEED_OILS.has(key)) return undefined;
  const role = oilFormRole(form);
  if (!role) return undefined;
  if (role === 'chew') return 'high';
  if (role === 'spray') return flax ? 'moderate' : undefined;
  if (role === 'topical') return 'cleared';
  if (role === 'fill' || role === 'drops') return 'moderate';
  if (role === 'liquid') return flax ? 'moderate' : 'high';
  if (role === 'powder') {
    if (SUNFLOWER_OILS.has(key)) return 'cleared';
    if (flax) return 'moderate';
    return undefined;
  }
  if (role === 'wafer') return key === 'corn oil' ? 'cleared' : undefined;
  return undefined;
}

/** Softgel gelatin shells use the existing Clean gelatin row. */
function softgelGelatinKey(key: string): string {
  if (key === 'softgel gelatin' || key === 'soft gel gelatin') return 'gelatin';
  return key;
}

function classify(raw: string, unclear: boolean, form?: string, context?: InstantGradeContext): Classified {
  const key = softgelGelatinKey(normalizeIngredient(raw));
  if (!key || isFootnote(raw)) return { kind: 'unknown', text: '' };
  const mapped = INSTANT_LOCKS[key];
  // A locked token keeps its lock. Form grades an unsettled oil, and it
  // grades flaxseed or linseed oil when the form is recognized (t544u).
  const formed = formLockedTier(key, form);
  const approved = approvedScanTier(key, raw, form, context);
  const exact = approved ?? (FLAX_OILS.has(key) && formed ? formed : (mapped ?? formed));
  if (!exact && INSTANT_UNMATCHED[key]) return { kind: 'unsettled', text: raw.trim() };
  if (exact && !unclear) {
    const flag = {
      name: raw.trim(),
      ...limitedFlag(raw.trim(), exact, 'Methodology exact token (instant grade lock map)'),
    };
    if (key === 'caramel liquid') {
      return {
        kind: 'locked',
        flag: {
          ...flag,
          why: CARAMEL_LIQUID_WHY,
          source: 'International Agency for Research on Cancer (IARC)',
        },
      };
    }
    if (key === 'caramel' && exact === 'high') {
      return {
        kind: 'locked',
        flag: {
          ...flag,
          why: SWALLOWED_CARAMEL_WHY,
          source: 'International Agency for Research on Cancer (IARC)',
        },
      };
    }
    return { kind: 'locked', flag };
  }
  if (!unclear) {
    const inherited = inheritedTier(key);
    if (inherited) {
      return {
        kind: 'locked',
        flag: {
          name: raw.trim(),
          ...limitedFlag(
            raw.trim(),
            inherited,
            inherited === 'cleared'
              ? 'Methodology exact token (instant grade juice or base)'
              : 'Methodology exact token (instant grade inherited lock)',
          ),
        },
      };
    }
  }
  if (unclear || looksUnreadable(key, raw) || fragmentOfLock(key)) {
    return { kind: 'read-failure', text: raw.trim() };
  }
  const close = closeLocks(key);
  if (close.length >= 1 && !unclear) {
    const typed = close.filter((lock) => !isCutOffPrefix(key, lock));
    const considered = typed.length > 0 ? typed : close;
    const tiers = new Set(considered.map((lock) => INSTANT_LOCKS[lock]));
    if (typed.length > 0 && tiers.size === 1) {
      const tier = [...tiers][0];
      return {
        kind: 'locked',
        flag: {
          name: raw.trim(),
          ...limitedFlag(raw.trim(), tier, 'Methodology exact token (instant grade close match)'),
        },
      };
    }
    if (tiers.size > 1 || typed.length === 0) return { kind: 'read-failure', text: raw.trim() };
  }
  const near = nearLocks(key);
  if (near.length > 0) return { kind: 'read-failure', text: raw.trim() };
  return { kind: 'unknown', text: raw.trim() };
}

function splitCommasOutsideParens(line: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  for (const char of line) {
    if (char === '(') depth += 1;
    else if (char === ')') depth = Math.max(0, depth - 1);
    if (char === ',' && depth === 0) {
      const piece = current.trim();
      if (piece) parts.push(piece);
      current = '';
      continue;
    }
    current += char;
  }
  const tail = current.trim();
  if (tail) parts.push(tail);
  return parts;
}

function explodeList(line: string, form?: string, context?: InstantGradeContext): string[] {
  if (!line.includes(',')) return [line];
  if (classify(line, false, form, context).kind === 'locked') return [line];
  const parts = splitCommasOutsideParens(line);
  return parts.length > 1 ? parts : [line];
}

/** Newlines, then the same comma and lock splits Instant Grade uses. */
export function gradeInactiveLines(lines: readonly string[]): InstantGradeResult {
  const flat = lines.flatMap((line) => line.split(/\r?\n/)).map((line) => line.trim()).filter(Boolean);
  return instantGradeFromLines(flat);
}

export function inactiveGradeBlocksPublish(grade: Pick<InstantGradeResult, 'graded' | 'unknown' | 'unsettled' | 'readFailures'>): boolean {
  return !grade.graded || grade.unknown.length > 0 || grade.unsettled.length > 0 || grade.readFailures.length > 0;
}

const TIER_RANK: Record<RiskLevel, number> = { cleared: 0, limited: 1, moderate: 2, high: 3 };

const NEUTRAL_WORD = new Set(['fruit', 'fruits', 'organic', 'natural', 'pure']);

const VAGUE_BASE = new Set([
  'oil',
  'oils',
  'vegetable oil',
  'vegetable oils',
  'color',
  'colors',
  'color added',
  'colors added',
  'flavor',
  'flavors',
  'natural flavor',
  'natural flavors',
  'natural color',
  'natural colors',
]);

function damningKey(key: string): boolean {
  return /\b(?:hydrogenated|artificial|partially)\b/.test(key) || key.includes('in lozenges');
}

function juiceCleared(key: string): boolean {
  if (/high fructose|\bhfcs\b/.test(key) || damningKey(key)) return false;
  return /\b(?:fruit|vegetable)s?\b/.test(key) && /\b(?:juice|puree|concentrate|powder)s?\b/.test(key);
}

/** Drop fruit/organic/natural/pure to a locked base. A damning word stops the guess. */
function inheritedTier(key: string): RiskLevel | null {
  if (damningKey(key)) return null;
  if (juiceCleared(key)) return 'cleared';
  const dropped = key.split(' ').filter((word) => !NEUTRAL_WORD.has(word)).join(' ');
  if (!dropped || dropped === key || damningKey(dropped) || INSTANT_UNMATCHED[dropped]) return null;
  if (INSTANT_LOCKS[dropped]) return INSTANT_LOCKS[dropped];
  if (juiceCleared(dropped)) return 'cleared';
  return null;
}

function worseTier(left: RiskLevel, right: RiskLevel): RiskLevel {
  return TIER_RANK[left] >= TIER_RANK[right] ? left : right;
}

function tierLabel(tier: RiskLevel): string {
  if (tier === 'high') return 'Not clean';
  if (tier === 'moderate') return 'Usable';
  if (tier === 'limited') return 'Limited';
  return 'Cleared';
}

function splitNamedInside(inner: string): string[] {
  return inner
    .split(/\s*,\s*|\s+and\/or\s+|\s+or\s+|\s+and\s+/i)
    .map((part) => part.replace(/^(?:including|such as|with|and)\s+/i, '').trim())
    .filter(Boolean);
}

function namedPieceTier(piece: string, vagueOil: boolean): RiskLevel | null {
  const key = normalizeIngredient(piece);
  if (!key || damningKey(key)) return null;
  if (vagueOil) {
    if (key === 'soybean oil' || key === 'soy oil') return 'cleared';
    if (key === 'mct' || key === 'mct oil' || key.startsWith('medium chain triglyceride')) return 'limited';
  }
  if (INSTANT_UNMATCHED[key]) return null;
  if (INSTANT_LOCKS[key]) return INSTANT_LOCKS[key];
  const graded = classify(piece, false);
  return graded.kind === 'locked' ? graded.flag.riskLevel : null;
}

/**
 * A vague oil or color that names locked items is one ingredient.
 * The grade is the strongest named item. The generic base lock is not used.
 */
function namedInsideFlag(line: string): IngredientFlag | null {
  const trimmed = line.trim();
  if (INSTANT_LOCKS[normalizeIngredient(trimmed)]) return null;
  const grouped = trimmed.match(/^(.+?)\s*\(([^)]*)\)\s*$/);
  if (!grouped) return null;
  const inner = grouped[2].trim();
  if (/^(?:with|contains)\b/i.test(inner)) return null;
  if (/^(?:used\s+to|used\s+as|added\s+to|added\s+for|to|for|as\s+a|as\s+an|as)\b/i.test(inner)) return null;
  const base = grouped[1].trim();
  const baseKey = normalizeIngredient(base);
  if (baseKey === 'natural flavors') return null;
  if (baseKey === 'vegetable oil' && normalizeIngredient(inner) === 'coating') return null;
  if (!VAGUE_BASE.has(baseKey)) return null;
  const vagueOil = baseKey === 'oil' || baseKey === 'oils' || baseKey.endsWith(' oil') || baseKey.endsWith(' oils');
  const pieces = splitNamedInside(inner);
  if (pieces.length === 0) return null;
  const named: { name: string; tier: RiskLevel }[] = [];
  for (const piece of pieces) {
    const tier = namedPieceTier(piece, vagueOil);
    if (!tier) return null;
    named.push({ name: piece, tier });
  }
  const worst = named.reduce((tier, piece) => worseTier(tier, piece.tier), 'cleared' as RiskLevel);
  const breakdown = named.map((piece) => `${piece.name} is ${tierLabel(piece.tier)}`).join('. ');
  const why = `${trimmed} is one ingredient. ${breakdown}. The line is ${tierLabel(worst)}, the stronger of those. The generic ${base} grade is not used.`;
  return {
    name: trimmed,
    riskLevel: worst,
    source: 'Methodology exact token (instant grade named inside)',
    ...(worst === 'cleared' || worst === 'moderate' ? { stackCountExempt: true } : {}),
    why,
  };
}

/** Drop a purpose parenthesis only when the words outside it already grade. */
function purposeRemainder(line: string): string | null {
  const trimmed = line.trim();
  const whole = normalizeIngredient(trimmed);
  if (whole && INSTANT_LOCKS[whole]) return null;
  const grouped = trimmed.match(/^(.+?)\s*\(([^)]*)\)\s*$/);
  if (!grouped) return null;
  const inner = grouped[2].trim();
  if (/\bhydrogenated\b|\bfrom shellfish\b/i.test(inner)) return null;
  if (!/^(?:used\s+to|used\s+as|added\s+to|added\s+for|to|for|as\s+a|as\s+an|as)\b/i.test(inner)) return null;
  const base = grouped[1].trim();
  if (!base || classify(base, false).kind !== 'locked') return null;
  return base;
}

function lockedPieces(baseRaw: string, innerParts: string[]): string[] | null {
  const base = baseRaw.trim().replace(/[,:;]+$/g, '').trim();
  const inner = innerParts
    .map((part) => part.replace(/^(?:and|with)\s+/i, '').trim())
    .filter(Boolean);
  if (!base || inner.length === 0) return null;
  const pieces = [base, ...inner];
  if (pieces.some((piece) => classify(piece, false).kind !== 'locked')) return null;
  return pieces;
}

/**
 * Split a parenthetical only when every piece is already a locked ingredient.
 * A line that is itself one lock, such as Beta-Carotene (color), stays whole.
 * An unknown piece stays inside the original line so the grade stays blocked.
 */
function softgelInnerPieces(inner: string): string[] {
  return inner
    .split(/\s*,\s*|\s+\band\b\s+/i)
    .map((part) => part.replace(/^(?:and|with)\s+/i, '').trim())
    .filter(Boolean);
}

/**
 * A leading softgel shell is not its own ingredient. Drop that shell word and
 * keep the inner pieces only when every piece is already locked.
 */
function splitSoftgelShell(line: string): string[] | null {
  const grouped = line.match(/^(?:softgel|soft gel)\s*\(([^)]*)\)\s*$/i);
  if (!grouped) return null;
  const inner = softgelInnerPieces(grouped[1]);
  if (inner.length === 0) return null;
  if (inner.some((piece) => classify(piece, false).kind !== 'locked')) return null;
  return inner;
}

export function splitLockedCompound(line: string): string[] | null {
  const trimmed = line.trim();
  const whole = softgelGelatinKey(normalizeIngredient(trimmed));
  if (whole && INSTANT_LOCKS[whole]) return null;

  const softgel = splitSoftgelShell(trimmed);
  if (softgel) return softgel;
  if (/^(?:softgel|soft gel)\s*\(/i.test(trimmed)) return null;

  const coated = trimmed.match(/^(.+?)\s*\(\s*(?:with|contains)\s+([^)]+)\)\s*$/i);
  if (coated) {
    return lockedPieces(coated[1], coated[2].split(/\s*,\s*|\s+\band\b\s+/i));
  }

  const grouped = trimmed.match(/^(.+?)\s*\(([^)]*)\)\s*$/);
  if (!grouped) return null;
  return lockedPieces(grouped[1], splitCommasOutsideParens(grouped[2]));
}

function prepare(lines: string[], form?: string, context?: InstantGradeContext): Array<string | IngredientFlag> {
  const split = lines
    .map(withoutFootnote)
    .flatMap((line) => explodeList(line, form, context))
    .map(withoutFootnote)
    .flatMap((line): Array<string | IngredientFlag> => {
      const skipNamedInside = (
        context?.productId === 'vitalproteins-b409-womens-multi-gummies-raspberry'
        && normalizeIngredient(line) === 'vegetable oil canola coconut'
      ) || (
        context?.productId === 'manuka-health-lemon-ginger-lozenges'
        && normalizeIngredient(line) === 'natural flavors lemon oil ginger extract'
      );
      const named = skipNamedInside ? null : namedInsideFlag(line);
      if (named) return [named];
      const purpose = purposeRemainder(line);
      if (purpose) return [purpose];
      return splitLockedCompound(line) ?? [line];
    })
    .filter((line) => typeof line !== 'string' || !isFootnote(line));
  const joined: Array<string | IngredientFlag> = [];
  for (let index = 0; index < split.length; index += 1) {
    const current = split[index];
    const next = split[index + 1];
    if (typeof current === 'string' && typeof next === 'string') {
      const left = normalizeIngredient(current);
      const right = normalizeIngredient(next);
      const combo = normalizeIngredient(`${current} ${next}`);
      // Two ingredients that each already have a lock stay separate.
      // Sorbitol + Sorbitan and Paraffin + Petrolatum are that case.
      if (INSTANT_LOCKS[combo] && !(INSTANT_LOCKS[left] && INSTANT_LOCKS[right])) {
        joined.push(`${current} ${next}`);
        index += 1;
        continue;
      }
    }
    joined.push(current);
  }
  return joined;
}

function honestNoteFrom(flags: IngredientFlag[]): string {
  return flags.map((flag) => flag.why?.trim() ?? '').filter(Boolean).join(' ');
}

const NAMED_FRUITS = [
  'lemon', 'lime', 'orange', 'berry', 'berries', 'strawberry', 'raspberry', 'blueberry',
  'blackberry', 'cherry', 'apple', 'grape', 'mango', 'peach', 'pineapple', 'watermelon',
  'banana', 'cranberry', 'pomegranate', 'passionfruit', 'grapefruit', 'tangerine', 'pear',
  'plum', 'apricot', 'kiwi', 'melon', 'guava', 'papaya', 'coconut', 'acai', 'citrus',
];

const LIMITED_FLAVOR_CARRIERS = [
  'maltodextrin',
  'propylene glycol',
  'polyethylene glycol',
  'polysorbate',
  'sucralose',
  'acesulfame potassium',
  'saccharin',
];

function isNamedFruitFlavor(raw: string): boolean {
  const key = normalizeIngredient(raw);
  if (!/\bflavou?r$/.test(key)) return false;
  if (key === 'natural flavor' || key === 'natural flavors' || key === 'organic flavor' || key === 'organic flavors' || key === 'flavor' || key === 'flavors') return false;
  if (/\bartificial\b|\bother natural\b|\bnatural flavors\b/.test(key)) return false;
  return NAMED_FRUITS.some((fruit) => key.includes(fruit));
}

function parenLimitedCarrier(raw: string, panelKeys: string[]): string | undefined {
  const self = normalizeIngredient(raw);
  const groups = raw.match(/\(([^)]*)\)/g) ?? [];
  for (const group of groups) {
    const inner = normalizeIngredient(group);
    for (const carrier of LIMITED_FLAVOR_CARRIERS) {
      if (!inner.includes(carrier)) continue;
      const listed = panelKeys.some((key) => key !== self && (key === carrier || key.includes(carrier)));
      if (!listed) return carrier;
    }
  }
  return undefined;
}

function applyNamedFruitFlavors(
  flags: IngredientFlag[],
  lines: readonly string[],
  form?: string,
  context?: InstantGradeContext,
): void {
  const panelKeys = lines.map((line) => normalizeIngredient(line)).filter(Boolean);
  for (const flag of flags) {
    if (!isNamedFruitFlavor(flag.name)) continue;
    const key = normalizeIngredient(flag.name);
    const approved = approvedScanTier(key, flag.name, form, context);
    if (approved) {
      flag.riskLevel = approved;
      flag.stackCountExempt = approved !== 'limited';
      flag.source = approved === 'moderate'
        ? 'Methodology §5 Caution (bare fruit flavor without natural, Dec 21, 2026)'
        : approved === 'limited'
          ? 'Methodology §5 Limited (named fruit flavor, product lock)'
          : 'Methodology §5 Cleared (named fruit flavor, Dec 17, 2026)';
      continue;
    }
    const carrier = parenLimitedCarrier(flag.name, panelKeys);
    if (carrier) {
      flag.riskLevel = 'limited';
      flag.stackCountExempt = false;
      flag.source = `Methodology §5 Limited (named fruit flavor lists ${carrier})`;
      continue;
    }
    if (BARE_FRUIT_USABLE.has(key)) {
      flag.riskLevel = 'moderate';
      flag.stackCountExempt = true;
      flag.source = 'Methodology §5 Caution (bare fruit flavor without natural, Dec 21, 2026)';
      continue;
    }
    flag.riskLevel = 'cleared';
    flag.stackCountExempt = true;
    flag.source = 'Methodology §5 Cleared (named fruit flavor, Dec 17, 2026)';
  }
}

export function instantGradeFromLines(lines: string[], unclear: string[] = [], form?: string, context?: InstantGradeContext): InstantGradeResult {
  const prepared = prepare(lines, form, context);
  const locked: IngredientFlag[] = [];
  const readFailures: string[] = [];
  const unknown: string[] = [];
  const unsettled: string[] = [];
  for (const line of prepared) {
    if (typeof line !== 'string') {
      locked.push(line);
      continue;
    }
    const result = classify(line, false, form, context);
    if (result.kind === 'locked') locked.push(result.flag);
    else if (result.kind === 'read-failure') readFailures.push(result.text);
    else if (result.kind === 'unsettled' && result.text) unsettled.push(result.text);
    else if (result.text) unknown.push(result.text);
  }
  for (const line of unclear) {
    if (typeof line === 'string' && line.trim()) readFailures.push(line.trim());
  }
  const blocked = [...readFailures, ...unsettled, ...unknown];
  const matched = locked.map((flag) => flag.name);
  applyNamedFruitFlavors(locked, lines, form, context);
  const honestNote = honestNoteFrom(locked);
  const high = locked.some((flag) => flag.riskLevel === 'high');
  if (high) {
    return {
      graded: true,
      verdict: 'avoid',
      blocked,
      readFailures,
      unknown,
      unsettled,
      retake: false,
      matched,
      flags: locked,
      confirmCandidate: confirmFor(readFailures, unknown, unsettled, true),
      honestNote,
    };
  }
  if (readFailures.length > 0) {
    return {
      graded: false,
      verdict: null,
      blocked,
      readFailures,
      unknown,
      unsettled,
      retake: true,
      matched,
      flags: locked,
      confirmCandidate: confirmFor(readFailures, unknown, unsettled, false),
      honestNote,
    };
  }
  if (unsettled.length > 0 || unknown.length > 0 || locked.length === 0) {
    return {
      graded: false,
      verdict: null,
      blocked,
      readFailures,
      unknown,
      unsettled,
      retake: false,
      matched,
      flags: locked,
      confirmCandidate: null,
      honestNote,
    };
  }
  const verdict = computeVerdictFromInactiveIngredients(
    locked,
    colloidalSilverCap(context)
      ? { cappedAt: 'caution', source: 'Methodology §4 / §5 colloidal silver active-safety cap', description: 'Argyria risk' }
      : undefined,
  ).verdict;
  return {
    graded: true,
    verdict,
    blocked: [],
    readFailures: [],
    unknown: [],
    unsettled: [],
    retake: false,
    matched,
    flags: locked,
    confirmCandidate: null,
    honestNote,
  };
}

export function gradeWithConfirmedCandidate(
  lines: string[],
  unclear: string[],
  confirmed: ConfirmCandidate,
  form?: string,
  context?: InstantGradeContext,
): InstantGradeResult {
  const rawKey = normalizeIngredient(confirmed.raw);
  let replaced = false;
  const nextLines = lines.map((line) => {
    if (normalizeIngredient(line) !== rawKey) return line;
    replaced = true;
    return confirmed.candidate;
  });
  if (!replaced) nextLines.push(confirmed.candidate);
  const nextUnclear = unclear.filter((line) => normalizeIngredient(line) !== rawKey);
  return instantGradeFromLines(nextLines, nextUnclear, form, context);
}

export function readFailureSentence(token: string): string {
  return `We couldn’t make out ${token} — it looks blurry or incomplete. Tap to retake the photo.`;
}

export function unknownSentence(token: string): string {
  return `This ingredient isn’t in our database yet: ${token}.`;
}

export function unsettledSentence(token: string): string {
  return `This ingredient doesn’t have a settled grade yet: ${token}.`;
}

export const SAVED_PHOTOS_LINE = 'We’ve saved the photos so the team can review.';
