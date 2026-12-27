export type RevokedDevice = {
  revoked_at?: string | null;
  session_id?: string | null;
};

/** A revoked row may be replaced only by a newer login, never by the revoked session. */
export function revokedSessionState(
  row: RevokedDevice | null | undefined,
  sessionId: string | null,
  issuedAtMs: number | null,
): 'active' | 'stale' | 'fresh' {
  if (!row?.revoked_at) return 'active';
  if (row.session_id && sessionId) return row.session_id === sessionId ? 'stale' : 'fresh';
  if (row.session_id && !sessionId) return 'stale';
  const revokedAt = Date.parse(row.revoked_at);
  if (issuedAtMs != null && Number.isFinite(revokedAt) && issuedAtMs > revokedAt) return 'fresh';
  return 'stale';
}

export function jwtTimes(token: string): { sessionId: string | null; issuedAtMs: number | null } {
  const payload = token.split('.')[1];
  if (!payload) return { sessionId: null, issuedAtMs: null };
  try {
    const json = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { session_id?: string; iat?: number };
    return {
      sessionId: typeof json.session_id === 'string' && json.session_id ? json.session_id : null,
      issuedAtMs: typeof json.iat === 'number' ? json.iat * 1000 : null,
    };
  } catch {
    return { sessionId: null, issuedAtMs: null };
  }
}
