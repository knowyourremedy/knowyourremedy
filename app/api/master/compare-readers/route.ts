import { createClient } from '@supabase/supabase-js';
import { isMaster } from '@/lib/auth/master';
import { labelReaderMessages, parseRead, type LabelRead } from '@/lib/scan/labelReader';
import { instantGradeFromLines } from '@/lib/scan/gradeRules';

export const maxDuration = 60;

type Usage = { prompt_tokens: number; completion_tokens: number; total_tokens: number };

type ReaderResult = {
  model: string;
  ok: boolean;
  status: number | null;
  error: string | null;
  note: string | null;
  ms: number;
  usage: Usage | null;
  read: LabelRead | null;
  instantGrade: {
    verdict: string | null;
    retake: boolean;
    notInDb: string[];
    unsettled: string[];
    matched: string[];
  } | null;
};

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function masterEmail(request: Request): Promise<{ email: string } | { status: 401 | 403 }> {
  const header = request.headers.get('authorization') ?? '';
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  if (!token) return { status: 401 };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { status: 401 };
  const client = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user?.email) return { status: 401 };
  if (!isMaster(data.user.email)) return { status: 403 };
  return { email: data.user.email };
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function sanitizeError(message: string): string {
  const secrets = [process.env.OPENAI_API_KEY, process.env.XAI_API_KEY, process.env.SUPABASE_SERVICE_ROLE_KEY]
    .filter((item): item is string => Boolean(item && item.length > 6));
  let text = message;
  for (const secret of secrets) text = text.split(secret).join('[redacted]');
  return text
    .replace(/sk-[A-Za-z0-9_-]{8,}/g, '[redacted]')
    .replace(/xai-[A-Za-z0-9_-]{8,}/gi, '[redacted]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[redacted]')
    .slice(0, 400);
}

function usageOf(value: unknown): Usage | null {
  if (!value || typeof value !== 'object') return null;
  const body = value as Record<string, unknown>;
  const prompt = Number(body.prompt_tokens);
  const completion = Number(body.completion_tokens);
  const total = Number(body.total_tokens);
  if (!Number.isFinite(prompt) && !Number.isFinite(completion) && !Number.isFinite(total)) return null;
  return {
    prompt_tokens: Number.isFinite(prompt) ? prompt : 0,
    completion_tokens: Number.isFinite(completion) ? completion : 0,
    total_tokens: Number.isFinite(total) ? total : 0,
  };
}

function gradeOf(read: LabelRead | null): ReaderResult['instantGrade'] {
  if (!read) return null;
  const result = instantGradeFromLines(read.inactiveLines, read.unclear, read.form, {
    productName: read.productName,
  });
  return {
    verdict: result.verdict,
    retake: result.retake,
    notInDb: result.unknown,
    unsettled: result.unsettled,
    matched: result.matched,
  };
}

async function dataUrlFromStorage(
  admin: NonNullable<ReturnType<typeof adminClient>>,
  path: string,
): Promise<string | null> {
  const downloaded = await admin.storage.from('review-inbox').download(path);
  if (downloaded.error || !downloaded.data) return null;
  const bytes = Buffer.from(await downloaded.data.arrayBuffer());
  const type = downloaded.data.type || 'image/jpeg';
  return `data:${type};base64,${bytes.toString('base64')}`;
}

const MODEL_TIMEOUT_MS = 35_000;

function failedReader(model: string, error: string, status: number | null, ms: number, note: string | null = null): ReaderResult {
  return {
    model,
    ok: false,
    status,
    error,
    note,
    ms,
    usage: null,
    read: null,
    instantGrade: null,
  };
}

function isTimeout(err: unknown): boolean {
  return err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError');
}

async function callReader(options: {
  url: string;
  key: string;
  model: string;
  messages: ReturnType<typeof labelReaderMessages>;
  extra?: Record<string, unknown>;
  signal: AbortSignal;
}): Promise<{ status: number; ok: boolean; body: string; payload: Record<string, unknown> | null }> {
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
  let payload: Record<string, unknown> | null = null;
  try {
    payload = JSON.parse(body) as Record<string, unknown>;
  } catch {
    payload = null;
  }
  return { status: response.status, ok: response.ok, body, payload };
}

async function readModel(options: {
  model: string;
  url: string;
  key: string | undefined;
  messages: ReturnType<typeof labelReaderMessages>;
  extra?: Record<string, unknown>;
  retryWithoutReasoning?: boolean;
}): Promise<ReaderResult> {
  const started = Date.now();
  if (!options.key) {
    return failedReader(options.model, 'This reader is not configured.', null, 0);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS);
  let note: string | null = null;
  try {
    let result = await callReader({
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
      note = 'Retried without reasoning_effort.';
      result = await callReader({
        url: options.url,
        key: options.key,
        model: options.model,
        messages: options.messages,
        signal: controller.signal,
      });
    }
    const content = typeof (result.payload?.choices as Array<{ message?: { content?: string } }> | undefined)?.[0]?.message?.content === 'string'
      ? ((result.payload?.choices as Array<{ message?: { content?: string } }>)[0].message?.content ?? '')
      : '';
    const read = result.ok ? parseRead(content) : null;
    return {
      model: options.model,
      ok: result.ok && Boolean(read),
      status: result.status,
      error: result.ok ? (read ? null : 'The reader returned no usable label.') : sanitizeError(result.body || `Reader failed (${result.status}).`),
      note,
      ms: Date.now() - started,
      usage: usageOf(result.payload?.usage),
      read,
      instantGrade: gradeOf(read),
    };
  } catch (err) {
    if (isTimeout(err) || controller.signal.aborted) {
      return failedReader(options.model, 'Timed out after 35s', 0, Date.now() - started, note);
    }
    return failedReader(
      options.model,
      sanitizeError(err instanceof Error ? err.message : 'The reader failed.'),
      null,
      Date.now() - started,
      note,
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request: Request) {
  const auth = await masterEmail(request);
  if ('status' in auth) {
    return Response.json({ ok: false, error: auth.status === 401 ? 'Sign in required.' : 'Master sign-in required.' }, { status: auth.status });
  }
  const admin = adminClient();
  const envStatus = {
    openai: Boolean(process.env.OPENAI_API_KEY),
    xai: Boolean(process.env.XAI_API_KEY),
    supabaseAdmin: Boolean(admin),
  };
  if (!admin) return Response.json({ ok: true, envStatus, rows: [] });
  const dog = new URL(request.url).searchParams.get('species') === 'dog';
  if (dog) {
    const listed = await admin
      .from('dog_review_inbox')
      .select('id, created_at, barcode, inactive_lines, front_photo_path')
      .not('front_photo_path', 'is', null)
      .order('created_at', { ascending: false })
      .limit(20);
    if (listed.error) return Response.json({ ok: true, envStatus, rows: [] });
    const rows = (listed.data ?? []).map((row) => ({
      id: String(row.id),
      createdAt: typeof row.created_at === 'string' ? row.created_at : '',
      upc: typeof row.barcode === 'string' ? row.barcode : '',
      storedInactiveLines: stringList(row.inactive_lines),
      hasFront: true,
      hasIngredients: false,
    }));
    return Response.json({ ok: true, envStatus, rows });
  }
  const { data, error } = await admin
    .from('review_inbox')
    .select('id, created_at, upc, inactive_lines, front_photo_path, facts_photo_path')
    .not('front_photo_path', 'is', null)
    .not('facts_photo_path', 'is', null)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) {
    console.error('compare readers list failed', sanitizeError(error.message));
    return Response.json({ ok: false, error: 'The saved photo list could not be read.' }, { status: 500 });
  }
  const rows = (data ?? []).map((row) => ({
    id: String(row.id),
    createdAt: typeof row.created_at === 'string' ? row.created_at : '',
    upc: typeof row.upc === 'string' ? row.upc : '',
    storedInactiveLines: stringList(row.inactive_lines),
    hasFront: typeof row.front_photo_path === 'string' && row.front_photo_path.length > 0,
    hasIngredients: typeof row.facts_photo_path === 'string' && row.facts_photo_path.length > 0,
  })).filter((row) => row.hasFront && row.hasIngredients);
  return Response.json({ ok: true, envStatus, rows });
}

export async function POST(request: Request) {
  const auth = await masterEmail(request);
  if ('status' in auth) {
    return Response.json({ ok: false, error: auth.status === 401 ? 'Sign in required.' : 'Master sign-in required.' }, { status: auth.status });
  }
  const admin = adminClient();
  if (!admin) return Response.json({ ok: false, error: 'Photo storage is not configured.' }, { status: 500 });
  const body = await request.json().catch(() => null) as { rowId?: unknown } | null;
  const rowId = typeof body?.rowId === 'string' ? body.rowId.trim() : '';
  if (!rowId) return Response.json({ ok: false, error: 'A saved photo set is required.' }, { status: 400 });

  const { data, error } = await admin
    .from('review_inbox')
    .select('id, created_at, upc, inactive_lines, front_photo_path, facts_photo_path')
    .eq('id', rowId)
    .maybeSingle();
  if (error || !data) return Response.json({ ok: false, error: 'That saved photo set was not found.' }, { status: 404 });
  const frontPath = typeof data.front_photo_path === 'string' ? data.front_photo_path : '';
  const ingredientsPath = typeof data.facts_photo_path === 'string' ? data.facts_photo_path : '';
  if (!frontPath || !ingredientsPath) {
    return Response.json({ ok: false, error: 'That saved set is missing a front or ingredients photo.' }, { status: 400 });
  }
  const frontUrl = await dataUrlFromStorage(admin, frontPath);
  const ingredientsUrl = await dataUrlFromStorage(admin, ingredientsPath);
  if (!frontUrl || !ingredientsUrl) {
    return Response.json({ ok: false, error: 'The saved photos could not be downloaded.' }, { status: 500 });
  }
  const messages = labelReaderMessages(frontUrl, ingredientsUrl);
  const readers = await Promise.all([
    readModel({
      model: 'gpt-4o-mini',
      url: 'https://api.openai.com/v1/chat/completions',
      key: process.env.OPENAI_API_KEY,
      messages,
    }),
    readModel({
      model: 'grok-4.7',
      url: 'https://api.x.ai/v1/chat/completions',
      key: process.env.XAI_API_KEY,
      messages,
      extra: { reasoning_effort: 'low' },
      retryWithoutReasoning: true,
    }),
    readModel({
      model: 'grok-4.3',
      url: 'https://api.x.ai/v1/chat/completions',
      key: process.env.XAI_API_KEY,
      messages,
      extra: { reasoning_effort: 'none' },
      retryWithoutReasoning: true,
    }),
  ].map((work, index) => work.catch(() => failedReader(
    ['gpt-4o-mini', 'grok-4.7', 'grok-4.3'][index] ?? 'reader',
    'The reader failed.',
    null,
    0,
  ))));
  return Response.json({
    ok: true,
    id: String(data.id),
    createdAt: typeof data.created_at === 'string' ? data.created_at : '',
    upc: typeof data.upc === 'string' ? data.upc : '',
    storedInactiveLines: stringList(data.inactive_lines),
    readers,
  });
}
