import type { IngredientFlag, RiskLevel } from '@/lib/ratingRecord';
import { ingredientCountsTowardLimitedStack } from '@/lib/scan-preview/limitedStackEligibility';
import { publishedCitation, scrubConsumerWhy, type PublishedCitation } from '@/lib/scan-preview/consumerWhy';
import { librarySources, lookupLibraryEntry } from '@/lib/scan-preview/ingredientLibrary';

export type ShopperGrade = 'Not clean' | 'Usable' | 'Limited' | 'Clean' | 'Not rated yet';

export type DetailLink = {
  label: string;
  href: string;
};

export type DetailSource = {
  chip: string;
  name: string;
  href: string;
};

export type GradeComparison = {
  title: 'GRADE DEPENDS ON HOW IT\'S PRINTED' | 'GRADE DEPENDS ON FORM';
  rows: Array<{ print: string; grade: ShopperGrade; current: boolean }>;
};

export type IngredientDetail = {
  name: string;
  role: string;
  grade: ShopperGrade;
  whatItIs: string;
  whyHeading: string;
  whyBody: string;
  risks: string[];
  opacity: boolean;
  countsTowardStack: boolean;
  comparison: GradeComparison | null;
  sources: DetailSource[];
  labelDatabaseNote: string | null;
};

const FDA_FLAVOR: DetailSource = {
  chip: 'FDA 21 CFR § 101.22',
  name: 'U.S. Food and Drug Administration',
  href: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfCFR/CFRSearch.cfm?fr=101.22',
};

const EFSA_TIO2: DetailSource = {
  chip: 'EFSA 2021',
  name: 'European Food Safety Authority',
  href: 'https://www.efsa.europa.eu/en/efsajournal/pub/6585',
};

const LABEL_NOTE =
  'DailyMed and the NIH Dietary Supplement Label Database show what the label prints. They are not the reason for this grade.';

function keyOf(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function shopperGrade(level: RiskLevel): ShopperGrade {
  if (level === 'high') return 'Not clean';
  if (level === 'moderate') return 'Usable';
  if (level === 'limited') return 'Limited';
  return 'Clean';
}

export function ingredientRole(name: string): string {
  const n = keyOf(name);
  if (/titanium dioxide|e171/.test(n)) return 'Coloring & opacifier';
  if (/\b(color|colour|dye|lake|annatto|carmine|carotene)\b/.test(n)) return 'Coloring';
  if (/natural flavou?rs?$/.test(n) || /^(artificial )?flavou?rs?$/.test(n) || /organic natural flavou?rs?$/.test(n)) {
    return 'Proprietary flavoring blend';
  }
  if (/\bflavou?r\b/.test(n)) return 'Flavoring';
  if (/fragrance|parfum/.test(n)) return 'Scent';
  if (/hypromellose|vegetable capsule|vegetarian capsule|vegan capsule|cellulose capsule/.test(n)) {
    return 'Plant-based capsule shell';
  }
  if (/\b(capsule|gelatin|softgel shell)\b/.test(n)) return 'Capsule shell';
  if (/magnesium stearate|stearic acid|silicon dioxide|silica|silicon\b/.test(n)) return 'Flow agent or lubricant';
  if (/sorbate|benzoate|sorbic/.test(n)) return 'Preservative';
  if (/\b(sugar|syrup|sucrose|dextrose|fructose|honey|molasses|stevia|monk fruit|xylitol|maltitol|sorbitol)\b/.test(n)) {
    return 'Sweetener';
  }
  if (/\boil\b/.test(n)) return 'Oil';
  if (/glycerin|glycerine|glycerol/.test(n)) return 'Humectant';
  if (/\b(wax|coating|coat)\b/.test(n)) return 'Coating';
  if (/cellulose|starch|rice flour|rice powder|maltodextrin|dicalcium|calcium carbonate/.test(n)) return 'Filler';
  if (/citric acid|malic acid|ascorbic/.test(n)) return 'Acidulant';
  if (/\b(gum|pectin|carrageenan|agar)\b/.test(n)) return 'Thickener';
  if (/alcohol|ethanol/.test(n)) return 'Solvent';
  if (/lecithin|polysorbate|mono and diglycerides|monoglyceride/.test(n)) return 'Emulsifier';
  if (/tocopherol|vitamin e|ascorbyl palmitate/.test(n)) return 'Antioxidant';
  if (/extract|powder|leaf|root|fruit|herb/.test(n)) return 'Plant ingredient';
  if (/water|purified water/.test(n)) return 'Base';
  return 'Ingredient in this product';
}

function shopperCopy(text: string): string {
  return text
    .replace(/\bMethodology\s*§\s*\d+[a-z]?\b/gi, '')
    .replace(/\bfounder locks?\b/gi, '')
    .replace(/\bt\d+[a-z]?\b/gi, '')
    .replace(/\bCleared\b/g, 'Clean')
    .replace(/\bcleared\b/g, 'clean')
    .replace(/\bCaution\b/g, 'Usable')
    .replace(/\bAvoid\b/g, 'Not clean')
    .replace(/\bHigh risk\b/gi, 'Not clean')
    .replace(/\bLimited risk\b/gi, 'Limited')
    .replace(/\bModerate risk\b/gi, 'Usable')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .trim();
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function whyHeading(level: RiskLevel): string {
  if (level === 'high') return "POTENTIAL ASSOCIATED RISKS · WHY IT'S NOT CLEAN";
  if (level === 'limited') return "WHY IT'S LIMITED";
  if (level === 'moderate') return "WHY IT'S USABLE";
  return "WHY IT'S CLEAN";
}

export function isOpacityLimited(ingredient: Pick<IngredientFlag, 'name' | 'riskLevel'>): boolean {
  if (ingredient.riskLevel !== 'limited') return false;
  const n = keyOf(ingredient.name);
  if (/^(organic )?(natural )?flavou?rs?$/.test(n)) return true;
  if (/^artificial flavou?rs?$/.test(n)) return true;
  if (n === 'fragrance' || n === 'parfum' || n === 'flavor' || n === 'flavors') return true;
  if (/\b(natural flavou?rs?|artificial flavou?rs?|organic natural flavou?rs?)\b/.test(n)) return true;
  if (/\b(coating|blend)\b/.test(n) && !/\b(carnauba|beeswax|cellulose|hypromellose)\b/.test(n)) return true;
  return false;
}

function chipFor(citation: PublishedCitation): DetailSource | null {
  if (!citation.sourceHref) return null;
  const short = citation.sourceName
    .replace('European Food Safety Authority', 'EFSA')
    .replace('International Agency for Research on Cancer', 'IARC')
    .replace('U.S. Food and Drug Administration', 'FDA')
    .replace('Environmental Working Group', 'Environmental Working Group')
    .replace('Center for Science in the Public Interest', 'CSPI')
    .replace('U.S. National Toxicology Program', 'NTP')
    .replace('California Proposition 65', 'Prop 65')
    .replace('European Medicines Agency', 'EMA')
    .replace('Joint FAO/WHO Expert Committee on Food Additives', 'JECFA')
    .replace('World Health Organization', 'WHO');
  return { chip: short, name: citation.sourceName, href: citation.sourceHref };
}

function flavorComparison(name: string, level: RiskLevel): GradeComparison | null {
  const n = keyOf(name);
  if (!/\bflavou?r/.test(n) && n !== 'fragrance') return null;
  const fruit = n.match(/\b(banana|orange|cherry|grape|strawberry|raspberry|lemon|lime|apple|berry)\b/);
  const fruitName = fruit?.[1] ?? 'banana';
  const titled = fruitName.charAt(0).toUpperCase() + fruitName.slice(1);
  const rows: GradeComparison['rows'] = [
    { print: fruit ? `${titled} flavor` : 'A bare fruit flavor, such as Banana flavor', grade: 'Usable', current: false },
    { print: fruit ? `Natural ${titled} Flavor` : 'Natural Banana Flavor', grade: 'Clean', current: false },
    { print: 'Natural flavors', grade: 'Limited', current: false },
  ];
  const bare = new RegExp(`^${fruitName} flavou?r$`);
  const named = new RegExp(`^natural ${fruitName} flavou?r$`);
  if (bare.test(n) && level === 'moderate') rows[0].current = true;
  else if (named.test(n) && level === 'cleared') rows[1].current = true;
  else if (/^(organic )?(natural )?flavou?rs?$/.test(n) || n === 'flavor' || n === 'flavors') rows[2].current = true;
  else rows.push({ print: name, grade: shopperGrade(level), current: true });
  return { title: "GRADE DEPENDS ON HOW IT'S PRINTED", rows };
}

function oilComparison(name: string, level: RiskLevel, form?: string): GradeComparison | null {
  const n = keyOf(name);
  if (!/\b(sunflower|safflower|canola|soybean|soy|corn|palm|cottonseed|grapeseed|vegetable) oil\b/.test(n)) return null;
  if (/flax|olive|coconut|fish|mct|medium chain/.test(n)) return null;
  const formText = (form ?? '').toLowerCase();
  const rows: GradeComparison['rows'] = [
    { print: 'Softgel, capsule, or tablet fill', grade: 'Usable', current: false },
    { print: 'Liquid or chewable base', grade: 'Not clean', current: false },
    { print: 'Cream, lotion, or ointment', grade: 'Clean', current: false },
  ];
  if (/\b(cream|lotion|ointment|salve|topical)\b/.test(formText) && level === 'cleared') rows[2].current = true;
  else if (/\b(liquid|chew|gummy|lozenge)\b/.test(formText) && level === 'high') rows[1].current = true;
  else if (level === 'moderate') rows[0].current = true;
  else rows.push({ print: form ? `${name} in this ${form}` : name, grade: shopperGrade(level), current: true });
  return { title: 'GRADE DEPENDS ON FORM', rows };
}

function caramelComparison(name: string, level: RiskLevel): GradeComparison | null {
  const n = keyOf(name);
  if (!/\bcaramel\b/.test(n)) return null;
  const rows: GradeComparison['rows'] = [
    { print: 'Caramel, no color word', grade: 'Clean', current: n === 'caramel' && level === 'cleared' },
    { print: 'Caramel color, class not named', grade: 'Not clean', current: /caramel color|caramel colour|caramel liquid/.test(n) || (n === 'caramel' && level === 'high') },
  ];
  if (!rows.some((row) => row.current)) {
    rows.push({ print: name, grade: shopperGrade(level), current: true });
  }
  return { title: "GRADE DEPENDS ON HOW IT'S PRINTED", rows };
}

export function displayRole(name: string, level: RiskLevel): string {
  return lookupLibraryEntry(name, level)?.role ?? ingredientRole(name);
}

export function unratedDogIngredientDetail(name: string): IngredientDetail {
  return {
    name,
    role: 'Not rated yet',
    grade: 'Not rated yet',
    whatItIs: `${name} has not been rated for dogs yet.`,
    whyHeading: 'NOT RATED YET',
    whyBody: `${name} is not rated yet for dogs.`,
    risks: [],
    opacity: false,
    countsTowardStack: false,
    comparison: null,
    sources: [],
    labelDatabaseNote: null,
  };
}

export function ingredientDetail(ingredient: IngredientFlag, form?: string, whyBody?: string): IngredientDetail {
  const library = lookupLibraryEntry(ingredient.name, ingredient.riskLevel);
  const role = library?.role ?? ingredientRole(ingredient.name);
  const grade = shopperGrade(ingredient.riskLevel);
  const raw = whyBody ?? ingredient.why ?? '';
  const cleaned = shopperCopy(scrubConsumerWhy(raw) || raw);
  const parts = sentences(cleaned);
  const whatItIs = library?.whatItIs || parts[0]
    || `${ingredient.name} is used here as ${role.charAt(0).toLowerCase()}${role.slice(1)}.`;
  const rest = parts.slice(1).join(' ');
  const whyBodyText = library?.why || rest
    || (isOpacityLimited(ingredient)
      ? `${ingredient.name} is Limited because the panel does not name every component.`
      : `${ingredient.name} is ${grade} on this label.`);
  const opacity = isOpacityLimited(ingredient);
  const citation = publishedCitation(ingredient, `${cleaned}\n${raw}`);
  const sources: DetailSource[] = [];
  const push = (source: DetailSource | null) => {
    if (!source) return;
    if (sources.some((item) => item.href === source.href)) return;
    sources.push(source);
  };
  if (library) {
    for (const source of librarySources(library)) {
      push({ chip: source.chip, name: source.name, href: source.href });
    }
  } else {
    if (/titanium dioxide|e171/i.test(ingredient.name)) push(EFSA_TIO2);
    if (opacity) push(FDA_FLAVOR);
    const cited = chipFor(citation);
    if (cited && !sources.some((item) => item.name === cited.name)) push(cited);
  }
  const comparison = flavorComparison(ingredient.name, ingredient.riskLevel)
    ?? oilComparison(ingredient.name, ingredient.riskLevel, form)
    ?? caramelComparison(ingredient.name, ingredient.riskLevel);
  const labelFact = opacity || /dailymed|dsld|label database/i.test(`${ingredient.source ?? ''} ${raw}`);
  return {
    name: ingredient.name,
    role,
    grade,
    whatItIs: shopperCopy(whatItIs),
    whyHeading: whyHeading(ingredient.riskLevel),
    whyBody: shopperCopy(whyBodyText),
    risks: library?.risks ?? [],
    opacity,
    countsTowardStack: ingredient.riskLevel === 'limited' && ingredientCountsTowardLimitedStack(ingredient),
    comparison,
    sources,
    labelDatabaseNote: labelFact ? LABEL_NOTE : null,
  };
}

const LINKABLE: Array<{ pattern: RegExp; href: string }> = [
  { pattern: /European Food Safety Authority|\bEFSA\b/g, href: 'https://www.efsa.europa.eu/en/topics/topic/food-additives' },
  { pattern: /International Agency for Research on Cancer|\bIARC\b/g, href: 'https://monographs.iarc.who.int/list-of-classifications' },
  { pattern: /Food and Drug Administration|\bFDA\b/g, href: 'https://www.fda.gov/food/food-additives-petitions/food-additive-status-list' },
  { pattern: /Environmental Working Group|\bEWG\b/g, href: 'https://www.ewg.org/foodscores' },
  { pattern: /Center for Science in the Public Interest|\bCSPI\b/g, href: 'https://www.cspi.org/eating-healthy/chemical-cuisine' },
  { pattern: /National Toxicology Program|\bNTP\b/g, href: 'https://ntp.niehs.nih.gov/whatwestudy/assessments/cancer/roc' },
  { pattern: /European Medicines Agency|\bEMA\b/g, href: 'https://www.ema.europa.eu/en/human-regulatory-overview/research-development/scientific-guidelines/quality-guidelines/quality-guidelines-excipients' },
  { pattern: /European Union/g, href: 'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32022R0063' },
  { pattern: /World Health Organization|\bWHO\b/g, href: 'https://www.who.int/news-room/fact-sheets/detail/trans-fat' },
  { pattern: /Health Canada/g, href: 'https://www.canada.ca/en/health-canada/services/food-nutrition/food-safety/food-additives.html' },
  { pattern: /Proposition 65/g, href: 'https://oehha.ca.gov/proposition-65/proposition-65-list' },
];

export function linkedWhyParts(text: string): Array<{ text: string; href?: string }> {
  const hits: Array<{ start: number; end: number; href: string }> = [];
  for (const item of LINKABLE) {
    const pattern = new RegExp(item.pattern.source, 'g');
    for (const match of text.matchAll(pattern)) {
      if (match.index == null) continue;
      hits.push({ start: match.index, end: match.index + match[0].length, href: item.href });
    }
  }
  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  const parts: Array<{ text: string; href?: string }> = [];
  let cursor = 0;
  for (const hit of hits) {
    if (hit.start < cursor) continue;
    if (hit.start > cursor) parts.push({ text: text.slice(cursor, hit.start) });
    const href = /who|world health organization/i.test(text.slice(hit.start, hit.end)) && /aspartame/i.test(text)
      ? 'https://www.who.int/news/item/14-07-2023-aspartame-hazard-and-risk-assessment-results-released'
      : hit.href;
    parts.push({ text: text.slice(hit.start, hit.end), href });
    cursor = hit.end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) });
  return parts.length ? parts : [{ text }];
}
