import { createClient } from '@supabase/supabase-js';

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

function parseRead(raw: string): LabelRead | null {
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

async function signedIn(request: Request): Promise<boolean> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  if (!token) return false;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return false;
  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  return !error && Boolean(data.user);
}

async function dataUrl(file: File): Promise<string> {
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = file.type || 'image/jpeg';
  return `data:${type};base64,${bytes.toString('base64')}`;
}

export async function POST(request: Request) {
  if (!await signedIn(request)) {
    return Response.json({ ok: false, error: 'Sign in to read a label.' }, { status: 401 });
  }
  const key = process.env.OPENAI_API_KEY;
  if (!key) return Response.json({ ok: true, read: null });

  const form = await request.formData();
  const front = form.get('front');
  const facts = form.get('facts');
  if (!(front instanceof File) || !(facts instanceof File)) {
    return Response.json({ ok: true, read: null });
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'Read medicine or supplement label photos. Return JSON only. Leave a field empty when it is not visible. Do not guess. Put one inactive ingredient in each inactiveLines item. Do not include footnotes or asterisks. Do not drop words from an ingredient. If a line is blurry or incomplete, put that text in unclear and do not invent the missing word. Do not substitute a similar-looking ingredient. Crospovidone and croscarmellose are different. Do not swap povidone with crospovidone, croscarmellose with cellulose, or stearic acid with a stearate.',
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'The first image is the front. The second is the facts or other-ingredients panel. Return JSON with brand, productName, form, count, category, actives (array of strings), inactiveLines (array of strings, one ingredient each, no footnotes, no asterisks, do not drop words), and unclear (array of strings you could not read clearly). Do not substitute a similar-looking ingredient. Crospovidone and croscarmellose are different. Do not swap povidone with crospovidone, croscarmellose with cellulose, or stearic acid with a stearate.',
              },
              { type: 'image_url', image_url: { url: await dataUrl(front) } },
              { type: 'image_url', image_url: { url: await dataUrl(facts) } },
            ],
          },
        ],
      }),
    });
    if (!response.ok) {
      console.error('label read failed', response.status);
      return Response.json({ ok: true, read: null });
    }
    const payload = await response.json() as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content ?? '';
    return Response.json({ ok: true, read: parseRead(content) });
  } catch (err) {
    console.error('label read failed', err instanceof Error ? err.message : 'unknown');
    return Response.json({ ok: true, read: null });
  }
}
