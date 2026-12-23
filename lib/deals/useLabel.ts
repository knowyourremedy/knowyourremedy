const ACTIVE_LABELS: readonly [string, string][] = [
  ['evening primrose oil', "Women's health support"],
  ['saw palmetto', 'Prostate support'],
  ['fish oil', 'Heart health support'],
  ['omega 3', 'Heart health support'],
  ['vitamin d3', 'Bone & immune support'],
  ['vitamin d', 'Bone & immune support'],
  ['vitamin c', 'Immune support'],
  ['vitamin b12', 'Energy support'],
  ['b 12', 'Energy support'],
  ['b12', 'Energy support'],
  ['multivitamin', 'Daily nutrition'],
  ['glucosamine', 'Joint support'],
  ['ashwagandha', 'Stress support'],
  ['echinacea', 'Immune support'],
  ['elderberry', 'Immune support'],
  ['probiotic', 'Digestive support'],
  ['turmeric', 'Joint support'],
  ['curcumin', 'Joint support'],
  ['quercetin', 'Allergy & sinus support'],
  ['magnesium', 'Muscle & sleep support'],
  ['melatonin', 'Sleep support'],
  ['collagen', 'Skin & joint support'],
  ['co q10', 'Heart health support'],
  ['coq10', 'Heart health support'],
  ['psyllium', 'Digestive support'],
  ['cranberry', 'Urinary health support'],
  ['valerian', 'Traditionally used for sleep'],
  ['witch hazel', 'Traditional use: topical astringent (skin only)'],
  ['hamamelis', 'Traditional use: topical astringent (skin only)'],
  ['damiana', 'Traditional herbal use'],
  ['ginkgo', 'Memory support'],
  ['biotin', 'Hair, skin & nails support'],
  ['calcium', 'Bone support'],
  ['lutein', 'Eye support'],
  ['fiber', 'Digestive support'],
  ['zinc', 'Immune support'],
  ['iron', 'Energy & blood support'],
];

const CATEGORY_LABELS: Readonly<Record<string, string>> = {
  allergy: 'Allergy & sinus support',
  immune: 'Immune support',
  sleep: 'Sleep support',
  'pain and fever': 'Pain & fever relief',
  digestive: 'Digestive support',
  'cold and flu': 'Cold & flu relief',
  'first aid': 'First aid',
  'eye and ear': 'Eye & ear care',
  prenatal: 'Prenatal support',
};

function plain(value: string): string {
  return value.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Allergies and Allergy share one shelf. Immune Support and Immune do too. */
export function categoryKey(value: string): string {
  let text = plain(value).replace(/ support$/, '');
  if (text.endsWith('ies')) text = `${text.slice(0, -3)}y`;
  else if (text.endsWith('s') && !text.endsWith('ss')) text = text.slice(0, -1);
  return text;
}

function phraseHit(text: string, phrase: string): boolean {
  const hay = ` ${text} `;
  return hay.includes(` ${phrase} `) || hay.includes(` ${phrase}s `);
}

function activeLabel(name: string): string | null {
  const text = plain(name);
  if (!text) return null;
  const ordered = [...ACTIVE_LABELS].sort((a, b) => b[0].length - a[0].length);
  for (const [phrase, label] of ordered) {
    if (phraseHit(text, phrase)) return label;
  }
  return null;
}

const BLANK_HERBS = ['rue', 'wild geranium'] as const;

function namesBlankHerb(text: string): boolean {
  const hay = plain(text);
  return BLANK_HERBS.some((phrase) => phraseHit(hay, phrase));
}

/** Use label for a Deal$ card. Null means the card shows no line under the name. */
export function dealUseLabel(category: string, actives: readonly string[], productName = ''): string | null {
  const fromCategory = CATEGORY_LABELS[categoryKey(category)];
  if (fromCategory) return fromCategory;
  if (namesBlankHerb(productName) || actives.some((active) => namesBlankHerb(active))) return null;
  for (const active of actives) {
    const label = activeLabel(active);
    if (label) return label;
  }
  return activeLabel(productName);
}
