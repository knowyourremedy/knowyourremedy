import { normalizeOutOfScopeCategory } from '@/lib/scan/outOfScope';

/**
 * Shared label-reader prompt and JSON parse.
 * Live /api/read-label and the master comparison route both use this text.
 */

const SCOPE_RULES =
  'Set outOfScope true only when the photos clearly show a product outside Know Your Remedy launch scope. Never set outOfScope true for a blurry, dark, cropped, or unreadable photo. In scope, outOfScope false: only US OTC remedies that match Pain & Fever, Cold & Flu, Allergies, Digestive, Sleep, Immune Support, Eye & Ear, or First Aid topicals (hydrocortisone cream, antibiotic ointment, antifungal cream, anti-itch, burn or wound care, pain-relief rubs and gels), plus Vitamins, minerals, Prenatal, and Herbal supplements. Out of scope is true even when the package has a Supplement Facts or Drug Facts panel. Protein powders (whey, casein, plant protein, collagen protein powder), mass gainers, meal-replacement shakes, protein shakes and bars, pre-workouts, energy drinks and shots, and electrolyte or hydration mixes use sports_nutrition. Any Nutrition Facts food, snack, drink, or baby formula uses food_or_beverage. Toothpaste including fluoride toothpaste, toothbrushes, floss, and mouthwash use toothpaste_or_oral_care. Sunscreen, SPF lip balm, antiperspirant, deodorant, anti-dandruff shampoo, acne washes and cleansers, hand sanitizer, soaps, shampoos, cosmetics, and everyday lotions use personal_care_or_cosmetic. Household, cleaning, hardware, and other general merchandise use household. Prescription-only Rx medicines use prescription. Pet or veterinary products use pet. Anything else that is clearly outside those in-scope remedies uses other. When outOfScope is false, outOfScopeCategory is an empty string.';

export const LABEL_READER_SYSTEM =
  `Read medicine or supplement label photos. Return JSON only. Leave a field empty when it is not visible. Do not guess. Put one inactive ingredient in each inactiveLines item. Do not include footnotes or asterisks. Do not drop words from an ingredient. If a line is blurry or incomplete, put that text in unclear and do not invent the missing word. Do not substitute a similar-looking ingredient. Crospovidone and croscarmellose are different. Do not swap povidone with crospovidone, croscarmellose with cellulose, or stearic acid with a stearate. ${SCOPE_RULES}`;

export const LABEL_READER_USER =
  'The first image is the front when two or more images are attached. The later images are the facts panel and the other-ingredients panel, in that order when both are present. One image may be only the ingredients panel, or a phone screenshot of a retailer page. Ignore the status bar, browser chrome, price, and buttons, and still read the product name, Supplement Facts, and Other Ingredients wherever they appear. Return JSON with brand, productName, form, count, category, actives (array of strings), inactiveLines (array of strings, one ingredient each, no footnotes, no asterisks, do not drop words), unclear (array of strings you could not read clearly), outOfScope (boolean, default false), and outOfScopeCategory (one of sports_nutrition, food_or_beverage, toothpaste_or_oral_care, personal_care_or_cosmetic, household, prescription, pet, other, or an empty string when in scope). Do not substitute a similar-looking ingredient. Crospovidone and croscarmellose are different. Do not swap povidone with crospovidone, croscarmellose with cellulose, or stearic acid with a stearate. Never set outOfScope true just because the photo is hard to read.';

export type LabelRead = {
  brand: string;
  productName: string;
  form: string;
  count: string;
  category: string;
  actives: string[];
  inactiveLines: string[];
  unclear: string[];
  outOfScope: boolean;
  outOfScopeCategory: string;
  species: '' | 'dog' | 'human';
  directions: string;
};

function asString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => asString(item)).filter((item) => item.length > 0);
}

export function parseRead(raw: string): LabelRead | null {
  try {
    const body = JSON.parse(raw) as Record<string, unknown>;
    const read: LabelRead = {
      brand: asString(body.brand),
      productName: asString(body.productName),
      form: asString(body.form),
      count: asString(body.count),
      category: asString(body.category),
      actives: asList(body.actives),
      inactiveLines: asList(body.inactiveLines),
      unclear: asList(body.unclear),
      outOfScope: body.outOfScope === true || body.outOfScope === 'true',
      outOfScopeCategory: '',
      species: body.species === 'dog' || body.species === 'human' ? body.species : '',
      directions: asString(body.directions),
    };
    if (read.outOfScope) {
      read.outOfScopeCategory = normalizeOutOfScopeCategory(body.outOfScopeCategory) || 'other';
    }
    const any = read.outOfScope || read.brand || read.productName || read.form || read.count || read.category
      || read.actives.length > 0 || read.inactiveLines.length > 0;
    return any ? read : null;
  } catch {
    return null;
  }
}

const DOG_READER_SYSTEM =
  'Read dog medicine or dog supplement label photos. Return JSON only. Leave a field empty when it is not visible. Do not guess. Put one ingredient in each inactiveLines item, including ingredients printed as actives. Do not include footnotes or asterisks. Do not drop words from an ingredient. If a line is blurry or incomplete, put that text in unclear and do not invent the missing word. Dog and pet products are in scope. Say whether the product is for dogs or humans.';

const DOG_READER_USER =
  'The first image is the front when two or more images are attached. The later images are the ingredients list and the amounts or feeding directions, in that order when both are present. Return JSON with brand, productName, form, count, category, species (dog or human), directions (feeding directions text, including bands by weight), actives (array of strings), inactiveLines (array of strings, one ingredient each), unclear (array of strings), outOfScope (boolean), and outOfScopeCategory (human when the product is a human product, otherwise an empty string). Set species to dog for a dog or pet product and human for a human product. Set outOfScope true only for a human product. Never set outOfScope true just because the photo is hard to read.';

export function labelReaderMessages(frontUrl: string, ingredientsUrl: string, extraUrl = '', dogMode = false) {
  const images = [frontUrl, ingredientsUrl, extraUrl].filter((url, index, list) => {
    return (url.startsWith('data:image/') || url.startsWith('http')) && list.indexOf(url) === index;
  });
  return [
    { role: 'system' as const, content: dogMode ? DOG_READER_SYSTEM : LABEL_READER_SYSTEM },
    {
      role: 'user' as const,
      content: [
        { type: 'text' as const, text: dogMode ? DOG_READER_USER : LABEL_READER_USER },
        ...images.map((url) => ({ type: 'image_url' as const, image_url: { url } })),
      ],
    },
  ];
}
