import { createClient } from '@supabase/supabase-js';
import { isMaster } from '@/lib/auth/master';
import { labelReaderMessages, parseRead, type LabelRead } from '@/lib/scan/labelReader';
import { consumeRateLimit, rateLimitResponse } from '@/lib/server/rateLimit';
import { adminClient, bearerUser } from '@/lib/supabase/serverAuth';

export const maxDuration = 60;

const GROK_TIMEOUT_MS = 30_000;
const OPENAI_TIMEOUT_MS = 25_000;

async function signedInUser(request: Request): Promise<string | null> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user?.id) return null;
  return data.user.id;
}

async function storePhoto(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  path: string,
  file: File | null,
): Promise<boolean> {
  if (!file) return false;
  const saved = await admin.storage.from('review-inbox').upload(path, Buffer.from(await file.arrayBuffer()), {
    contentType: file.type || 'image/jpeg',
    upsert: false,
  });
  return !saved.error;
}

async function dataUrl(file: File): Promise<string> {
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = file.type || 'image/jpeg';
  return `data:${type};base64,${bytes.toString('base64')}`;
}

async function postChat(options: {
  url: string;
  key: string;
  model: string;
  messages: ReturnType<typeof labelReaderMessages>;
  extra?: Record<string, unknown>;
  signal: AbortSignal;
}): Promise<{ ok: boolean; status: number; body: string; content: string }> {
  const response = await fetch(options.url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${options.key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: options.model,
      response_format: { type: 'json_object' },
      messages: options.messages,
      ...options.extra,
    }),
    signal: options.signal,
  });
  const body = await response.text();
  let content = '';
  if (response.ok) {
    try {
      const payload = JSON.parse(body) as { choices?: Array<{ message?: { content?: string } }> };
      content = payload.choices?.[0]?.message?.content ?? '';
    } catch {
      content = '';
    }
  }
  return { ok: response.ok, status: response.status, body, content };
}

async function readProvider(options: {
  url: string;
  key: string;
  model: string;
  messages: ReturnType<typeof labelReaderMessages>;
  timeoutMs: number;
  extra?: Record<string, unknown>;
  retryWithoutReasoning?: boolean;
}): Promise<LabelRead | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);
  try {
    let result = await postChat({
      url: options.url,
      key: options.key,
      model: options.model,
      messages: options.messages,
      extra: options.extra,
      signal: controller.signal,
    });
    if (
      options.retryWithoutReasoning
      && result.status === 400
      && /reasoning_effort/i.test(result.body)
      && !controller.signal.aborted
    ) {
      result = await postChat({
        url: options.url,
        key: options.key,
        model: options.model,
        messages: options.messages,
        signal: controller.signal,
      });
    }
    if (!result.ok) {
      console.error('label read failed', options.model, result.status);
      return null;
    }
    return parseRead(result.content);
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError');
    console.error('label read failed', options.model, timedOut ? 'timeout' : 'error');
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request: Request) {
  const user = await bearerUser(request);
  const userId = user?.id ?? await signedInUser(request);
  if (!userId) {
    return Response.json({ ok: false, error: 'Sign in to read a label.' }, { status: 401 });
  }
  if (!isMaster(user?.email)) {
    const allowed = await consumeRateLimit(`read-label:${userId}`, 30);
    if (!allowed) return rateLimitResponse();
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ ok: false, error: 'upload' }, { status: 413 });
  }
  const front = form.get('front');
  const facts = form.get('facts');
  const supplement = form.get('supplement');
  const frontFile = front instanceof File && front.size > 0 ? front : null;
  const factsFile = facts instanceof File && facts.size > 0 ? facts : null;
  const supplementFile = supplement instanceof File && supplement.size > 0 ? supplement : null;
  const primary = factsFile ?? frontFile;
  if (!primary) {
    return Response.json({ ok: true, read: null });
  }
  const files = [frontFile, factsFile, supplementFile].filter((file): file is File => file != null);
  if (files.some((file) => file.size > 2_000_000)) {
    return Response.json({ ok: false, error: 'upload' }, { status: 413 });
  }

  const dogMode = String(form.get('dog') ?? '') === '1';
  const messages = labelReaderMessages(
    frontFile ? await dataUrl(frontFile) : '',
    await dataUrl(primary),
    supplementFile ? await dataUrl(supplementFile) : '',
    dogMode,
  );
  const xai = process.env.XAI_API_KEY;
  let read: LabelRead | null = null;
  if (xai) {
    read = await readProvider({
      url: 'https://api.x.ai/v1/chat/completions',
      key: xai,
      model: 'grok-4.3',
      messages,
      timeoutMs: GROK_TIMEOUT_MS,
      extra: { reasoning_effort: 'none' },
      retryWithoutReasoning: true,
    });
  }
  if (!read) {
    const openai = process.env.OPENAI_API_KEY;
    if (openai) {
      read = await readProvider({
        url: 'https://api.openai.com/v1/chat/completions',
        key: openai,
        model: 'gpt-4o-mini',
        messages,
        timeoutMs: OPENAI_TIMEOUT_MS,
      });
    }
  }
  const scanned = String(form.get('barcode') ?? '').replace(/\D/g, '');
  let linkRef = '';
  const admin = adminClient();
  if (read && admin && !dogMode && /^\d{8}$|^\d{12}$|^\d{13}$|^\d{14}$/.test(scanned)) {
    const id = crypto.randomUUID();
    const folder = `${userId}/${id}`;
    const slots = [
      ['front', `${folder}/front`, frontFile],
      ['ingredients', `${folder}/ingredients`, factsFile],
      ['facts', `${folder}/facts`, supplementFile],
    ] as const;
    const missing: string[] = [];
    const paths: Record<string, string | null> = { front: null, ingredients: null, facts: null };
    for (const [name, path, file] of slots) {
      if (await storePhoto(admin, path, file)) paths[name] = path;
      else missing.push(name);
    }
    const saved = await admin.from('barcode_link_reads').insert({
      id,
      user_id: userId,
      scanned_code: scanned,
      brand: read.brand,
      product_name: read.productName,
      count_text: read.count,
      form: read.form,
      actives: read.actives,
      inactives: read.inactiveLines,
      front_photo_path: paths.front,
      ingredients_photo_path: paths.ingredients,
      facts_photo_path: paths.facts,
      missing_photos: missing,
      expires_at: new Date(Date.now() + 20 * 60 * 1000).toISOString(),
    });
    if (!saved.error) linkRef = id;
  }
  return Response.json({ ok: true, read, ...(linkRef ? { linkRef } : {}) });
}
