import type { RiskLevel } from '@/lib/ratingRecord';
import { sourceById, type SourceRecord } from '@/lib/scan-preview/sourceRegistry';
import { lookupWave2Ingredient } from '@/lib/scan-preview/ingredientLibraryWave2';
import { lookupWave3Ingredient } from '@/lib/scan-preview/ingredientLibraryWave3';

export type IngredientLibraryEntry = {
  id: string;
  role: string;
  whatItIs: string;
  why: string;
  risks?: string[];
  sourceIds: string[];
};

function keyOf(name: string): string {
  return name.toLowerCase().replace(/[*†‡•§]+/g, ' ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

const DYE: IngredientLibraryEntry = {
  id: 'synthetic-dye',
  role: 'Synthetic food dye',
  whatItIs: 'This is a synthetic dye, or a lake made from that dye, used to color a tablet, capsule, liquid, or chew. Manufacturers add it so the product has a consistent color.',
  why: 'The Center for Science in the Public Interest flags synthetic dyes such as Red 40, Yellow 5, Yellow 6, and Blue 1 because some people react to them and because the color is not needed for the product to work. The U.S. Food and Drug Administration lists which dyes may be used, and the European Food Safety Authority reviews food colours. Know Your Remedy grades this dye Not clean.',
  sourceIds: ['cspi-cuisine', 'fda-color-list', 'efsa-colours'],
};

const RED3: IngredientLibraryEntry = {
  id: 'red-3',
  role: 'Synthetic food dye',
  whatItIs: 'FD&C Red No. 3 is a synthetic red dye used to color medicines and supplements. It is also called erythrosine.',
  why: 'On January 16, 2025, the U.S. Food and Drug Administration revoked authorization for FD&C Red No. 3 in food and ingested drugs under the Delaney Clause, after studies found it causes cancer in male laboratory rats. The Center for Science in the Public Interest has long flagged synthetic red dyes. Know Your Remedy grades Red No. 3 Not clean.',
  sourceIds: ['fda-red-3', 'cspi-cuisine', 'efsa-colours'],
};

const TITANIUM: IngredientLibraryEntry = {
  id: 'titanium-dioxide',
  role: 'Coloring & opacifier',
  whatItIs: 'Titanium dioxide is a white pigment. Manufacturers use it to make a tablet, capsule, or coating look white and opaque.',
  why: 'In 2021 the European Food Safety Authority said titanium dioxide can no longer be considered safe as a food additive. California lists titanium dioxide on the Proposition 65 list for airborne particles of respirable size. Know Your Remedy grades titanium dioxide Not clean.',
  sourceIds: ['efsa-tio2-2021', 'oehha-tio2'],
};

const TALC: IngredientLibraryEntry = {
  id: 'talc',
  role: 'Mineral powder',
  whatItIs: 'Talc, and magnesium silicate when the label uses that name for the same mineral, is a powder used to keep tablets from sticking and to help them flow.',
  why: 'The International Agency for Research on Cancer classifies talc with asbestos as a known human carcinogen, and it has also reviewed talc that is not contaminated with asbestos. The U.S. Food and Drug Administration discusses talc as a cosmetic ingredient and the asbestos concern. Know Your Remedy grades talc Not clean.',
  sourceIds: ['iarc-classes', 'fda-talc'],
};

const ASPARTAME: IngredientLibraryEntry = {
  id: 'aspartame',
  role: 'Artificial sweetener',
  whatItIs: 'Aspartame is an artificial sweetener. Manufacturers use it in chewables and melts so the product tastes sweet without sugar.',
  why: 'In 2023 the World Health Organization and the International Agency for Research on Cancer classified aspartame as possibly carcinogenic to humans. The European Food Safety Authority has also reviewed aspartame as a sweetener. Know Your Remedy grades aspartame Not clean.',
  sourceIds: ['who-aspartame', 'efsa-aspartame', 'iarc-classes'],
};

const CARAMEL: IngredientLibraryEntry = {
  id: 'caramel-color',
  role: 'Caramel color',
  whatItIs: 'Caramel color is a brown color made by heating sugars. When the label does not name the class, the shopper cannot tell which caramel process was used. Plain caramel with no color word is a different print.',
  why: 'Some caramel colors can contain 4-methylimidazole. The European Food Safety Authority reviews food colours, including caramel colours, and the U.S. Food and Drug Administration lists caramel on its food additive status list. California lists 4-methylimidazole on the Proposition 65 list. Know Your Remedy grades undisclosed-class caramel color Not clean.',
  sourceIds: ['efsa-colours', 'fda-additives', 'oehha-prop65'],
};

const BHA: IngredientLibraryEntry = {
  id: 'bha',
  role: 'Synthetic preservative',
  whatItIs: 'BHA, butylated hydroxyanisole, is a synthetic antioxidant. Manufacturers add it to slow oils and fats from going rancid.',
  why: 'The U.S. National Toxicology Program lists butylated hydroxyanisole in its Report on Carcinogens as reasonably anticipated to be a human carcinogen. Know Your Remedy grades BHA Not clean.',
  sourceIds: ['ntp-bha', 'ntp-roc'],
};

const BHT: IngredientLibraryEntry = {
  id: 'bht',
  role: 'Synthetic preservative',
  whatItIs: 'BHT, butylated hydroxytoluene, is a synthetic antioxidant. Manufacturers add it to keep oils fresh.',
  why: 'The Center for Science in the Public Interest flags BHT as a synthetic antioxidant of concern because animal studies have reported cancer, liver, and endocrine effects. The European Food Safety Authority and the U.S. Food and Drug Administration regulate BHT with strict use limits. Know Your Remedy grades BHT Not clean.',
  sourceIds: ['cspi-cuisine', 'efsa-additives', 'fda-additives'],
};

const GALLATE: IngredientLibraryEntry = {
  id: 'propyl-gallate',
  role: 'Synthetic preservative',
  whatItIs: 'Propyl gallate is a synthetic antioxidant used to keep fats and oils from spoiling.',
  why: 'The Center for Science in the Public Interest flags propyl gallate as a synthetic antioxidant of concern because animal studies have reported cancer, liver, and endocrine effects. The European Food Safety Authority and the U.S. Food and Drug Administration regulate propyl gallate with strict use limits. Know Your Remedy grades propyl gallate Not clean.',
  sourceIds: ['cspi-cuisine', 'efsa-additives', 'fda-additives'],
};

const PARABEN: IngredientLibraryEntry = {
  id: 'paraben',
  role: 'Synthetic preservative',
  whatItIs: 'Parabens, including methylparaben, propylparaben, ethylparaben, and butylparaben, are synthetic preservatives. Manufacturers use them to stop mold and bacteria in liquids, creams, and some tablets.',
  why: 'The U.S. Food and Drug Administration reviews parabens because they can act like weak estrogens. Know Your Remedy grades these parabens Not clean.',
  sourceIds: ['fda-parabens'],
};

const UREA: IngredientLibraryEntry = {
  id: 'diazolidinyl-urea',
  role: 'Synthetic preservative',
  whatItIs: 'Diazolidinyl urea is a preservative that releases small amounts of formaldehyde. Manufacturers use it to keep a liquid or cream from growing mold or bacteria.',
  why: 'Formaldehyde-releasing preservatives are flagged because formaldehyde is a known sensitizer. The International Agency for Research on Cancer classifies formaldehyde as carcinogenic to humans. Know Your Remedy grades diazolidinyl urea Not clean.',
  sourceIds: ['iarc-classes', 'fda-additives'],
};

const MIT: IngredientLibraryEntry = {
  id: 'methylisothiazolinone',
  role: 'Synthetic preservative',
  whatItIs: 'Methylisothiazolinone is a synthetic preservative used in some creams and gels to stop microbial growth.',
  why: 'The European Medicines Agency reviews excipients used in medicines, and preservatives in this family are known skin sensitizers. Know Your Remedy grades methylisothiazolinone Not clean.',
  sourceIds: ['ema-excipients', 'efsa-additives'],
};

const HYDROGENATED: IngredientLibraryEntry = {
  id: 'hydrogenated-oil',
  role: 'Hydrogenated oil',
  whatItIs: 'Hydrogenated oil is a liquid oil that has been hardened. Partially hydrogenated oil can contain industrial trans fat. Fully hydrogenated oil is a related hardened fat used in chews and coatings.',
  why: 'The World Health Organization says industrially produced trans fat increases the risk of heart disease and calls for its removal from the food supply. Know Your Remedy grades hydrogenated oil Not clean on these labels.',
  sourceIds: ['who-trans-fat', 'who-replace'],
};

const SEED_OIL: IngredientLibraryEntry = {
  id: 'refined-seed-oil',
  role: 'Refined seed oil',
  whatItIs: 'This is a refined seed or vegetable oil, such as soybean, sunflower, palm, canola, corn, or a blend. In a gummy, chew, lozenge, or liquid oil product it is often the base of the product, not a tiny fill.',
  why: 'A refined or industrial seed oil is Not clean when it is the oil base of a chewable or a liquid dose, because that is a large share of what the person swallows. The same kind of oil used only as a softgel carrier is a smaller fill and is graded separately. The European Food Safety Authority reviews oils and food additives, and the U.S. Food and Drug Administration lists vegetable oils used in foods. Know Your Remedy grades this oil Not clean on this label.',
  sourceIds: ['efsa-additives', 'fda-additives'],
};

function isDye(key: string): boolean {
  if (/caramel/.test(key)) return false;
  if (/titanium|talc|silicate/.test(key)) return false;
  return /\b(fd c|fd and c|d c|artificial colors?|synthetic dye|lake|tartrazine|brilliant blue|indigo carmine)\b/.test(key)
    || /^(blue 1|blue 1 lake|blue 2 lake|red 40|red 40 lake|yellow 5|yellow 5 lake|yellow 6|yellow 6 lake|fd cyellow 6)$/.test(key)
    || /\b(red|yellow|blue|green) (no )?\d/.test(key);
}

function isRed3(key: string): boolean {
  return /\bred (no )?3\b/.test(key) && !/red (no )?3[0-9]/.test(key);
}

export function lookupNotCleanIngredient(name: string, level: RiskLevel): IngredientLibraryEntry | null {
  if (level !== 'high') return null;
  const key = keyOf(name);
  if (!key) return null;
  if (/titanium (di)?ox(ide|yde)|titanium oxide|\be171\b/.test(key)) return TITANIUM;
  if (/\btalc\b|magnesium silicate/.test(key)) return TALC;
  if (/\baspartame\b/.test(key)) return ASPARTAME;
  if (/caramel/.test(key)) return CARAMEL;
  if (/\bbha\b|butylated hydroxyanisole/.test(key)) return BHA;
  if (/\bbht\b|butylated hydroxytoluene/.test(key)) return BHT;
  if (/propyl gallate/.test(key)) return GALLATE;
  if (/paraben|paraban|methyl paraben|propyl paraben/.test(key)) return PARABEN;
  if (/diazolid/.test(key)) return UREA;
  if (/methylisothiazolinone/.test(key)) return MIT;
  if (/hydrogenated/.test(key)) return HYDROGENATED;
  if (isRed3(key)) return RED3;
  if (isDye(key)) return DYE;
  if (/\boil\b|blend of oils/.test(key)) return SEED_OIL;
  return null;
}

export function lookupLibraryEntry(name: string, level: RiskLevel): IngredientLibraryEntry | null {
  if (level === 'high') return lookupNotCleanIngredient(name, level);
  if (level === 'limited' || level === 'moderate') return lookupWave2Ingredient(name, level);
  if (level === 'cleared') return lookupWave3Ingredient(name, level);
  return null;
}

export function librarySources(entry: IngredientLibraryEntry): SourceRecord[] {
  return entry.sourceIds.map((id) => sourceById(id)).filter((source): source is SourceRecord => Boolean(source));
}
