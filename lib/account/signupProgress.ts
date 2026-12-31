const KEY = 'kyr_signup_finish';
const EVENT = 'kyr-signup-progress';

export type SignupDraft = {
  inviteToken: string;
  email: string;
  cabinetName: string;
  step: 'cabinet' | 'birthday';
};

export function signupStillFinishing(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(KEY) != null;
  } catch {
    return false;
  }
}

export function readSignupDraft(): SignupDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SignupDraft;
    if (parsed?.step !== 'cabinet' && parsed?.step !== 'birthday') return null;
    return {
      inviteToken: typeof parsed.inviteToken === 'string' ? parsed.inviteToken : '',
      email: typeof parsed.email === 'string' ? parsed.email : '',
      cabinetName: typeof parsed.cabinetName === 'string' ? parsed.cabinetName : '',
      step: parsed.step,
    };
  } catch {
    return null;
  }
}

export function writeSignupDraft(draft: SignupDraft): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // The draft only keeps the rest of sign-up on screen after the code is checked.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function clearSignupDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Best effort after sign-up finishes or is abandoned.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeSignupProgress(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}
