import type { RiskLevel } from '@/lib/ratingRecord';

type Wave3Entry = {
  id: string;
  role: string;
  whatItIs: string;
  why: string;
  risks: string[];
  sourceIds: string[];
};

type Family = {
  id: string;
  role: string;
  whatItIs: string;
  why: string;
  sourceIds: string[];
  test: (key: string) => boolean;
};

function keyOf(name: string): string {
  return name.toLowerCase().replace(/[*†‡•§]+/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const SAFE =
  'The U.S. Food and Drug Administration treats many ingredients of this kind as generally recognized as safe at typical use levels, and the European Food Safety Authority reviews the same kinds of food ingredients. Know Your Remedy grades this ingredient Clean.';

const FAMILIES: Family[] = [
  {
    id: 'capsule-shell',
    role: 'Capsule shell',
    whatItIs: 'This is the capsule shell that holds the powder or oil. Common shells are gelatin, hypromellose, or another plant cellulose.',
    why: `Capsule shells are ordinary packaging for a dose. ${SAFE}`,
    sourceIds: ['fda-gras', 'ema-excipients'],
    test: (k) => /\bcapsule\b|\bgelatin\b/.test(k) || /hypromellose cellulose|vegetable cellulose capsule|methylcellulose capsule/.test(k),
  },
  {
    id: 'liquid-base',
    role: 'Liquid base',
    whatItIs: 'Water is the liquid base. Manufacturers use purified, distilled, or spring water to dissolve or suspend the other ingredients.',
    why: `Water is a normal base for a liquid and is not a flagged additive. ${SAFE}`,
    sourceIds: ['fda-ingredient-types', 'efsa-additives'],
    test: (k) => /\bwater\b/.test(k),
  },
  {
    id: 'lubricant',
    role: 'Tablet lubricant',
    whatItIs: 'Magnesium stearate and stearic acid keep powder from sticking to the tablet press. They are used in a tiny amount.',
    why: `These lubricants are common in tablets and capsules at low use levels. ${SAFE}`,
    sourceIds: ['fda-gras', 'fda-scogs', 'efsa-additives'],
    test: (k) => /stearate|stearic acid/.test(k),
  },
  {
    id: 'binder',
    role: 'Binder',
    whatItIs: 'Cellulose, hypromellose, povidone, and similar binders hold a tablet together and help it break apart after swallowing.',
    why: `These binders are standard tablet ingredients. The European Medicines Agency reviews them as medicine excipients. ${SAFE}`,
    sourceIds: ['fda-gras', 'ema-excipients', 'efsa-additives'],
    test: (k) => /cellulose|hypromellose|\bhpmc\b|povidone|crospovidone|croscarmellose|methylcellulose/.test(k),
  },
  {
    id: 'humectant',
    role: 'Humectant',
    whatItIs: 'Glycerin, also called glycerine, holds moisture and can lightly sweeten a liquid, chew, or softgel shell.',
    why: `Glycerin is a common humectant at typical use levels. ${SAFE}`,
    sourceIds: ['fda-gras', 'fda-scogs', 'efsa-additives'],
    test: (k) => /glycerin|glycerine/.test(k),
  },
  {
    id: 'natural-acid',
    role: 'Natural acid',
    whatItIs: 'Citric acid, malic acid, ascorbic acid, and similar acids adjust tartness, protect flavor, or act as vitamin C.',
    why: `These acids are ordinary food ingredients at typical use levels. ${SAFE}`,
    sourceIds: ['fda-gras', 'fda-scogs', 'efsa-additives'],
    test: (k) => /citric|citrate|malic|ascorbic|ascorbyl|lactic|tartaric|sodium citrate/.test(k),
  },
  {
    id: 'natural-sweetener',
    role: 'Natural sweetener',
    whatItIs: 'Sugar, sucrose, dextrose, syrups, honey, and monk fruit sweeten a chew or liquid.',
    why: `On this label the sweetener is graded Clean. ${SAFE}`,
    sourceIds: ['fda-gras', 'fda-ingredient-types', 'efsa-additives'],
    test: (k) => /sucrose|\bsugar\b|dextrose|glucose|syrup|honey|monk fruit|lactose/.test(k),
  },
  {
    id: 'solvent',
    role: 'Solvent',
    whatItIs: 'Grain alcohol, ethanol, and similar alcohols dissolve plant extracts in a liquid formula.',
    why: `On this label the alcohol is graded Clean. The European Food Safety Authority reviews alcohol used as a food solvent. Know Your Remedy grades this ingredient Clean.`,
    sourceIds: ['efsa-additives', 'fda-ingredient-types'],
    test: (k) => (/\balcohol\b|\bethanol\b/.test(k)) && !/cetyl|cetearyl|stearyl|benzyl|polyvinyl|isopropyl/.test(k),
  },
  {
    id: 'wax',
    role: 'Coating wax',
    whatItIs: 'Carnauba wax and beeswax coat a tablet or form a soft base so pieces do not stick.',
    why: `These waxes are common coatings at typical use levels. ${SAFE}`,
    sourceIds: ['fda-gras', 'efsa-additives'],
    test: (k) => /\bwax\b|beeswax/.test(k),
  },
  {
    id: 'gum',
    role: 'Plant gum',
    whatItIs: 'Pectin, gum arabic, acacia, xanthan, guar, gellan, and alginate thicken a liquid or hold a chew together.',
    why: `These plant gums are ordinary thickeners at typical use levels. ${SAFE}`,
    sourceIds: ['fda-gras', 'fda-scogs', 'efsa-additives'],
    test: (k) => /pectin|\bgum\b|acacia|xanthan|guar|gellan|alginate/.test(k),
  },
  {
    id: 'starch',
    role: 'Plant filler',
    whatItIs: 'Corn starch, tapioca starch, potato starch, and rice ingredients fill a capsule or help a tablet hold together.',
    why: `These plant fillers are ordinary food ingredients. ${SAFE}`,
    sourceIds: ['fda-gras', 'fda-ingredient-types'],
    test: (k) => /starch|\brice\b|oat fiber|inulin/.test(k),
  },
  {
    id: 'mineral',
    role: 'Mineral flow agent',
    whatItIs: 'Calcium carbonate, calcium phosphate, sodium bicarbonate, and similar minerals fill a tablet, buffer acidity, or supply a mineral.',
    why: `These minerals are common at typical use levels. ${SAFE}`,
    sourceIds: ['fda-gras', 'efsa-additives'],
    test: (k) => /calcium|phosphate|carbonate|bicarbonate|sodium chloride|potassium hydroxide|sodium hydroxide|magnesium as|zinc as/.test(k),
  },
  {
    id: 'emulsifier',
    role: 'Emulsifier',
    whatItIs: 'Lecithin, from sunflower or soy, helps oil and water mix in a softgel or liquid.',
    why: `Lecithin is a common emulsifier at typical use levels. ${SAFE}`,
    sourceIds: ['fda-gras', 'efsa-additives'],
    test: (k) => /lecithin/.test(k),
  },
  {
    id: 'oil',
    role: 'Carrier oil',
    whatItIs: 'Olive oil, coconut oil, rice bran oil, peppermint oil, and mineral oil can carry a formula or soften a topical.',
    why: `On this label the oil is graded Clean. The form matters for some oils, and this label’s grade is Clean. The European Food Safety Authority reviews oils used in foods. Know Your Remedy grades this oil Clean.`,
    sourceIds: ['efsa-additives', 'fda-ingredient-types'],
    test: (k) => /\boil\b/.test(k),
  },
  {
    id: 'vitamin',
    role: 'Vitamin',
    whatItIs: 'This is a vitamin or a vitamin form, such as vitamin C, vitamin D3, a B vitamin, vitamin E, or mixed tocopherols used to protect oils.',
    why: `These vitamin forms are widely used at typical labeled amounts. ${SAFE}`,
    sourceIds: ['fda-gras', 'fda-ingredient-types'],
    test: (k) => /vitamin|cholecalciferol|pyridoxine|cyanocobalamin|methylcobalamin|niacin|riboflavin|folate|folic|biotin|pantothen|tocopherol|ascorbic/.test(k),
  },
  {
    id: 'natural-color',
    role: 'Natural color',
    whatItIs: 'Turmeric, beet root, carob, chlorophyll, beta carotene, and fruit or vegetable juice add color from a named plant source.',
    why: `A named plant color is different from an unnamed synthetic dye. ${SAFE}`,
    sourceIds: ['fda-color-qa', 'efsa-colours'],
    test: (k) => /color|colour|turmeric|beet|chlorophyll|carotene|carob|st john|vegetable juice|fruit and vegetable juice/.test(k),
  },
  {
    id: 'plant',
    role: 'Plant ingredient',
    whatItIs: 'This is a named plant extract, spice, or enzyme, such as ginger, rosemary, black pepper extract, aloe, or papain.',
    why: `A named plant ingredient at a typical use level does not raise the flags that move an ingredient off Clean. ${SAFE}`,
    sourceIds: ['fda-ingredient-types', 'efsa-additives'],
    test: (k) => /extract|bioperine|ginger|rosemary|papain|aloe|ferment media|leucine/.test(k),
  },
  {
    id: 'topical-base',
    role: 'Topical base',
    whatItIs: 'Cetyl alcohol, cetearyl alcohol, isopropyl myristate, polyvinyl alcohol, triacetin, triethyl citrate, shellac, and adhesives thicken, coat, or hold a topical or tablet finish.',
    why: `These are common bases and coatings. The European Medicines Agency reviews excipients of this kind. Know Your Remedy grades this ingredient Clean.`,
    sourceIds: ['ema-excipients', 'fda-gras'],
    test: (k) => /cetyl|cetearyl|isopropyl myristate|polyvinyl|triacetin|triethyl|shellac|adhesive|coating|carbomer/.test(k),
  },
];

export function lookupWave3Ingredient(name: string, level: RiskLevel): Wave3Entry | null {
  if (level !== 'cleared') return null;
  const key = keyOf(name);
  if (!key) return null;
  const family = FAMILIES.find((item) => item.test(key));
  if (!family) return null;
  return {
    id: family.id,
    role: family.role,
    whatItIs: `The label lists ${name}. ${family.whatItIs}`,
    why: family.why,
    risks: [],
    sourceIds: family.sourceIds,
  };
}
