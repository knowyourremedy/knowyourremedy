/**
 * Shared label-reader prompt and JSON parse.
 * Live /api/read-label and the master comparison route both use this text.
 */

export const LABEL_READER_SYSTEM =
  'Read medicine or supplement label photos. Return JSON only. Leave a field empty when it is not visible. Do not guess. Put one inactive ingredient in each inactiveLines item. Do not include footnotes or asterisks. Do not drop words from an ingredient. If a line is blurry or incomplete, put that text in unclear and do not invent the missing word. Do not substitute a similar-looking ingredient. Crospovidone and croscarmellose are different. Do not swap povidone with crospovidone, croscarmellose with cellulose, or stearic acid with a stearate.';

export const LABEL_READER_USER =
  'The first image is the front. The second is the facts or other-ingredients panel. Return JSON with brand, productName, form, count, category, actives (array of strings), inactiveLines (array of strings, one ingredient each, no footnotes, no asterisks, do not drop words), and unclear (array of strings you could not read clearly). Do not substitute a similar-looking ingredient. Crospovidone and croscarmellose are different. Do not swap povidone with crospovidone, croscarmellose with cellulose, or stearic acid with a stearate.';

export type LabelRead = {
  brand: string;
  productName: string;
  form: string;
  count: string;
  category: string;
  actives: string[];
  inactiveLines: string[];
  unclear: string[];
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
    };
    const any = read.brand || read.productName || read.form || read.count || read.category
      || read.actives.length > 0 || read.inactiveLines.length > 0;
    return any ? read : null;
  } catch {
    return null;
  }
}

export function labelReaderMessages(frontUrl: string, ingredientsUrl: string) {
  return [
    { role: 'system' as const, content: LABEL_READER_SYSTEM },
    {
      role: 'user' as const,
      content: [
        { type: 'text' as const, text: LABEL_READER_USER },
        { type: 'image_url' as const, image_url: { url: frontUrl } },
        { type: 'image_url' as const, image_url: { url: ingredientsUrl } },
      ],
    },
  ];
}
