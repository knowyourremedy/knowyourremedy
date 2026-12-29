import { adminClient } from '@/lib/supabase/serverAuth';

export const RATE_LIMIT_MESSAGE = 'Too many tries. Please wait a bit and try again.';

export function requestIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for') ?? '';
  const first = forwarded.split(',')[0]?.trim();
  if (first) return first.slice(0, 80);
  const real = request.headers.get('x-real-ip')?.trim();
  if (real) return real.slice(0, 80);
  return 'unknown';
}

export async function consumeRateLimit(bucket: string, limit: number, windowSeconds = 3600): Promise<boolean> {
  const admin = adminClient();
  if (!admin) return true;
  const result = await admin.rpc('consume_api_rate_limit', {
    p_bucket: bucket,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (result.error) {
    if (/consume_api_rate_limit|schema cache|does not exist|function/i.test(result.error.message)) {
      return true;
    }
    console.error('rate limit check failed', result.error.message);
    return true;
  }
  return result.data !== false;
}

export function rateLimitResponse(): Response {
  return Response.json({ ok: false, error: RATE_LIMIT_MESSAGE }, { status: 429 });
}
