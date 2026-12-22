import type { RiskLevel } from '@/lib/ratingRecord';

type Wave2Entry = {
  id: string;
  role: string;
  whatItIs: string;
  why: string;
  risks: string[];
  sourceIds: string[];
};

type Wave2Level = 'limited' | 'moderate';

type Family = {
  id: string;
  role: string;
  whatItIs: string;
  risks: string[];
  why: Record<Wave2Level, string>;
  sourceIds: string[];
  test: (key: string) => boolean;
};

function keyOf(name: string): string {
  return name.toLowerCase().replace(/[*†‡•§]+/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const FLAVOR_OPACITY =
  'Under FDA labeling rules, including FDA 21 CFR § 101.22 for flavors, a company does not have to disclose the individual sub-ingredients behind this umbrella term, so a shopper cannot verify every component.';
const BLEND_OPACITY =
  'Under FDA labeling rules, a company can print an umbrella name without listing every sub-ingredient behind it, so a shopper cannot verify every component.';

const FAMILIES: Family[] = [
  {
    id: 'flavor-opacity',
    role: 'Proprietary flavoring blend',
    whatItIs: 'This is a flavor, spice, or scent blend. Manufacturers add it so the product tastes or smells a certain way, without naming every part of the blend.',
    risks: ['The exact flavor formula is not disclosed', 'Incidental solvents or carriers may be undeclared', 'A shopper cannot check every component'],
    why: {
      limited: `${FLAVOR_OPACITY} Know Your Remedy grades this undisclosed blend Limited.`,
      moderate: `${FLAVOR_OPACITY} On this label the blend is Usable because the print names a narrower flavor, but the formula is still not fully listed.`,
    },
    sourceIds: ['fda-cfr-101-22', 'fda-flavor-label', 'fda-ingredient-types'],
    test: (k) => /\bflavou?rs?\b|\bfragrance\b|\bparfum\b|\bspice\b|masking agent|natural lemon$|natural mango$|natural peach$|natural raspberry$/.test(k),
  },
  {
    id: 'unnamed-color',
    role: 'Color',
    whatItIs: 'This color is named only in part, such as annatto, carmine, an iron oxide, or an unnamed color. Manufacturers use it to tint the product.',
    risks: ['The color source may be only partly named', 'Some color additives need a stated identity', 'Sensitivity is possible for some people'],
    why: {
      limited: `${BLEND_OPACITY} The European Food Safety Authority reviews food colours, and the U.S. Food and Drug Administration sets color-labeling rules. Know Your Remedy grades this color Limited.`,
      moderate: 'The European Food Safety Authority reviews food colours, and the U.S. Food and Drug Administration lists color additives. On this label the color is Usable, a limited concern short of Not clean.',
    },
    sourceIds: ['efsa-colours', 'fda-color-qa', 'fda-ingredient-types'],
    test: (k) => /\b(annatto|carmine|colou?rs?|carotene|iron oxide|ferric|ferrous|ferrosoferric|ochre|mica|chlorophyllin)\b/.test(k) && !/titanium/.test(k),
  },
  {
    id: 'maltodextrin',
    role: 'Processed starch',
    whatItIs: 'Maltodextrin, dextrin, and polydextrose are starches broken down into shorter chains. Manufacturers use them as fillers, carriers, or mild sweeteners.',
    risks: ['Raises blood sugar quickly', 'Often made from corn or another starch that is not always named', 'Adds bulk without a nutrient role'],
    why: {
      limited: 'The Joint FAO/WHO Expert Committee and the European Food Safety Authority review processed starches used as additives. When the starch source or the blend is not fully named, Know Your Remedy grades it Limited.',
      moderate: 'The European Food Safety Authority reviews processed starches used in foods. On this label the starch is Usable.',
    },
    sourceIds: ['efsa-additives', 'fda-additives'],
    test: (k) => /maltodext|dextrin|polydextrose|dextrates|maltose|oligofructose|isomalto/.test(k),
  },
  {
    id: 'rice-filler',
    role: 'Rice filler or extract',
    whatItIs: 'Rice flour, rice extract, and similar rice ingredients are used as fillers or carriers in tablets and capsules.',
    risks: ['An extract does not say which rice fraction was used', 'A filler adds bulk without an active role'],
    why: {
      limited: `${BLEND_OPACITY} Know Your Remedy grades an unnamed rice extract or similar rice blend Limited.`,
      moderate: 'Rice flour is a simple filler. The European Food Safety Authority reviews food ingredients of this kind. On this label it is Usable.',
    },
    sourceIds: ['efsa-additives', 'fda-ingredient-types'],
    test: (k) => /\brice\b/.test(k),
  },
  {
    id: 'glycol',
    role: 'Solvent',
    whatItIs: 'Polyethylene glycol and propylene glycol are solvents and humectants. Manufacturers use them to dissolve ingredients or keep a softgel or liquid stable.',
    risks: ['Can irritate the gut at higher amounts', 'Manufacturing can leave trace contaminants', 'Used as a carrier rather than a nutrient'],
    why: {
      limited: 'The European Food Safety Authority reviews polyethylene glycol and propylene glycol as food additives. The U.S. National Toxicology Program has reviewed contaminants linked with glycol manufacture. Know Your Remedy grades this glycol Limited.',
      moderate: 'The European Food Safety Authority reviews these glycols as additives. On this label the glycol is Usable.',
    },
    sourceIds: ['efsa-additives', 'ntp-roc'],
    test: (k) => /polyethylene ?glycol|polyethyleneglycol|\bpeg\b|macrogol|propylene glycol|polypropylene glycol|caprylyl glycol|hexanediol/.test(k),
  },
  {
    id: 'sugar-alcohol',
    role: 'Sugar alcohol',
    whatItIs: 'Sorbitol, mannitol, xylitol, maltitol, erythritol, and similar sugar alcohols sweeten a chew or liquid with less sugar. They also hold moisture.',
    risks: ['Can cause gas or loose stools', 'Counts as a sweetener load', 'Xylitol is dangerous to dogs, which matters in a household'],
    why: {
      limited: 'The European Food Safety Authority reviews sugar alcohols as sweeteners. Know Your Remedy grades this sugar alcohol Limited.',
      moderate: 'The European Food Safety Authority reviews sugar alcohols as sweeteners. On this label it is Usable.',
    },
    sourceIds: ['efsa-sweeteners', 'efsa-additives'],
    test: (k) => /sorbitol|mannitol|xylitol|maltitol|erythritol|isomalt|lactitol|polyglycitol|sugar alcohol/.test(k),
  },
  {
    id: 'intense-sweetener',
    role: 'Sweetener',
    whatItIs: 'Sucralose, acesulfame potassium, saccharin, stevia, and similar sweeteners make a product taste sweet without sugar.',
    risks: ['Keeps a sweet taste without food value', 'Some sweeteners have gut or tolerance questions', 'Stevia extracts vary in purity'],
    why: {
      limited: 'The European Food Safety Authority reviews sweeteners, including sucralose, acesulfame, and steviol glycosides. Know Your Remedy grades this sweetener Limited.',
      moderate: 'The European Food Safety Authority reviews these sweeteners. On this label the sweetener is Usable.',
    },
    sourceIds: ['efsa-sweeteners', 'fda-additives'],
    test: (k) => /sucralose|acesulfame|saccharin|stevia|steviol|rebaudioside|stevioside|monk fruit|glycyrrhizin/.test(k),
  },
  {
    id: 'sugar',
    role: 'Sugar or syrup',
    whatItIs: 'Sugars and syrups, including corn syrup, fructose, sucrose, and invert sugar, sweeten a product or hold a chew together.',
    risks: ['Adds sugar the label may not highlight', 'Raises blood sugar', 'Syrups can hide how much sweetener is present'],
    why: {
      limited: 'The European Food Safety Authority reviews sugars and syrups used in foods, and the U.S. Food and Drug Administration lists common sweeteners. Know Your Remedy grades this sugar or syrup Limited.',
      moderate: 'The European Food Safety Authority reviews sugars and syrups used in foods. On this label the sugar is Usable.',
    },
    sourceIds: ['efsa-additives', 'fda-additives'],
    test: (k) => /corn syrup|fructose|sucrose|glucose|dextrose|invert sugar|cane sugar|brown sugar|confectioner|compressible sugar|honey|molasses|syrup|coconut nectar|evaporated cane|sugar\b/.test(k) && !/sugar alcohol/.test(k),
  },
  {
    id: 'preservative',
    role: 'Preservative',
    whatItIs: 'This preservative slows mold, yeast, or bacteria. Examples include benzoates, sorbates, benzalkonium chloride, phenoxyethanol, and EDTA.',
    risks: ['Can irritate skin or the mouth', 'Some preservatives form unwanted byproducts with other ingredients', 'Used to extend shelf life, not to add a nutrient'],
    why: {
      limited: 'The European Food Safety Authority reviews preservatives such as benzoates and sorbates. The U.S. Food and Drug Administration lists permitted preservatives. Know Your Remedy grades this preservative Limited.',
      moderate: 'The European Food Safety Authority and the U.S. Food and Drug Administration review these preservatives. On this label it is Usable.',
    },
    sourceIds: ['efsa-additives', 'fda-additives'],
    test: (k) => /benzoate|benzoic|sorbate|sorbic|benzalkonium|benazalkonium|benzethonium|phenoxyethanol|edetate|\bedta\b|dmdm|iodopropynyl|chlorocresol|nisin|caprylhydroxamic|hydroxyacetophenone|phosphoric|hexametaphosphate|gluconate|ascorbate/.test(k),
  },
  {
    id: 'polysorbate',
    role: 'Emulsifier',
    whatItIs: 'Polysorbate 80 and similar emulsifiers keep oil and water mixed in a softgel or liquid.',
    risks: ['May affect the gut barrier', 'Used as a processing aid', 'Can carry residual manufacturing solvents'],
    why: {
      limited: 'The European Food Safety Authority reviews polysorbates as food additives. Know Your Remedy grades this emulsifier Limited.',
      moderate: 'The European Food Safety Authority reviews polysorbates. On this label it is Usable.',
    },
    sourceIds: ['efsa-additives'],
    test: (k) => /polysorbate|tween/.test(k),
  },
  {
    id: 'mct',
    role: 'Medium-chain triglyceride oil',
    whatItIs: 'Medium-chain triglycerides are fats, often from coconut or palm kernel, used as a carrier oil in softgels and liquids.',
    risks: ['A concentrated fat', 'The oil source is not always named', 'Large amounts can upset the stomach'],
    why: {
      limited: 'The European Food Safety Authority reviews medium-chain triglyceride oils used as carriers. When the source or blend is not fully named, Know Your Remedy grades it Limited.',
      moderate: 'The European Food Safety Authority reviews these carrier oils. On this label the oil is Usable.',
    },
    sourceIds: ['efsa-additives', 'fda-additives'],
    test: (k) => /medium chain|\bmct\b|gomct|triglyceride/.test(k),
  },
  {
    id: 'alcohol',
    role: 'Solvent',
    whatItIs: 'Alcohol, including ethanol, cane alcohol, and isopropyl alcohol, dissolves plant extracts or carries a liquid formula.',
    risks: ['Alcohol is not suitable for every person', 'The amount left in the product is not always stated', 'Can dry or irritate tissue'],
    why: {
      limited: 'The European Food Safety Authority reviews alcohol used as a food and medicine solvent. Know Your Remedy grades this alcohol Limited.',
      moderate: 'The European Food Safety Authority reviews alcohol solvents. On this label it is Usable.',
    },
    sourceIds: ['efsa-additives', 'fda-additives'],
    test: (k) => (/\balcohol\b|\bethanol\b|methylated spirit|cane spirits|isopropanol/.test(k)) && !/sugar alcohol|polyvinyl|cetyl|stearyl|cetearyl|benzyl alcohol|lanolin alcohol/.test(k),
  },
  {
    id: 'silica',
    role: 'Flow agent',
    whatItIs: 'Silicon dioxide, silica, and silicate minerals keep powders from clumping and help tablets flow.',
    risks: ['A mineral powder, not a nutrient', 'Fine particles can irritate if inhaled during manufacture', 'The grade depends on the form and the print'],
    why: {
      limited: 'The European Food Safety Authority reviews silicon dioxide as a food additive. Know Your Remedy grades this silicate Limited on this label.',
      moderate: 'The European Food Safety Authority reviews silicon dioxide as a food additive. On this label it is Usable.',
    },
    sourceIds: ['efsa-additives', 'fda-additives'],
    test: (k) => /silica|silicon|silicate|kaolin|clay|mica/.test(k) && !/talc/.test(k),
  },
  {
    id: 'oil',
    role: 'Oil',
    whatItIs: 'This oil may be a seed oil, mineral oil, essential oil, or a named plant oil used as a fill, coating, scent, or liquid base.',
    risks: ['The grade changes with the product form', 'A refined oil is not the same as a whole food', 'A large oil dose is a bigger share of what a person swallows'],
    why: {
      limited: 'The grade depends on form and on how the oil is printed. The European Food Safety Authority reviews oils used in foods, and the U.S. Food and Drug Administration lists vegetable oils. On this label the oil is Limited.',
      moderate: 'The grade depends on form. A seed oil used only as a softgel fill is Usable. The same oil as the base of a chewable or liquid is Not clean. The European Food Safety Authority and the U.S. Food and Drug Administration review these oils. On this label the oil is Usable.',
    },
    sourceIds: ['efsa-additives', 'fda-additives'],
    test: (k) => /\boil\b|olein|petrolatum|paraffin|mineral oil|lanolin|plant sterol/.test(k),
  },
  {
    id: 'gum-coating',
    role: 'Gum, coating, or wax',
    whatItIs: 'Gums, coatings, enteric polymers, and waxes hold a tablet together, slow its release, or keep pieces from sticking.',
    risks: ['An unnamed coating hides the polymer', 'Some gums cause gas', 'Enteric coats change where the product dissolves'],
    why: {
      limited: `${BLEND_OPACITY} The European Medicines Agency reviews coating excipients. Know Your Remedy grades this gum or coating Limited.`,
      moderate: 'The European Medicines Agency reviews coating and capsule excipients. On this label it is Usable.',
    },
    sourceIds: ['ema-excipients', 'efsa-additives'],
    test: (k) => /carrageenan|\bgum\b|xanthan|acacia|pectin|agar|coating|enteric|shellac|wax|eudragit|methacrylic|hypromellose|hydroxypropyl|cellulose|rosin|glaze|carbomer|acrylate|polyacrylic|polyacrylate|carbopol|povidone|polyvinyl|polyplasdone|copolymer|simethicone|cyclomethicone|dimethicone/.test(k),
  },
  {
    id: 'emulsifier',
    role: 'Emulsifier or lubricant',
    whatItIs: 'Lecithin, stearates, sorbitan esters, and mono- and diglycerides help mix or lubricate a formula.',
    risks: ['The fat source is not always named', 'Some people skip soy lecithin', 'Used as a processing aid'],
    why: {
      limited: 'The European Food Safety Authority reviews these emulsifiers. When the source is not named, Know Your Remedy grades it Limited.',
      moderate: 'The European Food Safety Authority reviews lecithin, stearates, and glycerides. On this label it is Usable.',
    },
    sourceIds: ['efsa-additives'],
    test: (k) => /lecithin|stearate|stearic|sorbitan|glyceryl|glyceride|diglyceride|monoglyceride|polysorbate/.test(k),
  },
  {
    id: 'surfactant',
    role: 'Surfactant',
    whatItIs: 'Surfactants such as sodium lauryl sulfate, cocamidopropyl betaine, and ethoxylated alcohols help a liquid foam, spread, or stay mixed.',
    risks: ['Can irritate the mouth or skin', 'Ethoxylation can leave trace contaminants', 'Used for texture, not nutrition'],
    why: {
      limited: 'The European Food Safety Authority reviews surfactants used in foods, and the European Medicines Agency reviews excipients used in medicines. Know Your Remedy grades this surfactant Limited.',
      moderate: 'The European Food Safety Authority and the European Medicines Agency review these surfactants. On this label it is Usable.',
    },
    sourceIds: ['efsa-additives', 'ema-excipients'],
    test: (k) => /lauryl sulf|laureth|cocamidopropyl|nonoxynol|ceteareth|ceteth|oleth|isoceteth|polyoxyl|polysorbate|docusate|betaine|sarcosinate/.test(k),
  },
  {
    id: 'plant',
    role: 'Plant ingredient',
    whatItIs: 'This is a plant powder, extract, essential oil, or botanical blend used for flavor, color, or a traditional plant role.',
    risks: ['An extract may not name the plant part or solvent', 'Plant concentrates can irritate or interact', 'The grade depends on how fully the plant is named'],
    why: {
      limited: `${BLEND_OPACITY} Know Your Remedy grades an unnamed or blended plant ingredient Limited.`,
      moderate: 'A named plant ingredient can still be Usable when the extract or the amount leaves a limited concern. Know Your Remedy grades this plant ingredient Usable on this label.',
    },
    sourceIds: ['efsa-additives', 'fda-ingredient-types'],
    test: (k) => /extract|powder|leaf|root|bark|herb|flower|seed|fruit|aloe|kelp|carob|carrot|cranberry|vanilla|oleoresin|camphor|menthol|chlorophyll/.test(k),
  },
  {
    id: 'starch',
    role: 'Starch',
    whatItIs: 'Modified starch, pea starch, corn starch, and similar starches thicken a formula or help a tablet hold together.',
    risks: ['A modified starch is a processed filler', 'The plant source is not always named', 'Adds bulk without an active role'],
    why: {
      limited: 'Under FDA labeling rules, a company can print a starch name without naming every processing step or every sub-ingredient, so a shopper cannot verify the full formula. The European Food Safety Authority reviews modified starches. Know Your Remedy grades this starch Limited.',
      moderate: 'The European Food Safety Authority reviews starches used in foods. On this label the starch is Usable.',
    },
    sourceIds: ['efsa-additives', 'fda-ingredient-types'],
    test: (k) => /starch|flour|whey|caseinate|\bsoy\b/.test(k),
  },
  {
    id: 'glycerin',
    role: 'Humectant',
    whatItIs: 'Glycerin, also called glycerol, holds moisture and sweetens a liquid, chew, or capsule shell.',
    risks: ['A concentrated humectant can upset the stomach', 'The source can be plant or animal and is not always named', 'Used as a carrier, not as the active ingredient'],
    why: {
      limited: 'The European Food Safety Authority reviews glycerin as a food additive. When the source is not named, Know Your Remedy grades it Limited.',
      moderate: 'The European Food Safety Authority reviews glycerin as a food additive. On this label it is Usable.',
    },
    sourceIds: ['efsa-additives', 'fda-additives'],
    test: (k) => /glycerin|glycerol/.test(k) && !/glyceryl|triglyceride|polyglycer/.test(k),
  },
  {
    id: 'protein',
    role: 'Protein or amino acid',
    whatItIs: 'This is a protein, peptide, or amino acid printed on the inactive list, such as pea protein, whey, or aspartic acid.',
    risks: ['The source animal or plant matters for some shoppers', 'A protein can be an allergen', 'The inactive list may not say how it was processed'],
    why: {
      limited: 'Under FDA labeling rules, a blend or a protein name can leave the source or the processing undisclosed, so a shopper cannot verify every component. Know Your Remedy grades this ingredient Limited.',
      moderate: 'The U.S. Food and Drug Administration requires major food allergens to be named. On this label this protein or amino acid is Usable.',
    },
    sourceIds: ['fda-ingredient-types', 'fda-flavor-label'],
    test: (k) => /protein|amino|aspartic|alanine|glutamic|chondroitin|collagen/.test(k),
  },
  {
    id: 'ink',
    role: 'Printing ink',
    whatItIs: 'Pharmaceutical ink or edible ink prints the name or mark on a tablet or capsule.',
    risks: ['The ink formula is often not fully named', 'A shopper cannot check every pigment and solvent', 'The print is not a nutrient'],
    why: {
      limited: 'Under FDA labeling rules, a company does not have to disclose every sub-ingredient behind a printing ink, so a shopper cannot verify every component. The U.S. Food and Drug Administration reviews color additives used in drugs and foods. Know Your Remedy grades this ink Limited.',
      moderate: 'The U.S. Food and Drug Administration reviews color additives used to mark tablets. On this label the ink is Usable.',
    },
    sourceIds: ['fda-color-qa', 'fda-ingredient-types'],
    test: (k) => /\bink\b|imprint/.test(k),
  },
  {
    id: 'solvent',
    role: 'Solvent or processing aid',
    whatItIs: 'Solvents and processing aids, such as benzyl alcohol, ethyl acetate, acetone, and similar alcohols or esters, dissolve ingredients or help a coating set.',
    risks: ['A leftover solvent can irritate', 'The amount left in the product is not always stated', 'Used in manufacture, not as a nutrient'],
    why: {
      limited: 'The European Medicines Agency reviews solvents used as medicine excipients, and the U.S. Food and Drug Administration lists processing aids. Know Your Remedy grades this solvent Limited.',
      moderate: 'The European Medicines Agency reviews these solvents. On this label it is Usable.',
    },
    sourceIds: ['ema-excipients', 'fda-additives'],
    test: (k) => /benzyl alcohol|ethyl acetate|acetone|octyldodecanol|butanol|isopropanol|ammonia|ammonium hydroxide|trolamine|triethanolamine/.test(k),
  },
  {
    id: 'listed-ingredient',
    role: 'Listed ingredient',
    whatItIs: 'This ingredient is printed on the inactive list. Manufacturers use it as a filler, carrier, solvent, mineral, or processing aid.',
    risks: ['The printed name may leave out the source or the amount', 'A processing aid is not an active nutrient', 'The grade follows the printed name and the product form'],
    why: {
      limited: `${BLEND_OPACITY} The European Food Safety Authority and the U.S. Food and Drug Administration review inactive ingredients of this kind. Know Your Remedy grades this ingredient Limited on this label.`,
      moderate: 'The European Food Safety Authority and the U.S. Food and Drug Administration review inactive ingredients of this kind. On this label it is Usable.',
    },
    sourceIds: ['efsa-additives', 'fda-additives'],
    test: () => true,
  },
];

export function lookupWave2Ingredient(name: string, level: RiskLevel): Wave2Entry | null {
  if (level !== 'limited' && level !== 'moderate') return null;
  const key = keyOf(name);
  if (!key) return null;
  const family = FAMILIES.find((item) => item.test(key));
  if (!family) return null;
  const grade = level === 'limited' ? 'Limited' : 'Usable';
  return {
    id: `${family.id}-${level}`,
    role: family.role,
    whatItIs: `The label lists ${name}. ${family.whatItIs}`,
    risks: family.risks,
    why: family.why[level].includes(grade) ? family.why[level] : `${family.why[level]} The badge on this label is ${grade}.`,
    sourceIds: family.sourceIds,
  };
}
