export type AuthMode = 'signup' | 'login';

/** Which auth tab to show. An explicit mode wins. An invite or /signup opens Create Account. */
export function resolveAuthMode(input: {
  initialMode?: AuthMode;
  invite?: string | null;
  pathname?: string;
}): AuthMode {
  if (input.initialMode === 'signup' || input.initialMode === 'login') return input.initialMode;
  if (input.invite?.trim()) return 'signup';
  if (input.pathname === '/signup') return 'signup';
  return 'login';
}
