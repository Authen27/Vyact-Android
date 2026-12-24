// Vyact (Android) — which vyact://auth-callback deep links to act on.
//
// Supabase logs (24 Dec 2026) show the app redeeming a sign-in code seconds after Google sign-in
// started, with no Google return logged for that attempt, then failing with flow_state_not_found.
// The likely cause: an OLD callback (an earlier code) reaching the appUrlOpen listener again, for
// example when Android re-delivers the activity's launch intent. The handler then also closed the
// in-app browser, ending the sign-in the person had just started.
//
// Rule: exchange a code only while a sign-in this app started is pending, and never the same code
// twice. Anything else is ignored, and the in-app browser is left open.

export const OAUTH_PENDING_KEY = 'vy_oauth_pending_at';
export const OAUTH_LAST_CODE_KEY = 'vy_oauth_last_code';
export const OAUTH_PENDING_MAX_MS = 10 * 60 * 1000;

export type OAuthCallbackAction = { act: 'exchange'; code: string } | { act: 'ignore'; reason: 'no-code' | 'not-pending' | 'already-used' };

export function oauthCallbackAction(
  url: string,
  pendingAt: number | null,
  lastCode: string | null,
  now: number = Date.now(),
): OAuthCallbackAction {
  let code: string | null = null;
  try { code = new URL(url).searchParams.get('code'); } catch { /* fault-ok: a malformed link has no code */ }
  if (!code) return { act: 'ignore', reason: 'no-code' };
  if (lastCode && code === lastCode) return { act: 'ignore', reason: 'already-used' };
  if (pendingAt === null || !(now - pendingAt >= 0 && now - pendingAt <= OAUTH_PENDING_MAX_MS)) return { act: 'ignore', reason: 'not-pending' };
  return { act: 'exchange', code };
}

function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; /* fault-ok: storage blocked means nothing pending */ }
}

/** Called just before the in-app browser opens Google's sign-in. */
export function markOAuthPending(now: number = Date.now()): void {
  try { localStorage.setItem(OAUTH_PENDING_KEY, String(now)); } catch { /* fault-ok: without storage the callback is ignored and the person can sign in by email */ }
}

export function readOAuthState(): { pendingAt: number | null; lastCode: string | null } {
  const raw = read(OAUTH_PENDING_KEY);
  const pendingAt = raw && /^\d+$/.test(raw) ? Number(raw) : null;
  return { pendingAt, lastCode: read(OAUTH_LAST_CODE_KEY) };
}

/** After an exchange attempt: the code is spent either way, and nothing is pending any more. */
export function settleOAuth(code: string): void {
  try {
    localStorage.setItem(OAUTH_LAST_CODE_KEY, code);
    localStorage.removeItem(OAUTH_PENDING_KEY);
  } catch { /* fault-ok: the server refuses a reused code anyway */ }
}
