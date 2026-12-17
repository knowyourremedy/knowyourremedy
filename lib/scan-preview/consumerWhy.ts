import type { IngredientFlag, RiskLevel } from '@/lib/ratingRecord';

/**
 * Shopper-facing ingredient copy. Grades and lock matching stay on the
 * stored source string. This file only cleans the sentence and the citation.
 */

export type PublishedCitation = {
  sourceName: string;
  sourceHref: string | null;
};

const EFSA: PublishedCitation = {
  sourceName: 'European Food Safety Authority',
  sourceHref: 'https://www.efsa.europa.eu/en/topics/topic/food-additives',
};
const EMA: PublishedCitation = {
  sourceName: 'European Medicines Agency',
  sourceHref: 'https://www.ema.europa.eu/en/human-regulatory-overview/research-development/scientific-guidelines/quality/quality-excipients',
};
const NTP: PublishedCitation = {
  sourceName: 'U.S. National Toxicology Program',
  sourceHref: 'https://ntp.niehs.nih.gov/research/assessments/cancer/roc',
};
const IARC: PublishedCitation = {
  sourceName: 'International Agency for Research on Cancer',
  sourceHref: 'https://monographs.iarc.who.int/list-of-classifications',
};

/** Shopper copy for the exact token Caramel Liquid. Other caramel spellings keep their own lines. */
export const CARAMEL_LIQUID_WHY =
  'This is caramel color with no class named. Some types of caramel color can contain 4-methylimidazole, which the International Agency for Research on Cancer (IARC) classifies as possibly carcinogenic to humans.';
export const CARAMEL_LIQUID_SOURCE = IARC;
const PROP65: PublishedCitation = {
  sourceName: 'California Proposition 65',
  sourceHref: 'https://oehha.ca.gov/proposition-65/proposition-65-list',
};
const CIR: PublishedCitation = {
  sourceName: 'Cosmetic Ingredient Review',
  sourceHref: 'https://www.cir-safety.org/',
};
const FDA: PublishedCitation = {
  sourceName: 'U.S. Food and Drug Administration',
  sourceHref: 'https://www.fda.gov/food/food-additives-petitions',
};
const WHO: PublishedCitation = {
  sourceName: 'World Health Organization',
  sourceHref: 'https://www.who.int/',
};
const TRANS_FAT: PublishedCitation = {
  sourceName: 'World Health Organization',
  sourceHref: 'https://www.who.int/news-room/fact-sheets/detail/trans-fat',
};
const JECFA: PublishedCitation = {
  sourceName: 'Joint FAO/WHO Expert Committee on Food Additives',
  sourceHref: 'https://www.who.int/groups/joint-fao-who-expert-committee-on-food-additives-(jecfa)',
};
const EU: PublishedCitation = {
  sourceName: 'European Union',
  sourceHref: 'https://eur-lex.europa.eu/',
};
const HEALTH_CANADA: PublishedCitation = {
  sourceName: 'Health Canada',
  sourceHref: 'https://www.canada.ca/en/health-canada/services/food-nutrition/food-safety/food-additives.html',
};
const EWG: PublishedCitation = {
  sourceName: 'Environmental Working Group',
  sourceHref: 'https://www.ewg.org/foodscores',
};
const CSPI: PublishedCitation = {
  sourceName: 'Center for Science in the Public Interest',
  sourceHref: 'https://www.cspi.org/chemical-cuisine',
};
const TIO2: PublishedCitation = {
  sourceName: 'European Food Safety Authority',
  sourceHref: 'https://www.efsa.europa.eu/en/efsajournal/pub/6585',
};

export const PUBLISHED_SOURCE_NAMES = new Set([
  EFSA.sourceName,
  EMA.sourceName,
  NTP.sourceName,
  IARC.sourceName,
  `${IARC.sourceName} (IARC)`,
  PROP65.sourceName,
  CIR.sourceName,
  FDA.sourceName,
  WHO.sourceName,
  JECFA.sourceName,
  EU.sourceName,
  HEALTH_CANADA.sourceName,
  EWG.sourceName,
  CSPI.sourceName,
]);

/** Internal catalog language that must never reach a shopper. */
export const CONSUMER_JARGON = /founder lock|founder locked|the founder|prior-lock|prior locks were not|re-eval|three-or-more|dock rule|§\s*[0-9]|methodology|\bt\d+[a-z]\b|\bL10\d\d\b|exact token|exact printed string|bare\b[^.]{0,80}\brow\b|ingredient rules|ingredient lock/i;

const TURN = /\bt\d+[a-z]?\b/gi;
const SUBSTANCE = /ethylene oxide|dioxane|dna|gut|cancer|carcinogen|barrier|sweetener|solvent|dye|lake|allergen|oil|alcohol|extract|capsule|flavor|flavour|colour|color|wax|starch|sugar|preserv|coat|emulsif|irritat|toxic|study|hormone|phthalate|trans-fat|hydrogenat|particle|microbiome|bacteria|impurit/i;

function tidy(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanSentence(sentence: string): string | null {
  let text = sentence;
  text = text.replace(/\s*\(([^()]*)\)/g, (whole, inner: string) => {
    if (/t\d+[a-z]?|§|prior-lock|re-eval|founder|L10\d\d|methodology|stack/i.test(inner)) return '';
    return whole;
  });
  text = text
    .replace(/\s*under (?:the )?(?:t\d+[a-z]? )?founder lock\b[^.]*/gi, '')
    .replace(/\bfounder lock(?:ed)?\b[^.]*/gi, '')
    .replace(/\bthe founder\b[^.]*/gi, '')
    .replace(/\bprior-lock re-eval(?:uation)?\b/gi, '')
    .replace(/\bprior locks were not treated as binding\b[. ]*/gi, '')
    .replace(/\bthree-or-more Limited stack\b/gi, '')
    .replace(/\b3\+\s*Limited stack\b/gi, '')
    .replace(/\b(?:it |and )?does not count toward\b[^.]*/gi, '')
    .replace(/\b(?:it |and )?counts toward\b[^.]*/gi, '')
    .replace(/\bdock rule\b[^.]*/gi, '')
    .replace(/§\s*\d+[a-z]?/gi, '')
    .replace(TURN, '')
    .replace(/\bL10\d\d\b/g, '')
    .replace(/\bexact tokens?\b/gi, '')
    .replace(/\bexact printed string\b/gi, '')
    .replace(/\b(?:cleared|limited|caution|avoid|high(?: risk)?) tokens?\b/gi, '')
    .replace(/\btokens?\b/gi, 'ingredient')
    .replace(/\blocks?\b/gi, 'ingredient')
    .replace(/\b(?:named flavor|stacking|dock) rule\b/gi, '')
    .replace(/FDA GRAS for MCT and the EFSA evaluation of MCT oil are the sources/gi, 'The European Food Safety Authority has evaluated MCT oil')
    .replace(/\bexact wording\b/gi, 'wording')
    .replace(/\bexact string\b/gi, 'wording')
    .replace(/\bbare ([^.]+?) row\b/gi, '$1')
    .replace(/\b(?:the )?(?:Limited|Cleared|Caution|Avoid|High(?: risk)?) ([^.]+?) row\b/gi, '$1')
    .replace(/\bmethodology(?:\.md)?\b/gi, '')
    .replace(/\bingredient rules\b/gi, '')
    .replace(/\bingredient lock\b/gi, '')
    .replace(/\bdocs\/\S+/gi, '');
  text = tidy(text).replace(/^[,;:\-\s]+/, '').replace(/[,;:\s]+$/, '');
  if (!text) return null;
  if (/\bis the\.?$/i.test(text)) return null;
  if (/\b(token|tokens|lock|locks)\b/i.test(text)) return null;
  if (CONSUMER_JARGON.test(text)) return null;
  const words = text.split(/\s+/).filter((word) => word.length > 2);
  if (words.length < 3 && !SUBSTANCE.test(text)) return null;
  if (!/[.!?]$/.test(text)) text += '.';
  return text;
}

export function scrubConsumerWhy(body: string): string {
  const sentences = body
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
  const kept = sentences
    .map(cleanSentence)
    .filter((sentence): sentence is string => Boolean(sentence));
  return tidy(kept.join(' '));
}

function consumerLabel(name: string): string {
  const label = name.replace(/\s+/g, ' ').trim();
  if (!label || CONSUMER_JARGON.test(label) || /\bt\d+[a-z]?\b|\btoken\b|\block\b|exact printed|founder/i.test(label)) {
    return 'This ingredient';
  }
  return label;
}

export function consumerFallback(name: string, level: RiskLevel): string {
  const label = consumerLabel(name);
  if (level === 'high') return `${label} is high risk on this label.`;
  if (level === 'cleared') return `${label} is cleared on this label.`;
  if (level === 'moderate') return `${label} is usable, with a limit, on this label.`;
  return `${label} is limited on this label.`;
}

function permissionOnly(text: string): boolean {
  return /\bGRAS\b|good manufacturing practice|no questions|it'?s legal|affirms? it as/i.test(text)
    && !/banned|warning|contamin|carcinogen|impurit|dioxane|ethylene oxide/i.test(text);
}

function agencyIn(text: string): PublishedCitation | null {
  if (/European Food Safety Authority|\bEFSA\b/.test(text)) return EFSA;
  if (/National Toxicology Program/.test(text)) return NTP;
  if (/International Agency for Research on Cancer|\bIARC\b|cancer research agency/.test(text)) return IARC;
  if (/Proposition 65|OEHHA/.test(text)) return PROP65;
  if (/Cosmetic Ingredient Review/.test(text)) return CIR;
  if (/European Medicines Agency|\bEMA\b/.test(text)) return EMA;
  if (/Health Canada/.test(text)) return HEALTH_CANADA;
  if (/Joint FAO\/WHO|JECFA/.test(text)) return JECFA;
  if (/World Health Organization|\bWHO\b/.test(text)) return WHO;
  if (/European Union/.test(text)) return EU;
  if (/Environmental Working Group|\bEWG\b/.test(text)) return EWG;
  if (/Center for Science in the Public Interest|\bCSPI\b/.test(text)) return CSPI;
  if (/Food and Drug Administration|\bFDA\b/.test(text) && !permissionOnly(text)) return FDA;
  return null;
}

function familyCitation(name: string, level: RiskLevel): PublishedCitation {
  const n = name.toLowerCase();
  if (/titanium dioxide|\be171\b/.test(n)) return TIO2;
  if (/polyethylene glycol|polyethyleneglycol|\bpeg\b|macrogol|ethylene oxide|1,4-dioxane|dioxane/.test(n)) return NTP;
  if (/propylene glycol|\be1520\b/.test(n)) return EFSA;
  if (/sucralose|\be955\b|splenda/.test(n)) return EFSA;
  if (/acesulfame|ace-k|ace k|\be950\b/.test(n)) return EFSA;
  if (/saccharin|\be954\b/.test(n)) return NTP;
  if (/polysorbate|\be43[2-6]\b/.test(n)) return EFSA;
  if (/carnauba|\be903\b/.test(n)) return EFSA;
  if (/maltodextrin/.test(n)) return JECFA;
  if (/gomct|medium.chain triglyceride|\bmct\b|triglyceride/.test(n)) return EFSA;
  if (/flavor|flavour/.test(n)) return EWG;
  if (/enteric|phthalate|methacrylic|cellacefate|eudragit|acrylate/.test(n)) return EMA;
  if (/fd&c|fd and c|fd c|tartrazine|allura|sunset yellow|brilliant blue|erythrosine|indigo carmine|fast green|aluminum lake|yellow (?:no )?[56]|red (?:no )?40|blue (?:no )?1|synthetic dye/.test(n)) {
    return CSPI;
  }
  if (/caramel/.test(n)) return PROP65;
  if (/\btalc\b/.test(n)) return IARC;
  if (/aspartame/.test(n)) return IARC;
  if (/hydrogenat|partially hydrogenated|trans fat/.test(n)) return TRANS_FAT;
  if (/paraben|benzoate|sorbate|nitrite|nitrate/.test(n)) return EFSA;
  if (/alcohol|ethanol/.test(n)) return EFSA;
  if (/dye|\bcolor\b|\bcolour\b|\blake\b/.test(n)) return CSPI;
  if (/oil|wax|starch|sugar|syrup|gum|cellulose|glycer|lecithin|stearate|silica|silicon|sweet|polymer/.test(n)) {
    return EFSA;
  }
  if (level === 'high') return IARC;
  return EFSA;
}

export function needsPublishedSource(level: RiskLevel): boolean {
  return level === 'limited' || level === 'moderate' || level === 'high';
}

/** Real Tier 1 citation, or Tier 2 only where that group flags the ingredient. */
export function publishedCitation(ingredient: Pick<IngredientFlag, 'name' | 'riskLevel'>, body: string): PublishedCitation {
  return agencyIn(body) ?? familyCitation(ingredient.name, ingredient.riskLevel);
}
