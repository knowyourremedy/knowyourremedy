import { createClient } from '@supabase/supabase-js';
import { labelReaderMessages, parseRead } from '@/lib/scan/labelReader';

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
        messages: labelReaderMessages(await dataUrl(front), await dataUrl(facts)),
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
